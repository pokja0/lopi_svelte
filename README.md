# LOPI PKB — Versi Svelte

**Langkah Optimalisasi Penataan Insan ASN PKB/PLKB**

Wadah rencana untuk membangun ulang dasbor **LOPI PKB** dengan Svelte. Versi yang saat ini berjalan dan telah teruji adalah versi R Shiny di [pokja0/lopi_shiny](https://github.com/pokja0/lopi_shiny).

> **Status:** masih berupa rencana. Folder ini belum berisi kode aplikasi; README ini disiapkan agar repositori tidak kosong.

## Tentang dasbor

Dasbor membandingkan usulan lokasi **formasi kosong karena pensiun** ASN PKB/PLKB di enam provinsi Sulawesi. Formasi kosong karena pensiun adalah formasi yang terbuka saat ASN mencapai batas usia pensiun (BUP), bukan tambahan formasi baru. Penempatan mengikuti kebutuhan kecamatan dan lingkup penempatan yang dipilih; pegawai aktif tetap bertugas di wilayahnya.

Rencana cakupan versi Svelte mengikuti kelima menu versi Shiny:

1. **Ringkasan Formasi** — sisa kekurangan, perbandingan lingkup penempatan, tren tahunan, tabel wilayah, kekurangan–kelebihan, dan diagram Sankey asal–tujuan formasi.
2. **Peta dan Rincian** — peta kekurangan per kecamatan, rincian kecamatan, Lembar Keputusan, unduh CSV.
3. **Desa dan Petugas** — desa yang memerlukan petugas pengganti, pensiun menurut jenjang, pelatihan dan perlengkapan, data yang perlu verifikasi.
4. **Layanan dan Data** — capaian layanan, Peta Jabatan dan CPNS 2026, domisili dan wilayah tugas, KB baru menurut beban petugas.
5. **Non-ASN** — perbandingan capaian, usia, pendidikan, pelatihan, dan tabel Non-ASN menurut wilayah sebagai bahan usulan prioritas PPPK.

## Rencana teknis

- SvelteKit dengan adapter statis (dapat dipublikasikan lewat GitHub Pages).
- Mesin simulasi diporting dari `R/data.R` versi Shiny dan diuji terhadap angka acuan yang sama.
- Data agregat Non-PII (CSV dan GeoJSON) diambil dari folder `data/` versi Shiny.
- Tampilan mengikuti identitas visual LOPI PKB: logo, font Rubik, warna semantik kartu, dan tema visual yang sama.

Rencana struktur folder:

```
lopi_svelte/
├── src/          # komponen Svelte dan mesin simulasi
├── static/       # data agregat Non-PII, GeoJSON, logo, font
└── README.md
```

## Sumber dan batasan data

- Komposisi dan penugasan petugas: SIGA K/0 23 Desember 2026 (agregat Non-PII).
- Layanan KB: SIGA Januari–November 2026, 1.026 kecamatan.
- Peta Jabatan 2026: dokumen 203/KEP/B2/2026 (konteks, belum direkonsiliasi dengan K/0).
- CPNS 2026: SSCASN per 28 Desember 2026.
- Batas wilayah: `cahyadsn/wilayah_boundaries` dan `ardian28/GeoJson-Indonesia-38-Provinsi` (lisensi MIT).
- **Hanya agregat wilayah Non-PII** yang boleh disimpan di repositori ini. Data mentah SIGA/K/0 yang memuat data pribadi tidak disertakan dan tidak boleh ditambahkan.

Rincian aturan perhitungan, istilah, dan cara membaca dasbor mengikuti [README versi Shiny](https://github.com/pokja0/lopi_shiny).
