#!/usr/bin/env python3
"""Siapkan luas desa/kelurahan dan indeks akses kecamatan (Non-PII).

Keluaran:
- static/data/csv/luas_akses_kecamatan.csv
  kode,luas_desa,akses_menit,indeks_akses
  Daftar luas (km2) dan waktu tempuh desa->pusat kecamatan (menit) dipisah ';',
  urutannya sama dengan daftar PUS pada pus_desa_kecamatan.csv.
- tools/data/desa_luas_akses.csv
  Audit per desa/kelurahan (nama wilayah publik, luas, akses, sumber).

Sumber:
- Batas desa/kelurahan: cahyadsn/wilayah_boundaries db/kel (MIT), SQL per kab/kota.
- PUS per desa: master_desa.csv (PUS November 2026).
- Titik pusat kecamatan: tools/data/titik_acuan.csv (OSRM/OpenStreetMap).
- Waktu tempuh desa->pusat kecamatan: OSRM publik profil mobil (OpenStreetMap).

Metode:
1. Unduh/parse batas desa; hitung luas geodesik dan titik polylabel.
2. Cocokkan nama desa master dengan batas desa (normalisasi + kemiripan nama).
   Desa yang tidak cocok memakai luas rata-rata desa lain di kecamatan yang sama
   (atau luas kecamatan / jumlah desa); akses memakai median desa lain di kecamatan.
3. Rutekan titik desa ke titik pusat kecamatan lewat OSRM (batch 50 desa + 50 titik).
   Waktu null diganti 480 menit (akses sangat sulit).
4. Median waktu tempuh desa menjadi waktu akses kecamatan; indeks_akses adalah
   peringkat persentil antarkecamatan (0 = paling mudah, 1 = paling sulit).
"""

from __future__ import annotations

import argparse
import bisect
import csv
import difflib
import hashlib
import json
import math
import os
import re
import statistics
import tempfile
import time
import unicodedata
import urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests
from pyproj import Geod
from shapely.geometry import shape
from shapely.ops import polylabel

ROOT = Path(__file__).resolve().parents[1]
BKN = ROOT.parent.parent
CSV_KEC = ROOT / "static/data/csv/kecamatan_1026.csv"
CSV_PUS = ROOT / "static/data/csv/pus_desa_kecamatan.csv"
CSV_TITIK = ROOT / "tools/data/titik_acuan.csv"
MASTER_DESA = BKN / "ide-03-komposisi-pkb (Deepseek)/output/tabel/master_desa.csv"
OUT = ROOT / "static/data/csv/luas_akses_kecamatan.csv"
OUT_AUDIT = ROOT / "tools/data/desa_luas_akses.csv"
RAW_KEL = "https://raw.githubusercontent.com/cahyadsn/wilayah_boundaries/master/db/kel"
OSRM = "https://router.project-osrm.org"
AKSES_NULL_MENIT = 480
CHUNK = 50

GEOD = Geod(ellps="WGS84")
PAT_SQL = re.compile(r"^\s*\('([0-9.]+)','((?:[^']|'')*)',([-\d.eE]+),\s*([-\d.eE]+),\s*'(\[.*\])'\),?\s*;?\s*$")


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().upper()
    return " ".join(re.sub(r"[^A-Z0-9 ]", " ", s).split())


def key3(a, b, c):
    return norm(a), norm(b), norm(c)


def fetch_sql(kab: str, cache: Path) -> str:
    path = cache / f"wilayah_boundaries_kel_{kab}.sql"
    if path.exists():
        return path.read_text(encoding="utf-8", errors="ignore")
    url = f"{RAW_KEL}/{kab[:2]}/{path.name}"
    req = urllib.request.Request(url, headers={"User-Agent": "lopi-pkb-luas-akses/1.0"})
    with urllib.request.urlopen(req, timeout=120) as res:
        teks = res.read().decode("utf-8", errors="ignore")
    path.write_text(teks, encoding="utf-8")
    return teks


def swap_coords(x):
    if isinstance(x[0], (int, float)):
        return [x[1], x[0]]
    return [swap_coords(y) for y in x]


def depth_geom(g) -> int:
    d = 0
    while isinstance(g, list):
        d += 1
        g = g[0] if g else []
    return d


