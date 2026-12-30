# Sumber data batas wilayah

Folder ini menyimpan data batas wilayah Non-PII untuk keperluan peta pada dokumen dan dashboard ide-04. Data batas **tidak dipakai untuk perhitungan formasi**; seluruh angka simulasi tetap berasal dari data SIGA dan K/0.

## Berkas

| Berkas | Isi | Sumber |
|---|---|---|
| `sulawesi_kec.geojson` | 1.028 poligon kecamatan di 6 provinsi Sulawesi, atribut `kode`, `nama`, `kab` | `cahyadsn/wilayah_boundaries`, folder `db/kec/wilayah_boundaries_kec_71.sql`–`76.sql` |
| `sulawesi_prov.geojson` | 6 poligon provinsi Sulawesi, atribut `KODE_PROV`, `PROVINSI` | `ardian28/GeoJson-Indonesia-38-Provinsi`, `Provinsi/38 Provinsi Indonesia - Provinsi.json` |
| `kec_code_map.csv` | Pemetaan 1.026 kecamatan pada `03_kecamatan.csv` (K/0 23 Desember 2026) ke kode wilayah | Dibangun oleh `skrip/00_siapkan_batas.py` |
| `sulawesi_kec_ringkas.geojson` | Versi ringkas untuk peta luring (sederhana 1.000 m) | Dibangun oleh `skrip/04_peta.R` |

## Lisensi dan tanggal

- `cahyadsn/wilayah_boundaries`: lisensi MIT; mengacu pada Kepmendagri No. 300.2.2-2430 Tahun 2025; berkas kecamatan diperbarui hingga 29 Juli 2026 dan memuat penambahan kecamatan tahun 2026. Koordinat pada SQL asli tersimpan sebagai `[lintang, bujur]` dan telah ditukar ke `[bujur, lintang]` sesuai GeoJSON.
- `ardian28/GeoJson-Indonesia-38-Provinsi`: lisensi MIT; data SHP berasal dari Badan Informasi Geospasial. Berkas `Kabupaten` pada repo tersebut tidak dipakai karena atributnya memuat nama desa contoh dan tidak menyediakan layer kecamatan.
- Tanggal unduh: 28 Desember 2026.

## Pencocokan dengan data K/0

Dari 1.026 kecamatan pada `03_kecamatan.csv`:

- 989 cocok langsung setelah normalisasi huruf, tanda baca, dan awalan `KABUPATEN`/`KOTA`;
- 16 cocok setelah normalisasi nama kabupaten (mis. Pangkajene Kepulauan, Parepare);
- 21 cocok melalui alias ejaan/nama, tercantum di `ALIAS` pada `skrip/00_siapkan_batas.py`, termasuk Limbong → Rongkong (Perda Kabupaten Luwu Utara No. 4 Tahun 2015).
- 0 kecamatan tidak cocok; tidak ada kode ganda.

Dua kecamatan pada data batas belum ada dalam data K/0 23 Desember 2026: **Toili Jaya (72.01.24)** dan **Sombori Kepulauan (72.06.20)**, keduanya di Sulawesi Tengah. Keduanya tidak digambarkan pada peta dan dicantumkan pada catatan kaki.

Sembilan belas kecamatan yang ditahan dari analisis (13 kecamatan terkait petugas lintas kecamatan dan 6 kecamatan tanpa catatan petugas) digambarkan dengan warna abu-abu berlabel "Perlu verifikasi"; kecamatan tersebut tidak diberi nilai nol.
