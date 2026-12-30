# LOPI PKB — Versi Svelte

**Langkah Optimalisasi Penataan Insan ASN PKB/PLKB**

Dasbor Penataan Formasi Kosong karena Pensiun PKB/PLKB untuk enam provinsi Sulawesi. Repositori ini adalah versi **Svelte** dari dasbor R Shiny [pokja0/lopi_shiny](https://github.com/pokja0/lopi_shiny), dengan mesin simulasi, data agregat, dan kelima menu yang sama.

Aplikasi berjalan sepenuhnya di peramban (tanpa server) sehingga dapat dipublikasikan sebagai situs statis melalui GitHub Pages.

## Menjalankan

Butuh [Bun](https://bun.sh) (diuji dengan Bun 1.4.4).

```bash
bun install
bun run dev        # pratinjau pengembangan di http://localhost:5173
bun run build      # build produksi ke build/
bun run preview    # pratinjau hasil build di http://localhost:4173
bun test           # 27 tes paritas mesin simulasi terhadap acuan R
bun run check      # svelte-check (0 error)
```

Untuk build dengan basis path GitHub Pages:

```bash
BASE_PATH=/lopi_svelte bun run build
```

Di PowerShell: `$env:BASE_PATH="/lopi_svelte"; bun run build`.

## Kelima menu

1. **Ringkasan Formasi** — keputusan utama (sisa kekurangan, kekurangan awal, formasi dialihkan, kekurangan yang teratasi), grafik sisa kekurangan menurut lingkup penempatan (dapat diklik), tren tahunan 2026–2031, tabel kebutuhan minimum menurut wilayah, panel penempatan formasi (tetap/dialihkan dan jalur), grafik divergen kekurangan–kelebihan (mode Sebelum/Sesudah, tingkat provinsi/kabupaten/kota/kecamatan, grafik/tabel lengkap), serta diagram Sankey asal–tujuan formasi (provinsi/kabupaten/kota/kecamatan) dan tabel lengkap.
2. **Peta dan Rincian** — peta Leaflet luring (warna kekurangan 0–≥4 dan abu-abu perlu verifikasi; mode Sebelum/Sesudah; klik poligon untuk rincian), rincian kecamatan (cara menghitung kebutuhan minimum, rincian BUP per tahun), dan **Lembar Keputusan** dengan empat tampilan (rekap kabupaten/kota, rincian kecamatan, arus formasi, perlu verifikasi), pencarian, paginasi, dan **Unduh CSV**.
3. **Desa dan Petugas** — desa yang memerlukan petugas pengganti (TAPIS), pensiun menurut jenjang jabatan, tabel pelatihan dan perlengkapan petugas, serta data yang perlu verifikasi.
4. **Layanan dan Data** — KPI layanan KB, Peta Jabatan dan CPNS 2026, domisili dan wilayah tugas, formasi CPNS menurut kategori, ringkasan dan model hubungan domisili–capaian KB, serta grafik KB baru menurut beban petugas (zona Optimal/Jenuh/Kritis).
5. **Non-ASN** — KPI Non-ASN, catatan kandidat prioritas PPPK, perbandingan capaian layanan Non-ASN vs ASN, grafik usia, grafik pendidikan dan pelatihan, serta tabel Non-ASN menurut wilayah (provinsi/kabupaten/kota/kecamatan).

Filter wilayah (provinsi → kabupaten/kota → kecamatan) dan filter simulasi (batas tahun pensiun 2027–2031, lingkup penempatan, PUS per ASN 700–2.000, desa/kelurahan per ASN 1–10) tersedia di bagian atas. Pilihan disimpan di URL (`?menu=...&prov=...&pus=...&desa=...`) sehingga dapat dibagikan.

## Teknologi

- **SvelteKit 3 + Svelte 5 (runes)** dengan `@sveltejs/adapter-static` (SPA statis).
- **Bun** untuk instalasi paket, skrip, dan pengujian (`bun.lock` di-commit).
- **TypeScript** untuk modul inti (`src/lib/engine.ts`, `data.ts`, `state.svelte.ts`, `ui.ts`); komponen Svelte memakai `<script>` JavaScript ringkas.
- **ECharts 6** (renderer SVG, modul terpilih) untuk grafik, **Leaflet 1.9** + GeoJSON lokal untuk peta, **PapaParse** untuk CSV, **Bootstrap Icons** untuk ikon, font **Rubik** (SIL OFL) disertakan di `static/fonts/`.

## Struktur

```
lopi_svelte/
├── src/
│   ├── app.css               # tema visual LOPI PKB (tokens warna, kartu, tabel, responsif)
│   ├── app.html
│   ├── lib/
│   │   ├── engine.ts         # porting R/data.R: kebutuhan minimum, alokasi jarak terdekat, ringkas, arus
│   │   ├── data.ts           # pemuat CSV/GeoJSON agregat
│   │   ├── state.svelte.ts   # filter, parameter simulasi, cache 4 lingkup, sinkronisasi URL
│   │   ├── ui.ts             # warna, label, konstanta, unduh CSV
│   │   ├── components/       # Panel, Kpi, EChart, DataTable, PlainTable, Modal
│   │   └── menus/            # Ikhtisar, Peta, Pengaman, Analisis, NonAsn
│   └── routes/               # +layout, +page (shell, navigasi, filter, panduan)
├── static/
│   ├── data/csv/             # 16 CSV agregat Non-PII (termasuk beban_kb.csv)
│   ├── data/geojson/         # batas kecamatan dan provinsi
│   ├── data/sumber/          # dokumen sumber batas wilayah dan CPNS 2026
│   ├── fonts/                # Rubik + lisensi OFL
│   └── logo/lopi.svg
├── tools/ekspor_data_svelte.R # penyalin data + ekspor beban_kb + pembuat fixture uji
├── tests/engine.test.ts      # uji paritas terhadap R
├── tests/fixtures/           # fixture acuan dari R (commit 0990b30)
└── .github/workflows/deploy.yml
```

## Sumber data dan paritas perhitungan

- Acuan implementasi: `dashboard-shiny` commit **0990b30** ("Tambahkan spinner saat grafik dan peta dimuat", 31 Desember 2026).
- Mesin simulasi adalah porting langsung `R/data.R`: urutan alokasi **prioritas kapasitas PUS → jarak terdekat (`lon`/`lat`) → rasio kebutuhan/stok → PUS terbesar → urutan data sumber**, dengan batas kebutuhan minimum tidak melebihi jumlah desa/kelurahan.
- `bun test` memeriksa 19 kasus acuan (empat lingkup penempatan, lima tahun, tujuh skenario ambang), 1.007 kecamatan, 1026 baris wilayah, 19 kecamatan verifikasi, tabel `keputusan`, `arus_kab`, `bupTahunan`, dan `judul()` terhadap `tools::toTitleCase` R. Seluruh **27 tes lulus**.
- Angka acuan utama:
  - Pengaturan awal 1.250 PUS / 3 desa, lingkup antarprovinsi, hingga 2031: kebutuhan 4.136 ASN; kekurangan awal 1.014; 299 dialihkan; 715 sisa kekurangan di 301 kecamatan.
  - Skenario pembanding 1.000 PUS / 5 desa: kebutuhan 3.490; 736 formasi kosong; 348 dialihkan (75/120/153 jalur); sisa 245 di 134 kecamatan.
  - Sulawesi Barat pada pengaturan awal: 38 formasi dialihkan, 11 formasi masuk, 11 dari 11 kekurangan teratasi (100%).
  - Gorontalo → Kabupaten Gorontalo → Tabongo: 26 → 7 → 2 formasi kosong karena pensiun hingga 2031.

### Sumber dan batasan

- Komposisi dan penugasan petugas: SIGA K/0 23 Desember 2026 (agregat Non-PII).
- Layanan KB: SIGA Januari–November 2026 (1.026 kecamatan).
- Peta Jabatan 2026: dokumen 203/KEP/B2/2026 (konteks, belum direkonsiliasi dengan K/0).
- CPNS 2026: SSCASN per 28 Desember 2026.
- Batas wilayah: `cahyadsn/wilayah_boundaries` dan `ardian28/GeoJson-Indonesia-38-Provinsi` (lisensi MIT; lihat `static/data/sumber/SUMBER_BATAS_WILAYAH.md`).
- **Hanya agregat wilayah Non-PII** yang ada di repositori ini. Data mentah SIGA/K/0 yang memuat data pribadi tidak disertakan dan tidak boleh ditambahkan. Data `beban_kb.csv` diekspor dari `konteks.rds` (belum tersedia di ekspor CSV versi Shiny).

## Memperbarui data

Jika data di `dashboard-shiny` berubah:

```bash
# dari folder lopi_svelte; sesuaikan path Rscript bila perlu
Rscript --vanilla tools/ekspor_data_svelte.R ../dashboard-shiny
bun test
```

Skrip menyalin CSV/GeoJSON/dokumen sumber, mengekspor ulang `beban_kb.csv`, dan menulis ulang `tests/fixtures/referensi-simulasi.json` dari `dashboard-shiny/R/data.R`. Setelah itu periksa kembali bila ada angka/istilah yang berubah di README.

## Deploy GitHub Pages

Workflow `.github/workflows/deploy.yml` membangun aplikasi dengan `BASE_PATH=/lopi_svelte` dan mengunggah folder `build/` ke GitHub Pages setiap kali branch `main` di-push (atau dipicu manual lewat tab Actions).

Sekali saja, buka **Settings → Pages** di repositori `pokja0/lopi_svelte`, lalu pilih **Source: GitHub Actions**. Setelah workflow selesai, dasbor tersedia di:

`https://pokja0.github.io/lopi_svelte/`

## Deploy Vercel

Repositori juga siap di-deploy ke Vercel (tanpa konfigurasi tambahan). File `vercel.json` menetapkan `framework: null`, `installCommand: bun install`, `buildCommand: bun run build`, dan `outputDirectory: build` karena hasil `adapter-static` ditulis ke folder `build/`. Di Vercel, aplikasi tersaji di akar domain (`/`) sehingga `BASE_PATH` tidak perlu diisi.

Jika muncul pesan `No Output Directory named "public" found`, pastikan `vercel.json` ikut ter-commit dan pengaturan **Project Settings → Build & Development Settings → Output Directory** tidak menimpanya (biarkan memakai konfigurasi dari `vercel.json`).
