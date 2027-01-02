# Matriks Waktu Tempuh Jalan Antarkecamatan

Berkas: `static/data/csv/waktu_tempuh.csv` (1.026 × 1.026; menit, bilangan bulat).
Dihitung: 2 Januari 2027 di luar dasbor; dasbor hanya membaca berkas statis dan tidak memanggil layanan routing saat runtime.

## Sumber dan lisensi

- Jaringan jalan: OpenStreetMap © kontributor OpenStreetMap, lisensi ODbL.
- Mesin routing: OSRM profil **mobil** (`driving`) melalui layanan tabel publik `https://router.project-osrm.org`.
- Skrip: `tools/siapkan_waktu_tempuh.py` (perintah `bun run waktu:tempuh`; membutuhkan Python, `requests`, `shapely`, dan internet).
- Titik acuan per kecamatan: `tools/data/titik_acuan.csv`.

## Titik acuan

1. Untuk setiap poligon kecamatan dihitung **polylabel** (titik terdalam di dalam batas) dan **centroid** dari `kecamatan_1026.csv`.
2. Kedua kandidat dicocokkan ke jaringan jalan OSRM. Dipilih kandidat dengan jarak snap terkecil yang memenuhi: jarak ke jalan ≤ 20 km dan titik hasil snap berada di dalam batas atau paling jauh sekitar 5 km dari batas kecamatan.
3. Hasil: **1.008 kecamatan terhubung** ke jaringan jalan OSRM (jarak snap maksimum 17,85 km) dan **18 kecamatan tidak terhubung** karena polanya kepulauan kecil/tanpa jalan mobil di OSM atau daerah yang jalannya belum terpetakan:
   - KEP. BALA BALAKANG (MAMUJU), RAMPI (LUWU UTARA), KEPULAUAN SANGKARRANG (KOTA MAKASSAR), PULAU SEMBILAN (SINJAI), KEPULAUAN TANAKEKE (TAKALAR)
   - LIUKANG KALMAS, LIUKANG TANGAYA, LIUKANG TUPABBIRING (PANGKAJENE KEPULAUAN)
   - BANGKURUNG, BOKAN KEPULAUAN, LABOBO (BANGGAI LAUT)
   - TALATAKO (TOJO UNA UNA), BATU ATAS (BUTON SELATAN), TALAGA RAYA (BUTON TENGAH), UEESI (KOLAKA TIMUR)
   - KEPULAUAN MARORE, NUSA TABUKAN, TATOARENG (KEPULAUAN SANGIHE)

## Perhitungan

- Waktu tempuh OSRM (detik) dibulatkan ke menit terdekat, minimal 1 menit untuk pasangan berbeda; diagonal 0.
- Di antara 1.008 kecamatan terhubung, seluruh 1.015.056 pasangan berarah memiliki rute OSRM (termasuk penyeberangan feri yang ada di OSM). Nilai maksimum 5.848 menit.
- Untuk semua pasangan yang melibatkan 18 kecamatan tidak terhubung, digunakan waktu cadangan:

  `waktu_cadangan = 6.000 menit + 1,5 menit/km × jarak garis lurus (haversine)`

  Nilai 6.000 menit membuat pasangan tanpa rute selalu diurutkan setelah pasangan yang terhubung, lalu diurutkan menurut jarak garis lurus. Nilai maksimum matriks 8.415 menit (masih dalam `Uint16`).
- Tidak ada pasangan terhubung yang bernilai `null` pada saat perhitungan.

## Dampak pada simulasi

Waktu tempuh hanya menjadi **penentu urutan tujuan** setelah prioritas kapasitas PUS, rasio kebutuhan/stok, dan jumlah PUS. Angka agregat kebutuhan, pensiun, kekurangan, dan sisa per lingkup tidak berubah. Yang berubah adalah pasangan asal–tujuan, aliran Sankey, dan sebaran penerimaan/sisa per kecamatan. Pada skenario 1.000 PUS/5 desa, antarprovinsi, 2031, sisa 155 ASN tersebar di **81 kecamatan** (sebelumnya 83 dengan jarak garis lurus).

## Batas interpretasi

- Perkiraan waktu tempuh **tanpa lalu lintas, musim, kondisi jalan, dan jadwal feri rinci**; OSRM memakai kecepatan dan aturan jaringan OSM.
- Cakupan jalan OSM di pedalaman Sulawesi belum tentu lengkap; 18 kecamatan yang ditandai tidak terhubung dapat berasal dari keterbatasan data OSM, bukan ketiadaan jalan di lapangan.
- Waktu tempuh adalah proksi aksesibilitas untuk mengurutkan rekomendasi, bukan ukuran biaya mutasi atau keputusan akhir. Rekomendasi tetap indikatif dan tidak mengikat.
- Reproduksi: jalankan `python tools/siapkan_waktu_tempuh.py` (memakai layanan publik OSRM; hargai batas layanan). Parameter `--lewati-titik` memakai `tools/data/titik_acuan.csv` yang sudah ada; `--hanya-titik` hanya memperbarui titik acuan.
