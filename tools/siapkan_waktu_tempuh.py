#!/usr/bin/env python3
"""Siapkan matriks perkiraan waktu tempuh jalan antarkecamatan (Non-PII).

Sumber:
- Batas kecamatan: static/data/geojson/batas_kecamatan.geojson
- Data kecamatan: static/data/csv/kecamatan_1026.csv
- Routing: OSRM publik (profil mobil) atas jaringan jalan OpenStreetMap.
  Panggilan dilakukan sekali di luar dashboard lalu disimpan sebagai CSV.
  Jalankan ulang bila data OSM/dashboard diperbarui.

Keluaran:
- static/data/csv/waktu_tempuh.csv
  Baris pertama: kode tujuan (dipisah ';') setelah awalan "kode;".
  Baris berikutnya: kode asal lalu waktu tempuh (menit, bilangan bulat)
  ke setiap tujuan sesuai urutan baris pertama.
- tools/data/titik_acuan.csv
  Titik acuan (titik terdekat jaringan jalan dari polylabel/centroid) per
  kecamatan, termasuk penanda terhubung/tidak terhubung.

Metode titik acuan:
1. Hitung polylabel (titik terdalam di dalam batas) dan centroid tiap kecamatan.
2. Pilih salah satu yang paling dekat ke jaringan jalan OSRM dan berada di
   dalam/tidak jauh dari batas kecamatan (toleransi 5 km).
3. Bila keduanya tidak memenuhi (kecamatan kepulauan kecil tanpa jalan mobil
   di OSM), titik ditandai tidak terhubung. Semua pasangan yang melibatkan
   kecamatan tidak terhubung memakai waktu cadangan: 6.000 menit + jarak
   lingkaran besar (km) x 1,5 menit/km. Nilai 6.000 dipilih agar pasangan
   tanpa rute OSRM selalu diurutkan setelah pasangan yang terhubung.

Rute yang tidak ditemukan OSRM (null) juga memakai waktu cadangan tersebut.
Semua waktu adalah perkiraan tanpa lalu lintas, musim, atau jadwal feri rinci.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests
from shapely.geometry import Point, shape
from shapely.ops import polylabel

BASE = Path(__file__).resolve().parents[1]
CSV_KEC = BASE / "static/data/csv/kecamatan_1026.csv"
GEO_KEC = BASE / "static/data/geojson/batas_kecamatan.geojson"
OUT_MATRIKS = BASE / "static/data/csv/waktu_tempuh.csv"
OUT_TITIK = BASE / "tools/data/titik_acuan.csv"

OSRM_DEFAULT = "https://router.project-osrm.org"
CHUNK = 50
SNAP_CHUNK = 100
BATAS_SNAP_METER = 20_000
BATAS_LUAR_DERAJAT = 0.05  # sekitar 5,5 km
PENALTI_MENIT = 6_000
MENIT_PER_KM_CADANGAN = 1.5


def haversine_km(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    r = 6371.0088
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = p2 - p1
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(min(1.0, math.sqrt(a)))


def polylabel_geometri(geom) -> tuple[float, float]:
    polys = list(geom.geoms) if geom.geom_type == "MultiPolygon" else [geom]
    utama = max(polys, key=lambda p: p.area)
    pt = polylabel(utama, tolerance=0.0005)
    if not geom.covers(pt):
        pt = geom.representative_point()
    return float(pt.x), float(pt.y)


class Klien:
    def __init__(self, url: str, cache: Path, workers: int = 4):
        self.url = url.rstrip("/")
        self.cache = cache
        self.cache.mkdir(parents=True, exist_ok=True)
        self.workers = workers
        self.session = requests.Session()
        self.session.headers.update({"User-Agent": "lopi-pkb-waktu-tempuh/1.0"})

    def table(self, coords: list[tuple[float, float]], sources: list[int], destinations: list[int], annotations: str) -> dict:
        teks = ";".join(f"{lon:.6f},{lat:.6f}" for lon, lat in coords)
        src = ";".join(str(i) for i in sources)
        dst = ";".join(str(i) for i in destinations)
        url = f"{self.url}/table/v1/driving/{teks}?sources={src}&destinations={dst}&annotations={annotations}"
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

    def peta(self, tugas: list, fungsi):
        with ThreadPoolExecutor(max_workers=self.workers) as ex:
            return list(ex.map(fungsi, tugas))


def snap_kandidat(klien: Klien, rows: list[dict], kandidat: dict[str, tuple[float, float]], label: str) -> dict[str, dict]:
    daftar = list(kandidat.items())
    chunks = [daftar[i : i + SNAP_CHUNK] for i in range(0, len(daftar), SNAP_CHUNK)]

    def kerja(chunk):
        coords = [pt for _, pt in chunk]
        data = klien.table(
            coords,
            sources=list(range(len(coords))),
            destinations=[0],
            annotations="duration",
        )
        hasil = {}
        for (kode, _), src in zip(chunk, data.get("sources", [])):
            if src is None:
                hasil[kode] = {"jarak": None, "lon": None, "lat": None}
            else:
                loc = src.get("location") or [None, None]
                hasil[kode] = {"jarak": src.get("distance"), "lon": loc[0], "lat": loc[1]}
        return hasil

    out: dict[str, dict] = {}
    with ThreadPoolExecutor(max_workers=klien.workers) as ex:
        for bag in ex.map(kerja, chunks):
            out.update(bag)
    print(f"  snap {label}: {len(out)} titik")
    return out


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--osrm", default=OSRM_DEFAULT)
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--cache", default=str(Path(tempfile.gettempdir()) / "lopi_osrm_cache"))
    parser.add_argument("--hanya-titik", action="store_true")
    parser.add_argument("--lewati-titik", action="store_true")
    args = parser.parse_args()

    rows = list(csv.DictReader(CSV_KEC.open(encoding="utf-8", newline="")))
    kode_urut = [r["kode"] for r in rows]
    rows_by_kode = {r["kode"]: r for r in rows}
    feats = {f["properties"]["kode"]: shape(f["geometry"]) for f in json.loads(GEO_KEC.read_text(encoding="utf-8"))["features"]}
    hilang = [k for k in kode_urut if k not in feats]
    if hilang:
        raise SystemExit(f"Kode tanpa batas wilayah: {hilang[:5]}")
    klien = Klien(args.osrm, Path(args.cache), args.workers)
    OUT_TITIK.parent.mkdir(parents=True, exist_ok=True)

    if args.lewati_titik and OUT_TITIK.exists():
        titik_rows = list(csv.DictReader(OUT_TITIK.open(encoding="utf-8", newline="")))
        titik = {r["kode"]: r for r in titik_rows}
    else:
        kandidat = {}
        for r in rows:
            k = r["kode"]
            geom = feats[k]
            px, py = polylabel_geometri(geom)
            kandidat[k] = {
                "polylabel": (px, py),
                "centroid": (float(r["lon"]), float(r["lat"])),
            }
        print("Menghitung titik snap OSRM untuk centroid dan polylabel...")
        snap_c = snap_kandidat(klien, rows, {k: v["centroid"] for k, v in kandidat.items()}, "centroid")
        snap_p = snap_kandidat(klien, rows, {k: v["polylabel"] for k, v in kandidat.items()}, "polylabel")

        titik = {}
        for k in kode_urut:
            geom = feats[k]
            pilihan = None
            for nama in ("centroid", "polylabel"):
                info = snap_c[k] if nama == "centroid" else snap_p[k]
                if info["jarak"] is None or info["lon"] is None:
                    continue
                if info["jarak"] > BATAS_SNAP_METER:
                    continue
                if not geom.buffer(BATAS_LUAR_DERAJAT).covers(Point(info["lon"], info["lat"])):
                    continue
                if pilihan is None or info["jarak"] < pilihan[1]["jarak"]:
                    pilihan = (nama, info)
            px, py = kandidat[k]["polylabel"]
            if pilihan is None:
                titik[k] = {
                    "kode": k,
                    "lon": f"{px:.6f}",
                    "lat": f"{py:.6f}",
                    "metode": "polylabel",
                    "jarak_snap_km": "",
                    "terhubung": "FALSE",
                }
            else:
                nama, info = pilihan
                titik[k] = {
                    "kode": k,
                    "lon": f"{info['lon']:.6f}",
                    "lat": f"{info['lat']:.6f}",
                    "metode": f"snap_{nama}",
                    "jarak_snap_km": f"{info['jarak'] / 1000:.2f}",
                    "terhubung": "TRUE",
                }
        with OUT_TITIK.open("w", encoding="utf-8", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=["kode", "lon", "lat", "metode", "jarak_snap_km", "terhubung"])
            w.writeheader()
            w.writerows(titik[k] for k in kode_urut)
        print(f"Titik acuan -> {OUT_TITIK.relative_to(BASE)} (terhubung {sum(1 for v in titik.values() if v['terhubung'] == 'TRUE')}/{len(titik)})")

    if args.hanya_titik:
        return

    terhubung = [k for k in kode_urut if titik[k]["terhubung"] == "TRUE"]
    pos = {k: i for i, k in enumerate(kode_urut)}
    n = len(kode_urut)
    # Matriks awal None; nanti diisi rute OSRM atau waktu cadangan.
    matriks: list[list[int | None]] = [[None] * n for _ in range(n)]
    for k in kode_urut:
        matriks[pos[k]][pos[k]] = 0

    o_chunks = [terhubung[i : i + CHUNK] for i in range(0, len(terhubung), CHUNK)]
    d_chunks = o_chunks
    tugas = [(i, j) for i in range(len(o_chunks)) for j in range(len(d_chunks))]
    selesai = 0
    mulai = time.time()

    def kerja(tugas_ij):
        i, j = tugas_ij
        asal = o_chunks[i]
        tujuan = d_chunks[j]
        coords = [(float(titik[k]["lon"]), float(titik[k]["lat"])) for k in asal + tujuan]
        m = len(asal)
        data = klien.table(
            coords,
            sources=list(range(m)),
            destinations=list(range(m, m + len(tujuan))),
            annotations="duration",
        )
        durasi = data.get("durations")
        if durasi is None:
            raise RuntimeError("Respons OSRM tanpa durations")
        return i, j, asal, tujuan, durasi

    with ThreadPoolExecutor(max_workers=klien.workers) as ex:
        for i, j, asal, tujuan, durasi in ex.map(kerja, tugas):
            for a, baris in zip(asal, durasi):
                ia = pos[a]
                for b, nilai in zip(tujuan, baris):
                    if a == b:
                        continue
                    if nilai is not None:
                        matriks[ia][pos[b]] = max(1, round(float(nilai) / 60.0))
            selesai += 1
            if selesai % 20 == 0 or selesai == len(tugas):
                print(f"  blok OSRM {selesai}/{len(tugas)} ({time.time() - mulai:.0f} dtk)")

    # Waktu cadangan untuk pasangan tanpa rute atau titik tidak terhubung.
    kosong = 0
    cadangan = 0
    for i, ka in enumerate(kode_urut):
        a_ok = titik[ka]["terhubung"] == "TRUE"
        for j, kb in enumerate(kode_urut):
            if i == j:
                continue
            if not a_ok or titik[kb]["terhubung"] != "TRUE" or matriks[i][j] is None:
                if matriks[i][j] is None:
                    kosong += 1
                km = haversine_km(float(titik[ka]["lon"]), float(titik[ka]["lat"]), float(titik[kb]["lon"]), float(titik[kb]["lat"]))
                matriks[i][j] = PENALTI_MENIT + round(km * MENIT_PER_KM_CADANGAN)
                cadangan += 1

    maks = max(v for row in matriks for v in row if v is not None)
    if maks > 65535:
        raise SystemExit(f"Nilai waktu tempuh melebihi Uint16: {maks}")

    with OUT_MATRIKS.open("w", encoding="utf-8", newline="") as fh:
        fh.write("kode;" + ";".join(kode_urut) + "\n")
        for i, ka in enumerate(kode_urut):
            fh.write(ka + ";" + ";".join(str(v) for v in matriks[i]) + "\n")
    print(
        f"Matriks -> {OUT_MATRIKS.relative_to(BASE)}: {n}x{n}, nilai maks {maks} menit, "
        f"pasangan tanpa rute/tidak terhubung {cadangan} (null OSRM {kosong})."
    )


if __name__ == "__main__":
    main()
