# Data dasbor LOPI PKB versi Svelte

Folder ini berisi seluruh data yang dibaca aplikasi, semuanya **agregat wilayah Non-PII**: tidak ada nama, NIP, NIK, tanggal lahir, nomor register, atau data pribadi lain. Data mentah SIGA/K/0 tidak disertakan dan tidak boleh ditambahkan ke repositori ini.

Sumber: `dashboard-shiny/data/` commit `0990b30`, diekspor ulang dengan `tools/ekspor_data_svelte.R`; `pus_desa_kecamatan.csv` dibangun dengan `tools/ekspor_pus_desa.ts` dari `master_desa.csv` (PUS November 2026); `waktu_tempuh.csv` dibangun dengan `tools/siapkan_waktu_tempuh.py` dari OSRM/OpenStreetMap (2 Januari 2027); `luas_akses_kecamatan.csv` dibangun dengan `tools/siapkan_luas_akses.py` dari batas desa cahyadsn/wilayah_boundaries, master_desa, dan OSRM/OpenStreetMap (2 Januari 2027).

## CSV agregat (`csv/`)

| Berkas | Baris | Isi pokok |
|---|---:|---|
| `kecamatan_1026.csv` | 1.026 | Tabel dasar kecamatan; `k26`–`k31` = ASN mencapai BUP 2026–2031; `verifikasi` terisi untuk 19 kecamatan yang ditahan dari simulasi; `lon`/`lat` = centroid batas wilayah (tidak lagi dipakai untuk pemilihan tujuan) |
| `pus_desa_kecamatan.csv` | 1.026 | Daftar PUS tiap desa/kelurahan per kecamatan (`kode`, `pus_desa` dipisahkan `;`); 10.580 entri desa, berasal dari PUS November 2026 (`master_desa.csv` ide-03), dipakai untuk bobot PUS desa setara (bobot minimum 50%); 3 desa tanpa baris PUS diisi 0 |
| `luas_akses_kecamatan.csv` | 1.026 | `kode,luas_desa,akses_menit,indeks_akses`: daftar luas desa/kelurahan (km²) dan waktu tempuh desa→pusat kecamatan (menit) dipisah `;`, urutan sama dengan `pus_desa`; indeks akses kecamatan 0–1. Sumber batas desa cahyadsn (MIT), OSRM/OpenStreetMap; 10.504 dari 10.580 entri desa cocok dengan batas desa, sisanya fallback rata-rata kecamatan; lihat `sumber/LUAS_AKSES.md` |
| `waktu_tempuh.csv` | 1.026 | Matriks perkiraan waktu tempuh jalan antarkecamatan (menit, bilangan bulat) 1.026 × 1.026; baris pertama `kode;<tujuan...>`, baris berikutnya `<asal>;<nilai...>`. Sumber OSRM/OpenStreetMap profil mobil; 1.008 kecamatan terhubung jaringan jalan; 18 kecamatan kepulauan/tanpa jalan OSM memakai waktu cadangan 6.000 menit + 1,5 menit/km jarak garis lurus; lihat `sumber/WAKTU_TEMPUH.md` |
| `beban_kb.csv` | 1.026 | Agregat beban petugas per kecamatan: `pus`, `baru`, `kelompok_desa`, `kelompok_pus` (dari `konteks.rds$beban_kb`) |
| `rawan_desa.csv` | 3.060 | Desa yang memerlukan petugas pengganti per periode TAPIS: `kode`, `tahun`, `rawan`, `pus` |
| `desa_non_asn.csv` | 821 | `desa_non` (desa hanya dibina Non-ASN), `mandiri` (PUS) per kecamatan, cakupan Juni 2026 |
| `profil_petugas.csv` | 1.101 | Rekap petugas per wilayah: `total`, `non`, `tanpa_kip`, `kosong`, `motor_non`, `android_non`, `motor`, `android`, `lintas`, `periksa` |
| `pensiun_jenjang.csv` | 867 | `awal` (BUP hingga 2026), `lanjut` (2027–2031), `jabatan` per wilayah |
| `mutu_desa.csv` | 1.026 | Kualitas pencocokan desa: `tersambung`, `belum`, `parsial` per `kode` |
| `sdm.csv` | 1.581 | Agregat SDM per wilayah dan `status`: jumlah, usia valid/anomali, pendidikan, prodi, pelatihan, perlengkapan, desa binaan |
| `sdm_usia.csv` | 9.663 | Sebaran usia teragregasi per wilayah, status, dan usia; tanpa tanggal lahir |
| `capaian_kecamatan.csv` | 1.026 | Agregat layanan kecamatan: `pus`, `pa`, `pa_modern`, `kbpp`, `kb_baru`, `unmet`, `mkjp`, `fte_asn`, `fte_nonpns` |
| `domisili.csv` | 2.270 | Jumlah petugas per wilayah dan `kelas` jarak alamat–wilayah tugas |
| `capaian_domisili.csv` | 1.007 | Agregat kecamatan untuk analisis domisili: `asn`, `local_asn`, `pus`, `kb`, `mc`, `un`, `ppn` |
| `model_domisili.csv` | 5 | Ringkasan model hubungan domisili dan capaian KB |
| `cpns_2026.csv` | 15 | Formasi CPNS 2026 per `prov`, `kelompok`, `kategori`, `jumlah` |
| `peta_jabatan_provinsi.csv` | 6 | Konteks Peta Jabatan 2026 per provinsi |
| `jenjang_jabatan.csv` | 7 | Urutan nama jenjang jabatan untuk grafik pensiun |

