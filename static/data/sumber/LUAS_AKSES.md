# Luas Desa/Kelurahan dan Indeks Akses Kecamatan

Berkas runtime: `static/data/csv/luas_akses_kecamatan.csv` (1.026 baris).
Audit per desa: `tools/data/desa_luas_akses.csv` (10.580 entri, nama wilayah publik, Non-PII).
Dihitung: 2 Januari 2027 di luar dasbor dengan `tools/siapkan_luas_akses.py` (`bun run luas:akses`).

## Format

`kode,luas_desa,akses_menit,indeks_akses`

- `luas_desa`: daftar luas desa/kelurahan (km², 3 desimal) dipisah `;`, urutannya sama dengan daftar `pus_desa` pada `pus_desa_kecamatan.csv`.
- `akses_menit`: daftar waktu tempuh desa/kelurahan ke pusat kecamatan (menit) dipisah `;`, urutan sama.
- `indeks_akses`: indeks akses kecamatan 0–1 (0 = paling mudah, 1 = paling sulit), peringkat persentil median `akses_menit` di antara 1.026 kecamatan.

## Sumber

- **Batas desa/kelurahan:** `cahyadsn/wilayah_boundaries` (`db/kel/{prov}/{kab}.sql`, MIT), 81 kabupaten/kota di enam provinsi Sulawesi; 10.549 poligon desa valid.
- **PUS per desa:** `master_desa.csv` (PUS November 2026), 10.577 baris master + 3 desa tanpa baris PUS (diisi 0).
- **Titik pusat kecamatan:** `tools/data/titik_acuan.csv` (hasil snap OSRM/OpenStreetMap).
- **Routing desa → pusat kecamatan:** OSRM publik profil mobil (`router.project-osrm.org`), batch 50 desa + 50 titik pusat, `annotations=duration`. Tidak ada panggilan OSRM saat dasbor dibuka.

## Metode

1. **Luas desa:** luas geodesik WGS84 dihitung dari poligon batas desa; titik acuan desa diambil dari polylabel poligon terbesar.
2. **Pencocokan nama:** nama desa master dicocokkan ke batas desa dalam kecamatan yang sama (normalisasi huruf besar/aksen/tanda baca, lalu kemiripan nama ≥ 0,82). Hasil: **10.504 dari 10.580 entri desa cocok** (10.577 master + 3 pad). Untuk 76 entri yang tidak cocok (terutama perbedaan ejaan, batas desa belum tersedia, atau desa baru), luas memakai rata-rata desa lain di kecamatan yang sama dan akses memakai median kecamatan; 3 desa pad memakai fallback yang sama.
3. **Waktu tempuh desa:** titik polylabel desa dirutekan ke titik pusat kecamatan; waktu (detik) dibulatkan ke menit, minimal 1 menit. Waktu `null` OSRM (tidak ada pada perhitungan ini: 0) akan diganti 480 menit.
4. **Akses kecamatan:** median `akses_menit` seluruh desa/kelurahan dalam kecamatan.
5. **Indeks akses:** peringkat persentil median waktu tempuh antar 1.026 kecamatan: `(jumlah kecamatan dengan waktu lebih kecil + 0,5 × jumlah yang sama) / (1.026 − 1)`, dibatasi 0–1.

Contoh:
- **Pana** (Mamasa): 13 desa, luas total 179,6 km², median waktu tempuh desa→pusat kecamatan 26 menit, indeks akses **0,7649**.
- **Biringkanaya** (Kota Makassar): 11 desa, luas total 37,2 km², median waktu tempuh 6 menit, indeks akses **0,1371**.
- Median luas desa/kelurahan Sulawesi (audit): 7,33 km².

## Dipakai pada kebutuhan minimum

`bobot_desa = bobot_PUS × bobot_luas × faktor_akses`

- `bobot_PUS = max(50%, min(1, PUS_desa ÷ (ambang_PUS ÷ ambang_desa)))`
- `bobot_luas = clamp(luas_desa ÷ 10 km², 0,5, 2)`
- `faktor_akses = 1 + 0,5 × indeks_akses`

`desa_setara = Σ bobot_desa`; `kebutuhan = min(desa, max(1, ceil(PUS ÷ ambang_PUS), ceil(desa_setara ÷ ambang_desa)))`.

## Batas interpretasi

- Waktu tempuh memakai jaringan jalan OpenStreetMap dan belum memperhitungkan lalu lintas, musim, kondisi jalan aktual, atau jadwal feri rinci.
- Poligon desa berasal dari versi batas yang tersedia di sumber (pembaruan 2026); total luas desa dapat berbeda sedikit dari poligon kecamatan karena perbedaan versi batas dan enclosure laut.
- Batas desa dan nama desa adalah data wilayah publik; tidak ada data pribadi dalam berkas ini.
- Parameter 50%, 10 km², batas 0,5–2, dan β 0,5 adalah parameter kebijakan awal; sensitivitasnya perlu dilaporkan bersama hasil simulasi.