def parse_kel(teks: str):
    out = []
    for line in teks.splitlines():
        m = PAT_SQL.match(line)
        if not m:
            continue
        kode, nama, lat, lng, geom_teks = m.groups()
        out.append((kode, nama.replace("''", "'"), float(lat), float(lng), geom_teks))
    return out


class Klien:
    def __init__(self, cache: Path, workers: int = 4):
        self.cache = cache
        self.cache.mkdir(parents=True, exist_ok=True)
        self.workers = workers
        self.session = requests.Session()
        self.session.headers.update({"User-Agent": "lopi-pkb-luas-akses/1.0"})

    def table(self, coords, sources, destinations, annotations="duration"):
        teks = ";".join(f"{lon:.6f},{lat:.6f}" for lon, lat in coords)
        url = (
            f"{OSRM}/table/v1/driving/{teks}?sources={';'.join(map(str, sources))}"
            f"&destinations={';'.join(map(str, destinations))}&annotations={annotations}"
        )
        kunci = hashlib.sha1(url.encode("utf-8")).hexdigest()[:24]
        path = self.cache / f"{kunci}.json"
        if path.exists():
            data = json.loads(path.read_text(encoding="utf-8"))
            if data.get("code") == "Ok":
                return data
        jeda = 3.0
        for percobaan in range(1, 9):
            try:
                res = self.session.get(url, timeout=120)
                if res.status_code == 200:
                    data = res.json()
                    if data.get("code") == "Ok":
                        path.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
                        return data
                    raise RuntimeError(f"OSRM code={data.get('code')}: {data.get('message', '')[:100]}")
                if res.status_code in (429, 500, 502, 503, 504):
                    raise RuntimeError(f"status {res.status_code}")
                raise RuntimeError(f"status {res.status_code}: {res.text[:120]}")
            except Exception as exc:
                if percobaan == 8:
                    raise RuntimeError(f"Gagal memanggil OSRM setelah 8 percobaan: {exc}")
                time.sleep(jeda * percobaan)
        raise RuntimeError("tidak tercapai")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--kel-cache", default=str(Path(tempfile.gettempdir()) / "opencode" / "kel_sql"))
    parser.add_argument("--osrm-cache", default=str(Path(tempfile.gettempdir()) / "lopi_osrm_desa_cache"))
    args = parser.parse_args()

    cache = Path(args.kel_cache)
    cache.mkdir(parents=True, exist_ok=True)
    osrm_cache = Path(args.osrm_cache)

    rows = list(csv.DictReader(CSV_KEC.open(encoding="utf-8", newline="")))
    by_kode = {r["kode"]: r for r in rows}
    pus_map = {
        r["kode"]: [int(x) for x in r["pus_desa"].split(";") if x != ""]
        for r in csv.DictReader(CSV_PUS.open(encoding="utf-8", newline=""))
    }
    titik = {r["kode"]: (float(r["lon"]), float(r["lat"])) for r in csv.DictReader(CSV_TITIK.open(encoding="utf-8", newline=""))}

    # Master desa per kecamatan, urutan baris dipertahankan.
    md_rows = list(csv.DictReader(MASTER_DESA.open(encoding="utf-8", newline="")))
    kunci_kec = {key3(r["prov"], r["kab"], r["kec"]): r["kode"] for r in rows}
    md_by_kec = defaultdict(list)
    for r in md_rows:
        k = kunci_kec.get(key3(r["p"], r["k"], r["c"]))
        if k:
            md_by_kec[k].append(r)

    # Unduh dan parse batas desa.
    kab_list = sorted({r["kode"][:5] for r in rows})
    with ThreadPoolExecutor(max_workers=8) as ex:
        teks_list = list(ex.map(lambda kab: fetch_sql(kab, cache), kab_list))
    batas_by_kec = defaultdict(list)
    gagal_geom = 0
    for teks in teks_list:
        for kode, nama, lat, lng, geom_teks in parse_kel(teks):
            kode_kec = kode[:8]
            if kode_kec not in by_kode:
                continue
            try:
                g = swap_coords(json.loads(geom_teks))
                d = depth_geom(g)
                if d == 3:
                    geom = shape({"type": "Polygon", "coordinates": g})
                elif d == 4:
                    geom = shape({"type": "MultiPolygon", "coordinates": g})
                else:
                    gagal_geom += 1
                    continue
                if geom.is_empty:
                    gagal_geom += 1
                    continue
                luas = abs(GEOD.geometry_area_perimeter(geom)[0]) / 1e6
                polys = list(geom.geoms) if geom.geom_type == "MultiPolygon" else [geom]
                utama = max(polys, key=lambda p: p.area)
                pt = polylabel(utama, tolerance=0.0005)
                if not geom.covers(pt):
                    pt = geom.representative_point()
                batas_by_kec[kode_kec].append(
                    {"kode": kode, "nama": nama, "luas": luas, "lon": float(pt.x), "lat": float(pt.y), "geom": geom}
                )
            except Exception:
                gagal_geom += 1

    # Cocokkan master desa dengan batas desa.
    desa_records = []  # satu baris per entri daftar PUS (termasuk pad 0)
    audit_rows = []
    cakupan = defaultdict(lambda: {"total": 0, "cocok": 0, "luas_cocok": 0.0, "batas": 0})
    for r in rows:
        kode = r["kode"]
        daftar_pus = pus_map[kode]
        md = md_by_kec.get(kode, [])
        batas = batas_by_kec.get(kode, [])
        cakupan[kode]["total"] = len(daftar_pus)
        cakupan[kode]["batas"] = len(batas)
        # indeks nama batas
        sisa = {i: b for i, b in enumerate(batas)}
        pasangan = {}
        # 1) exact
        for idx, m in enumerate(md):
            nm = norm(m["d"])
            for j, b in sorted(sisa.items()):
                if norm(b["nama"]) == nm:
                    pasangan[idx] = j
                    sisa.pop(j)
                    break
        # 2) fuzzy
        for idx, m in enumerate(md):
            if idx in pasangan:
                continue
            nm = norm(m["d"])
            calon = sorted(
                ((difflib.SequenceMatcher(None, nm, norm(b["nama"])).ratio(), j) for j, b in sisa.items()),
                reverse=True,
            )
            if calon and calon[0][0] >= 0.82:
                pasangan[idx] = calon[0][1]
                sisa.pop(calon[0][1])
        cocok_luas = [batas[j]["luas"] for j in pasangan.values()]
        avg_luas = (sum(cocok_luas) / len(cocok_luas)) if cocok_luas else None
        luas_kec = None
        # luas kec dari GeoJSON kecamatan tidak wajib di sini; fallback pakai rata-rata batas
        for idx in range(len(daftar_pus)):
            pus = daftar_pus[idx]
            if idx < len(md) and idx in pasangan:
                b = batas[pasangan[idx]]
                rec = {
                    "kode_kec": kode, "kec": r["kec"], "kab": r["kab"], "prov": r["prov"],
                    "desa": md[idx]["d"], "pus": pus, "luas": b["luas"], "lon": b["lon"], "lat": b["lat"],
                    "sumber_area": "batas_desa", "sumber_akses": "polylabel_desa",
                }
                cakupan[kode]["cocok"] += 1
                cakupan[kode]["luas_cocok"] += b["luas"]
            else:
                nama = md[idx]["d"] if idx < len(md) else "(tanpa baris master)"
                luas_isi = avg_luas if avg_luas is not None else 10.0
                rec = {
                    "kode_kec": kode, "kec": r["kec"], "kab": r["kab"], "prov": r["prov"],
                    "desa": nama, "pus": pus, "luas": luas_isi, "lon": None, "lat": None,
                    "sumber_area": "rata_rata_kecamatan", "sumber_akses": "median_kecamatan",
                }
            desa_records.append(rec)
            audit_rows.append(rec)

    print(
        f"Batas desa: {sum(len(v) for v in batas_by_kec.values())} poligon, {gagal_geom} gagal; "
        f"cocok {sum(v['cocok'] for v in cakupan.values())}/{sum(v['total'] for v in cakupan.values())} desa."
    )

    # Routing desa -> pusat kecamatan.
    klien = Klien(osrm_cache, args.workers)
    perlu = [d for d in desa_records if d["lon"] is not None and d["kode_kec"] in titik]
    print(f"Routing {len(perlu)} desa ke pusat kecamatan lewat OSRM...")
    for i in range(0, len(perlu), CHUNK):
        chunk = perlu[i : i + CHUNK]
        coords = [(d["lon"], d["lat"]) for d in chunk] + [titik[d["kode_kec"]] for d in chunk]
        n = len(chunk)
        data = klien.table(coords, list(range(n)), list(range(n, 2 * n)), "duration")
        durasi = data.get("durations")
        if durasi is None:
            raise RuntimeError("Respons OSRM tanpa durations")
        for rec, row, detik in zip(chunk, durasi, range(n)):
            nilai = row[detik]
            rec["akses_mentah"] = None if nilai is None else max(1, round(float(nilai) / 60.0))
        if (i // CHUNK + 1) % 20 == 0:
            print(f"  {min(i + CHUNK, len(perlu))}/{len(perlu)} desa")

    null_count = sum(1 for d in perlu if d.get("akses_mentah") is None)
    # Fallback akses per kecamatan untuk desa tanpa titik/ null.
    for r in rows:
        kode = r["kode"]
        recs = [d for d in desa_records if d["kode_kec"] == kode]
        valid = [d["akses_mentah"] for d in recs if d.get("akses_mentah") is not None]
        if valid:
            med = round(statistics.median(valid))
        else:
            # kecamatan tanpa desa terpetakan: pakai waktu local speed proxy tidak tersedia; beri nilai tinggi
            med = AKSES_NULL_MENIT
        for d in recs:
            if d.get("akses_mentah") is None:
                d["akses"] = med
                if d["lon"] is not None:
                    d["sumber_akses"] = "median_kecamatan_null_osrm"
            else:
                d["akses"] = d["akses_mentah"]
        cakupan[kode]["akses_median"] = med

    # Indeks akses persentil berdasarkan median waktu tempuh desa tiap kecamatan.
    daftar_kode = [r["kode"] for r in rows]
    median_kec = {k: cakupan[k]["akses_median"] for k in daftar_kode}
    vals = sorted(median_kec.values())
    n = len(vals)
    for k in daftar_kode:
        v = median_kec[k]
        left = bisect.bisect_left(vals, v)
        right = bisect.bisect_right(vals, v)
        indeks = (left + 0.5 * (right - left)) / max(1, n - 1)
        cakupan[k]["indeks"] = max(0.0, min(1.0, indeks))

    # Tulis CSV runtime.
    baris = ["kode,luas_desa,akses_menit,indeks_akses"]
    for r in rows:
        kode = r["kode"]
        recs = [d for d in desa_records if d["kode_kec"] == kode]
        luas = ";".join(f"{d['luas']:.3f}" for d in recs)
        akses = ";".join(str(int(d["akses"])) for d in recs)
        indeks = f"{cakupan[kode]['indeks']:.4f}"
        baris.append(f'{kode},"{luas}","{akses}",{indeks}')
    OUT.write_text("\n".join(baris) + "\n", encoding="utf-8")

    # Audit per desa.
    OUT_AUDIT.parent.mkdir(parents=True, exist_ok=True)
    with OUT_AUDIT.open("w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(
            fh,
            fieldnames=["kode_kec", "prov", "kab", "kec", "desa", "pus", "luas_km2", "akses_menit", "sumber_area", "sumber_akses"],
        )
        w.writeheader()
        for d in audit_rows:
            w.writerow({
                "kode_kec": d["kode_kec"], "prov": d["prov"], "kab": d["kab"], "kec": d["kec"], "desa": d["desa"],
                "pus": d["pus"], "luas_km2": f"{d['luas']:.3f}", "akses_menit": int(d["akses"]),
                "sumber_area": d["sumber_area"], "sumber_akses": d["sumber_akses"],
            })

    print(f"Keluaran: {OUT.relative_to(ROOT)}; audit: {OUT_AUDIT.relative_to(ROOT)}; null OSRM {null_count}")
    for label, kode in [("PANA", "76.03.04"), ("BIRINGKANAYA", "73.71.11")]:
        recs = [d for d in desa_records if d["kode_kec"] == kode]
        print(
            label, "desa", len(recs), "luas total", round(sum(d["luas"] for d in recs), 1),
            "akses median", cakupan[kode]["akses_median"], "indeks", round(cakupan[kode]["indeks"], 3),
            "luas/desa", [round(d["luas"], 1) for d in recs], "akses", [d["akses"] for d in recs],
        )


if __name__ == "__main__":
    main()
