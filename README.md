# LOPI PKB — Versi Svelte

**Langkah Optimalisasi Penataan Insan ASN PKB/PLKB**

Dasbor Pemerataan Beban Kerja PKB/PLKB akibat Pensiun untuk enam provinsi Sulawesi. Pensiun tidak membuka lowongan, tetapi menambah beban kerja ASN yang tersisa; kebiasaan umum, beban itu langsung ditanggung ASN di kecamatan yang sama. Dasbor ini membantu melihat apakah beban tambahan dapat lebih merata dan menguji kemungkinan lain selain menambah beban ke ASN di kecamatan asal. Repositori ini adalah versi **Svelte** dari dasbor R Shiny [pokja0/lopi_shiny](https://github.com/pokja0/lopi_shiny), dengan mesin simulasi, data agregat, dan kelima menu yang sama.

Aplikasi dasbor berjalan di peramban, ditambah asisten AI **Tanya Data** melalui endpoint server `/api/chat` (Vercel Serverless Function) sehingga API key tetap aman di server.

## Menjalankan

Butuh [Bun](https://bun.sh) (diuji dengan Bun 1.4.4).

```bash
bun install
bun run dev        # pratinjau pengembangan di http://localhost:5173
bun run build      # build Vercel (adapter-vercel, .vercel/output)
bun test           # 42 tes: paritas mesin simulasi R + tools/validasi Tanya Data
bun run check      # svelte-check (0 error, 0 warning)
```

Untuk mencoba Tanya Data secara lokal, salin `.env.example` menjadi `.env` lalu isi `OPENCODE_API_KEY` dari workspace OpenCode Go Anda. Tanpa kunci, dasbor tetap berjalan dan panel Tanya Data menampilkan pesan konfigurasi.

## Kelima menu

1. **Ringkasan Formasi** — keputusan utama (sisa kekurangan, kekurangan awal, diusulkan ke kecamatan lain, kekurangan yang teratasi), grafik sisa kekurangan menurut lingkup penempatan (dapat diklik), tren tahunan 2026–2031, tabel kebutuhan minimum menurut wilayah, panel pembagian beban tambahan karena pensiun (ditanggung ASN di kecamatan asal, diusulkan ke kecamatan lain, dan jalurnya), grafik divergen kekurangan–kelebihan (mode Sebelum/Sesudah, tingkat provinsi/kabupaten/kota/kecamatan, grafik/tabel lengkap), serta diagram Sankey asal–tujuan pemerataan beban (provinsi/kabupaten/kota/kecamatan) dan tabel lengkap.
2. **Peta dan Rincian** — peta Leaflet luring (warna kekurangan 0–≥4 dan abu-abu perlu verifikasi; mode Sebelum/Sesudah; klik poligon untuk rincian), rincian kecamatan (cara menghitung kebutuhan minimum, rincian BUP per tahun), dan **Lembar Keputusan** dengan empat tampilan (rekap kabupaten/kota, rincian kecamatan, asal dan tujuan pemerataan beban, perlu verifikasi), pencarian, paginasi, dan **Unduh CSV**.
3. **Desa dan Petugas** — desa yang memerlukan petugas pengganti (TAPIS), pensiun menurut jenjang jabatan, tabel pelatihan dan perlengkapan petugas, serta data yang perlu verifikasi.
4. **Layanan dan Data** — KPI layanan KB, Peta Jabatan dan CPNS 2026, domisili dan wilayah tugas, formasi CPNS menurut kategori, ringkasan dan model hubungan domisili–capaian KB, serta grafik KB baru menurut beban petugas (zona Optimal/Jenuh/Kritis).
5. **Non-ASN** — KPI Non-ASN, catatan kandidat prioritas PPPK, perbandingan capaian layanan Non-ASN vs ASN, grafik usia, grafik pendidikan dan pelatihan, serta tabel Non-ASN menurut wilayah (provinsi/kabupaten/kota/kecamatan).

Filter wilayah (provinsi → kabupaten/kota → kecamatan) dan filter simulasi (batas tahun pensiun 2027–2031, lingkup penempatan, PUS per ASN 700–2.000, desa/kelurahan per ASN 1–10) tersedia di bagian atas. Pilihan disimpan di URL (`?menu=...&prov=...&pus=...&desa=...`) sehingga dapat dibagikan.

## Teknologi

- **SvelteKit 3 + Svelte 5 (runes)** dengan `@sveltejs/adapter-vercel` (halaman + serverless function `/api/chat`).
- **Bun** untuk instalasi paket, skrip, dan pengujian (`bun.lock` di-commit).
- **TypeScript** untuk modul inti (`src/lib/engine.ts`, `data-core.ts`, `state.svelte.ts`, `ui.ts`, `src/lib/server/*`, `src/env.ts`); komponen Svelte memakai `<script>` JavaScript ringkas.
- **Vercel AI SDK 7** (`ai`, `@ai-sdk/svelte`, `@ai-sdk/openai-compatible`, `zod`) untuk streaming chat + tool calling ke OpenCode Go (`deepseek-v4.1-flash`).
- **ECharts 6** (renderer SVG, modul terpilih) untuk grafik, **Leaflet 1.9** + GeoJSON lokal untuk peta, **PapaParse** untuk CSV, **Bootstrap Icons** untuk ikon, font **Rubik** (SIL OFL) disertakan di `static/fonts/`.

## Struktur

```
lopi_svelte/
├── src/
│   ├── app.css               # tema visual LOPI PKB + panel Tanya Data
│   ├── app.html
│   ├── env.ts                # skema env server-only (OPENCODE_API_KEY, CHAT_MODEL, OPENCODE_GO_BASE_URL)
│   ├── lib/
│   │   ├── engine.ts         # porting R/data.R: kebutuhan minimum, alokasi jarak terdekat, ringkas, arus
│   │   ├── data-core.ts      # parser CSV + bangun DataBundle (dipakai klien & server)
│   │   ├── data.ts           # pemuat CSV/GeoJSON di klien
│   │   ├── state.svelte.ts   # filter, parameter simulasi, cache 4 lingkup, sinkronisasi URL
│   │   ├── ui.ts             # warna, label, konstanta, unduh CSV
│   │   ├── server/           # model.ts (OpenCode Go), tools.ts, assistant.ts (prompt+tools), validasi.ts, data.server.ts
│   │   ├── components/       # Panel, Kpi, EChart, DataTable, PlainTable, Modal, FilterSelect, TanyaData, ChatMarkdown
│   │   └── menus/            # Ikhtisar, Peta, Pengaman, Analisis, NonAsn
│   └── routes/               # +layout, +page (shell, navigasi, filter, panduan), api/chat/+server.ts
├── static/
│   ├── data/csv/             # 16 CSV agregat Non-PII (termasuk beban_kb.csv)
│   ├── data/geojson/         # batas kecamatan dan provinsi
│   ├── data/sumber/          # dokumen sumber batas wilayah dan CPNS 2026
│   ├── fonts/                # Rubik + lisensi OFL
│   └── logo/lopi.svg
├── tools/ekspor_data_svelte.R # penyalin data + ekspor beban_kb + pembuat fixture uji
├── tests/engine.test.ts      # uji paritas terhadap R (27 tes)
├── tests/tools.test.ts       # uji tools Tanya Data + validasi payload (15 tes)
├── tests/fixtures/           # fixture acuan dari R (commit 0990b30)
├── .env.example              # daftar variabel lingkungan (tanpa rahasia)
├── vercel.json               # install/build command untuk Vercel
└── .github/workflows/deploy.yml # CI: bun install/test/check/build
```

## Sumber data dan paritas perhitungan

- Acuan implementasi: `dashboard-shiny` commit **0990b30** ("Tambahkan spinner saat grafik dan peta dimuat", 31 Desember 2026).
- Mesin simulasi adalah porting langsung `R/data.R`: urutan alokasi **prioritas kapasitas PUS → jarak terdekat (`lon`/`lat`) → rasio kebutuhan/stok → PUS terbesar → urutan data sumber**, dengan batas kebutuhan minimum tidak melebihi jumlah desa/kelurahan.
- `bun test` memeriksa 19 kasus acuan (empat lingkup penempatan, lima tahun, tujuh skenario ambang), 1.007 kecamatan, 1026 baris wilayah, 19 kecamatan verifikasi, tabel `keputusan`, `arus_kab`, `bupTahunan`, dan `judul()` terhadap `tools::toTitleCase` R (27 tes), ditambah 15 tes tools Tanya Data dan validasi payload. Seluruh **42 tes lulus**.
- Angka acuan utama:
  - Pengaturan awal 1.250 PUS / 3 desa, lingkup antarprovinsi, hingga 2031: kebutuhan 4.136 ASN; kekurangan awal 1.014; diusulkan ke kecamatan lain 299; ditanggung ASN di kecamatan asal 437; diterima dari kecamatan lain 299; sisa kekurangan 715 di 301 kecamatan.
  - Skenario pembanding 1.000 PUS / 5 desa: kebutuhan 3.490; 736 beban tambahan karena pensiun; 348 diusulkan ke kecamatan lain (75/120/153 jalur); sisa 245 di 134 kecamatan.
  - Sulawesi Barat pada pengaturan awal: 38 beban tambahan diusulkan ke kecamatan lain, 11 beban tambahan diterima dari kecamatan lain, 11 dari 11 kekurangan teratasi (100%).
  - Istilah resmi UI: **beban tambahan karena pensiun** (pensiun menambah beban, bukan membuka lowongan), **ditanggung ASN di kecamatan asal**, **diusulkan ke kecamatan lain**, **diterima dari kecamatan lain**, dan lingkup **tanpa pemerataan**.
  - Gorontalo → Kabupaten Gorontalo → Tabongo: 26 → 7 → 2 beban tambahan karena pensiun hingga 2031.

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

## Deploy Vercel

Proyek ini memakai `@sveltejs/adapter-vercel` (bukan lagi adapter statis) karena fitur **Tanya Data** memerlukan endpoint server `/api/chat` untuk streaming dan tool calling. `vercel.json` hanya mengatur `installCommand: "bun install"` dan `buildCommand: "bun run build"`; Vercel otomatis mendeteksi SvelteKit dan membaca Build Output API (`.vercel/output`). Jangan set `framework: null` atau `outputDirectory: "build"` di dashboard Vercel.

1. Di **Project Settings → Environment Variables**, tambahkan:
   - `OPENCODE_API_KEY` (wajib; `oc_sk_...` dari workspace OpenCode Go yang berlangganan) — pilih Production/Preview sesuai kebutuhan.
   - `CHAT_MODEL` (opsional; default `deepseek-v4.1-flash`; alternatif `deepseek-v4-pro`).
   - `OPENCODE_GO_BASE_URL` (opsional; default `https://opencode.ai/inference/go/openai/v1`).
2. Redeploy. Fungsi serverless `/api/chat` berjalan di runtime Node.js 22 dengan `maxDuration` 60 detik.
3. Variabel hanya dibaca di server lewat `src/env.ts` + `$app/env/private` (padanan aman `$env/dynamic/private` di SvelteKit 3; nilai dinamis saat runtime, tidak pernah dikirim ke browser). Jangan memakai prefix `VITE_` atau `public: true` untuk API key.

Tanpa `OPENCODE_API_KEY`, situs tetap berjalan normal; panel Tanya Data menampilkan pesan bahwa asisten belum dikonfigurasi.

Catatan build lokal di Windows: `adapter-vercel` membuat symlink untuk fungsi Vercel sehingga `bun run build` memerlukan Developer Mode/izin symlink. Di Vercel dan CI Linux build berjalan normal.

## Tanya Data (asisten AI)

Tombol mengapung **Tanya Data** di kanan bawah membuka panel chat streaming. Asisten memakai OpenCode Go + DeepSeek dan menjawab berdasarkan data agregat Non-PII serta mesin simulasi yang sama dengan dasbor melalui 7 tool server:

- `cari_wilayah`, `hitung_simulasi`, `rincian_kecamatan`, `peringkat_wilayah` — simulasi pemerataan beban (default 1.250 PUS/3 desa, antarprovinsi, hingga 2031).
- `statistik_petugas`, `statistik_layanan`, `statistik_nonasn` — statistik menu Desa dan Petugas, Layanan dan Data, serta Non-ASN.

Konteks filter yang sedang aktif (menu, wilayah, PUS, desa, tahun, lingkup) ikut dikirim agar pertanyaan seperti “di wilayah ini” dipahami. System prompt mewajibkan pemanggilan tool untuk setiap angka, pelabelan sumber/konteks, istilah resmi LOPI PKB (beban tambahan karena pensiun, ditanggung ASN di kecamatan asal, diusulkan ke kecamatan lain, diterima dari kecamatan lain, tanpa pemerataan) dan paradigma bahwa pensiun menambah beban, bukan membuka lowongan, dan penolakan permintaan di luar data. Data server dibundel ke fungsi `/api/chat` dari `static/data/csv/` (tanpa akses data mentah/PII). Payload chat divalidasi (maks. 24 pesan, 16.000 karakter, hanya bagian teks) dan stream dibatasi 12 langkah tool, 6.000 token keluaran, serta dapat dihentikan pengguna. Bila jawaban tidak terbentuk (mis. proses terlalu panjang), panel menampilkan tombol **Coba lagi**.

Panel Tanya Data juga menyediakan:
- **Simpan PDF** — tombol ikon PDF di header membuka dialog cetak peramban; pilih **Save as PDF / Simpan sebagai PDF** untuk menyimpan percakapan (logo LOPI PKB di header, judul, konteks filter, tanggal, pertanyaan, jawaban, tabel, dan catatan kaki) dengan tata letak A4.
- **Kontrol ukuran baca** — tombol `A−`/`A+` (tiga tingkat: normal, besar, sangat besar) dan tombol **perbesar panel** untuk membaca lebih lega; pilihan disimpan di `localStorage`.
- **Indikator berpikir** — status “Sedang berpikir…”, status tool yang berjalan, dan penghitung detik selama menunggu jawaban.

Untuk pengembangan lokal, salin `.env.example` menjadi `.env` lalu isi `OPENCODE_API_KEY` (file `.env` sudah di-ignore). Uji otomatis tools/validasi: `bun test` (42 tes).