## GeoJSON (`geojson/`)

- `batas_kecamatan.geojson` — 1.026 poligon kecamatan, atribut `kode`.
- `batas_provinsi.geojson` — 6 poligon provinsi, atribut `PROVINSI`.

## Dokumen sumber (`sumber/`)

- `SUMBER_BATAS_WILAYAH.md` — sumber, lisensi MIT, dan pencocokan batas wilayah.
- `CPNS_2026.md` dan `spf_kemendukbangga_2026.csv` — sumber dan ekstrak publik formasi CPNS 2026 Kemendukbangga/BKKBN.
- `WAKTU_TEMPUH.md` — metode, sumber OpenStreetMap/OSRM, titik acuan, waktu cadangan, dan batas interpretasi matriks waktu tempuh.
- `LUAS_AKSES.md` — sumber batas desa, metode luas dan indeks akses desa/kecamatan, cakupan pencocokan, serta pemakaiannya pada kebutuhan minimum.
- `kec_code_map.csv` — pemetaan kode wilayah.

## Sumber dan batas data

- Komposisi dan penugasan petugas: SIGA K/0 23 Desember 2026 (agregat Non-PII).
- Layanan KB: SIGA Januari–November 2026, 1.026 kecamatan; KBPP dan KB baru mengikuti lokasi fasilitas kesehatan.
- Peta Jabatan 2026: dokumen 203/KEP/B2/2026 (konteks, belum direkonsiliasi dengan K/0).
- CPNS 2026: SSCASN per 28 Desember 2026.
- Batas wilayah: MIT; lihat `sumber/SUMBER_BATAS_WILAYAH.md`.
- Waktu tempuh jalan: OpenStreetMap © kontributor OpenStreetMap (ODbL) melalui OSRM profil mobil, dihitung 2 Januari 2027; perkiraan tanpa lalu lintas, musim, atau jadwal feri rinci; lihat `sumber/WAKTU_TEMPUH.md`.
- Luas desa dan indeks akses: batas desa cahyadsn/wilayah_boundaries (MIT) dan routing OSRM/OpenStreetMap; lihat `sumber/LUAS_AKSES.md`.
- Ambang simulasi, definisi indikator, dan cara membaca dasbor ada di `../README.md` (versi Svelte) dan README versi R Shiny.
