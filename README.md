# LOPI PKB — Versi Svelte

**Langkah Optimalisasi Penataan Insan ASN PKB/PLKB**

Dasbor simulasi pemindahan ASN aktif setelah memperhitungkan pensiun untuk enam provinsi Sulawesi. Pensiun mengurangi ASN yang tersedia; ASN aktif dari kecamatan yang setelah dikurangi pensiun masih berlebih dipindahkan ke kecamatan yang kekurangan sampai tahun terpilih. Repositori ini adalah versi **Svelte** dari LOPI PKB. Mesin simulasi Svelte kini memakai model pemindahan ASN aktif dan tidak lagi sama dengan `dashboard-shiny` yang masih memakai model lama (pengalihan formasi kosong karena pensiun).

Aplikasi dasbor berjalan di peramban, ditambah asisten AI **Tanya Data** melalui endpoint server `/api/chat` (Vercel Serverless Function) sehingga API key tetap aman di server.

## Menjalankan

Butuh [Bun](https://bun.sh) (diuji dengan Bun 1.4.4).

```bash
bun install
bun run dev        # pratinjau pengembangan di http://localhost:5173
bun run build      # build Vercel (adapter-vercel, .vercel/output)
bun test           # 37 tes: mesin simulasi + tools/validasi Tanya Data + fixture + parser CSV + matriks waktu tempuh + bobot desa
bun run check      # svelte-check (0 error, 0 warning)
bun run fixture    # bangun ulang fixture referensi uji dari engine
bun run waktu:tempuh # hitung ulang matriks waktu tempuh OSM/OSRM (butuh internet)
bun run luas:akses   # hitung ulang luas desa dan indeks akses OSM/OSRM (butuh internet)
```

Untuk mencoba Tanya Data secara lokal, salin `.env.example` menjadi `.env` lalu isi `OPENCODE_API_KEY` dari workspace OpenCode Go Anda. Tanpa kunci, dasbor tetap berjalan dan panel Tanya Data menampilkan pesan konfigurasi.

## Model simulasi

1. Kebutuhan minimum tiap kecamatan dihitung dari ambang PUS dan desa/kelurahan per ASN dengan **desa setara berbobot tiga faktor**: `bobot_desa = bobot_PUS × bobot_luas × faktor_akses`. `bobot_PUS = max(50%, min(1, PUS_desa ÷ (ambang_PUS ÷ ambang_desa)))`; `bobot_luas = clamp(luas_desa ÷ 10 km², 0,5, 2)`; `faktor_akses = 1 + 0,5 × indeks_akses_kecamatan` (0–1). `desa_setara = Σ bobot_desa`; `kebutuhan = min(desa, max(1, ceil(PUS/ambang_PUS), ceil(desa_setara/ambang_desa)))`. Desa kecil dihitung minimal 50%; desa luas dan sulit dijangkau mendapat bobot lebih besar. Data: `pus_desa_kecamatan.csv` (PUS November 2026), `luas_akses_kecamatan.csv` (luas desa dari batas desa cahyadsn dan waktu tempuh desa→pusat kecamatan OSM/OSRM). Lihat `static/data/sumber/LUAS_AKSES.md`.
2. Pensiun kumulatif dihitung dari 2027 sampai tahun terpilih. Tahun 2027 memasukkan tunggakan BUP hingga 2026.
3. ASN tersisa setelah pensiun = `ASN tercatat − pensiun kumulatif`.
4. Kecamatan sumber: ASN aktif yang dapat dipindahkan = `ASN tersisa − kebutuhan minimum` bila positif.
5. Kecamatan tujuan: kekurangan setelah pensiun = `kebutuhan minimum − ASN tersisa` bila positif.
6. Pemindahan dilakukan bertahap: dalam kabupaten/kota, lalu dalam provinsi, lalu antarprovinsi. Semua kemungkinan pada tahap yang lebih dekat diselesaikan lebih dahulu. Tujuan dipilih berdasarkan prioritas kapasitas PUS, perkiraan waktu tempuh jalan tercepat, rasio kebutuhan terhadap stok, jumlah PUS, lalu urutan data. Waktu tempuh berasal dari matriks `static/data/csv/waktu_tempuh.csv` (OSRM/OpenStreetMap profil mobil, dihitung sekali di luar dasbor) antara titik terdekat jaringan jalan dari pusat kecamatan (polylabel/centroid); 18 kecamatan kepulauan kecil yang tidak terhubung jaringan jalan OSM diurutkan setelah kecamatan terhubung dengan waktu cadangan `6.000 menit + 1,5 menit/km jarak garis lurus`. Perkiraan belum memperhitungkan lalu lintas, musim, atau jadwal feri rinci. Lihat `static/data/sumber/WAKTU_TEMPUH.md`.
7. Sisa kekurangan = `kekurangan setelah pensiun − ASN yang dapat diterima dari kecamatan lain`. Kecamatan asal tidak turun di bawah kebutuhan minimum; penerima tidak melebihi kebutuhan minimum. Rekomendasi bersifat indikatif dan tidak mengikat; keputusan mutasi tetap mempertimbangkan kesediaan pegawai, kondisi keluarga, kesesuaian jabatan, jarak dan akses, serta ketentuan kepegawaian.

Yang dapat dipindahkan adalah **ASN aktif**, bukan pegawai yang pensiun. Simulasi tidak mengubah data mentah dan hanya memakai agregat Non-PII di `static/data/`.

## Kelima menu

1. **Ringkasan Formasi** — keputusan utama (sisa kekurangan, kekurangan setelah pensiun, ASN dipindahkan, kekurangan yang teratasi), grafik sisa kekurangan menurut lingkup pemindahan (dapat diklik), tren tahunan 2026–2031, grafik divergen kekurangan–kelebihan (Sebelum/Sesudah), panel **Asal dan tujuan pemindahan ASN** berupa Sankey atau tabel lengkap (tahun, provinsi asal/tujuan, asal, tujuan, ASN, jalur, koordinasi, dan **Unduh CSV**) pada tingkat provinsi/kabupaten/kota/kecamatan, serta **Lembar Keputusan** dengan empat tampilan (rekap kabupaten/kota, rincian provinsi, rincian kecamatan, perlu verifikasi), pencarian, paginasi, dan **Unduh CSV**. Tampilan awal mengikuti tingkat wilayah yang dipilih.
2. **Peta dan Rincian** — peta Leaflet luring (warna kekurangan 0–≥4 dan abu-abu perlu verifikasi; mode Sebelum/Sesudah; klik poligon untuk rincian), panel **Kemampuan ASN kecamatan** (status mampu/perlu bantuan setelah pensiun, kekurangan awal, kekurangan setelah pensiun, dapat dipindahkan/diterima per lingkup, daftar pendonor/tujuan, rincian cara menghitung kebutuhan minimum), serta panel **Kemampuan ASN per tahun** 2027–2031. Panel ini fokus pada kecamatan terpilih/prioritas; tabel rekap wilayah ada di menu Ringkasan Formasi.
3. **Desa dan Petugas** — desa yang memerlukan petugas pengganti (TAPIS), pensiun menurut jenjang jabatan, tabel pelatihan dan perlengkapan petugas, serta data yang perlu verifikasi.
4. **Layanan dan Data** — KPI layanan KB, Peta Jabatan dan CPNS 2026, domisili dan wilayah tugas, formasi CPNS menurut kategori, ringkasan dan model hubungan domisili–capaian KB, serta grafik KB baru menurut beban petugas (zona Optimal/Jenuh/Kritis).
5. **Non-ASN** — KPI Non-ASN, catatan kandidat prioritas PPPK, perbandingan capaian layanan Non-ASN vs ASN, grafik usia, grafik pendidikan dan pelatihan, serta tabel Non-ASN menurut wilayah (provinsi/kabupaten/kota/kecamatan).

Filter wilayah (provinsi → kabupaten/kota → kecamatan) dan filter simulasi (batas tahun pensiun 2027–2031, lingkup pemindahan, PUS per ASN 700–2.000, desa/kelurahan per ASN 1–10) tersedia di bagian atas. Pilihan disimpan di URL (`?menu=...&prov=...&pus=...&desa=...&tahun=...&lingkup=...`) sehingga dapat dibagikan.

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
│   │   ├── engine.ts         # model pemindahan ASN aktif + pensiun, kemampuan kecamatan, ringkas, arus
│   │   ├── data-core.ts      # parser CSV + bangun DataBundle (dipakai klien & server)
│   │   ├── data.ts           # pemuat CSV/GeoJSON di klien
│   │   ├── state.svelte.ts   # filter, parameter simulasi, cache 4 lingkup, sinkronisasi URL
│   │   ├── ui.ts             # warna, label, konstanta, unduh CSV
│   │   ├── tooltip.js        # tooltip kustom untuk tombol info
│   │   ├── server/           # model.ts (OpenCode Go), tools.ts, assistant.ts (prompt+tools), validasi.ts, data.server.ts
│   │   ├── components/       # Panel, Kpi, EChart, DataTable, PlainTable, Modal, FilterSelect, TanyaData, ChatMarkdown
│   │   └── menus/            # Ikhtisar, Peta, Pengaman, Analisis, NonAsn
│   └── routes/               # +layout, +page (shell, navigasi, filter, panduan), api/chat/+server.ts
├── static/
│   ├── data/csv/             # 19 CSV agregat Non-PII (termasuk beban_kb.csv, pus_desa_kecamatan.csv, luas_akses_kecamatan.csv, waktu_tempuh.csv)
│   ├── data/geojson/         # batas kecamatan dan provinsi
│   ├── data/sumber/          # dokumen sumber batas wilayah, CPNS 2026, dan waktu tempuh OSM/OSRM
│   ├── fonts/                # Rubik + lisensi OFL
│   └── logo/lopi.svg
├── tools/ekspor_data_svelte.R # penyalin data + ekspor beban_kb (tanpa fixture model lama)
├── tools/ekspor_pus_desa.ts   # pembentuk pus_desa_kecamatan.csv dari master_desa.csv
├── tools/siapkan_waktu_tempuh.py # pembentuk waktu_tempuh.csv dan titik acuan OSM/OSRM
├── tools/siapkan_luas_akses.py   # pembentuk luas_akses_kecamatan.csv (luas desa + indeks akses)
├── tools/data/titik_acuan.csv # titik acuan routing per kecamatan (polylabel/centroid terdekat jalan)
├── tools/data/desa_luas_akses.csv # audit luas dan akses per desa/kelurahan (Non-PII)
├── tools/buat_fixture_referensi.ts # penulis tests/fixtures dari engine model baru
├── tests/engine.test.ts      # uji model pemindahan ASN aktif + pensiun
├── tests/tools.test.ts       # uji tools Tanya Data + validasi payload
├── tests/fixtures/           # data acuan dasar (info wilayah dan judul)
├── .env.example              # daftar variabel lingkungan (tanpa rahasia)
├── vercel.json               # install/build command untuk Vercel
└── .github/workflows/deploy.yml # CI: bun install/test/check/build
```

## Sumber data dan angka acuan

- Data petugas: SIGA K/0 23 Desember 2026 (agregat Non-PII). PUS per desa: SIGA November 2026 (`master_desa.csv` ide-03; total 10.580 desa 6 provinsi). Layanan KB: SIGA Januari–November 2026. Peta Jabatan 2026: 203/KEP/B2/2026. CPNS 2026: SSCASN 28 Desember 2026. Batas wilayah: `cahyadsn/wilayah_boundaries` dan `ardian28/GeoJson-Indonesia-38-Provinsi` (MIT). Waktu tempuh jalan: OpenStreetMap © kontributor OpenStreetMap (ODbL) melalui OSRM profil mobil, dihitung 2 Januari 2027 (`tools/siapkan_waktu_tempuh.py`); bukan panggilan API saat runtime. Luas desa: batas desa `cahyadsn/wilayah_boundaries` (MIT) dihitung geodesik; indeks akses: median waktu tempuh desa ke pusat kecamatan (OSRM/OpenStreetMap, `tools/siapkan_luas_akses.py`, 2 Januari 2027).
- **Hanya agregat wilayah Non-PII** yang ada di repositori ini. Data mentah SIGA/K/0 yang memuat data pribadi tidak disertakan dan tidak boleh ditambahkan.
- `bun test` memeriksa 1.007 kecamatan dalam basis (1.026 baris wilayah, 19 kecamatan perlu verifikasi), invarian model (ASN tidak di bawah kebutuhan di sumber, penerima tidak melebihi kebutuhan, total akhir = ASN − pensiun, total dipindahkan = total diterima), angka acuan, penilaian kemampuan kecamatan, skenario, arus tahap, `bupTahunan`, `judul()`, 8 kasus fixture referensi model pemindahan ASN aktif, parser CSV, matriks waktu tempuh, bobot PUS × luas × akses, serta tools Tanya Data dan validasi payload. Seluruh **37 tes lulus**.
- Angka acuan utama (desa setara berbobot, bobot minimum 25%):
  - Pengaturan awal 1.250 PUS / 3 desa, lingkup antarprovinsi, hingga 2031: ASN 3.747; kebutuhan 3.898; kekurangan awal 850; pensiun 736; ASN tersisa 3.011; kekurangan setelah pensiun 1.293; dapat dipindahkan 406; dapat diterima 406; sisa kekurangan 887 di 372 kecamatan; kelebihan setelah pensiun 406; kelebihan setelah pemindahan 0.
  - Sisa kekurangan menurut lingkup pada pengaturan awal: tanpa pemindahan 1.293; dalam kabupaten/kota 1.083; dalam provinsi 935; antarprovinsi 887. Jumlah dapat dipindahkan: 0; 210; 358; 406.
  - Skenario pembanding 1.000 PUS / 5 desa, antarprovinsi, 2031: kebutuhan 3.670; kekurangan awal 668; kekurangan setelah pensiun 1.088; pensiun 736; dapat dipindahkan 429; sisa 659 di 293 kecamatan. Sisa menurut lingkup: 1.088; 899; 801; 659.
  - Sulawesi Barat default 2031: ASN 406; kebutuhan 307; pensiun 51; ASN tersisa 355; kekurangan setelah pensiun 37; dapat dipindahkan 85; dapat diterima 37; sisa 0. Sulawesi Barat menjadi provinsi pengirim neto.
  - Tabongo (Gorontalo): 3 ASN; pensiun 2 s.d. 2031 (1 pada 2027 termasuk tunggakan 2026, 1 pada 2030).
  - Biringkanaya 2027: 2 pensiun; ASN 10 → tersisa 8; kebutuhan minimum 11 → perlu bantuan 3 ASN; lingkup dalam kabupaten/kota belum ada pendonor, lingkup dalam provinsi/antarprovinsi menerima 3 ASN dari Uluere.
  - Pamboang 2027: 2 pensiun; ASN 15 → tersisa 13; kebutuhan minimum 3 → masih mampu, kelebihan 10 ASN.
  - Kepulauan Talaud (18 kecamatan basis; 144 desa; 10.153 PUS; 20 ASN): kebutuhan minimum 31 ASN dengan bobot PUS × luas × akses (21 dengan bobot PUS saja sebelum faktor luas dan akses; 53 dengan rumus tanpa bobot desa).
  - Pana (Mamasa; 13 desa; 1.079 PUS; 170,5 km² dari poligon kecamatan/179,6 km² dari batas desa): kebutuhan minimum 4 ASN dengan bobot PUS × luas × akses (2 ASN dengan bobot PUS saja).
- Istilah resmi UI: **kekurangan awal**, **pensiun s.d. tahun**, **ASN tersisa setelah pensiun**, **kekurangan setelah pensiun**, **kelebihan setelah pensiun**, **dapat dipindahkan ke kecamatan lain**, **dapat diterima dari kecamatan lain**, **sisa kekurangan**, **kekurangan yang teratasi**, dan lingkup **tanpa pemindahan**, **dalam kabupaten/kota**, **dalam provinsi**, **antarprovinsi**. Gunakan bahasa rekomendasi yang indikatif dan tidak mengikat; keputusan mutasi mempertimbangkan kesediaan pegawai, kondisi keluarga, kesesuaian jabatan, dan ketentuan kepegawaian.
- **Cetak/PDF dasbor:** tombol **Cetak** memakai tata letak A4 dengan kepala laporan, kartu ringkas, grafik yang diskalakan, tabel lengkap (bukan hanya halaman aktif), fallback tabel untuk Sankey, serta catatan sumber dan batas interpretasi. PDF percakapan Tanya Data tetap memakai gaya `.cetak-chat`.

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

Tombol mengapung **Tanya Data** di kanan bawah membuka panel chat streaming. Asisten memakai OpenCode Go + DeepSeek dan menjawab berdasarkan data agregat Non-PII serta mesin simulasi yang sama dengan dasbor melalui 8 tool server:

- `cari_wilayah`, `hitung_simulasi`, `rincian_kecamatan`, `cek_kemampuan_kecamatan`, `peringkat_wilayah` — simulasi pemindahan ASN aktif setelah pensiun (default 1.250 PUS/3 desa, antarprovinsi, hingga 2031). `cek_kemampuan_kecamatan` menjawab pertanyaan per kecamatan/tahun dan skenario, misalnya “jika Pamboang ada 2 pensiun pada 2027, masih mampu?” atau “jika 14 pensiun pada 2027, dari kecamatan mana bantuannya?”.
- `statistik_petugas`, `statistik_layanan`, `statistik_nonasn` — statistik menu Desa dan Petugas, Layanan dan Data, serta Non-ASN.

Konteks filter yang sedang aktif (menu, wilayah, PUS, desa, tahun, lingkup) ikut dikirim agar pertanyaan seperti “di wilayah ini” dipahami. System prompt mewajibkan pemanggilan tool untuk setiap angka, pelabelan sumber/konteks, istilah resmi model pemindahan ASN aktif, dan penolakan permintaan di luar data. Data server dibundel ke fungsi `/api/chat` dari `static/data/csv/` (tanpa akses data mentah/PII). Payload chat divalidasi (maks. 24 pesan, 16.000 karakter, hanya bagian teks) dan stream dibatasi 12 langkah tool, 6.000 token keluaran, serta dapat dihentikan pengguna. Bila jawaban tidak terbentuk (mis. proses terlalu panjang), panel menampilkan tombol **Coba lagi**.

Panel Tanya Data juga menyediakan:
- **Simpan PDF** — tombol ikon PDF di header membuka dialog cetak peramban; pilih **Save as PDF / Simpan sebagai PDF** untuk menyimpan percakapan (logo LOPI PKB di header, judul, konteks filter, tanggal, pertanyaan, jawaban, tabel, dan catatan kaki) dengan tata letak A4.
- **Kontrol ukuran baca** — tombol `A−`/`A+` (tiga tingkat: normal, besar, sangat besar) dan tombol **perbesar panel** untuk membaca lebih lega; pilihan disimpan di `localStorage`.
- **Indikator berpikir** — status “Sedang berpikir…”, status tool yang berjalan, dan penghitung detik selama menunggu jawaban.

Untuk pengembangan lokal, salin `.env.example` menjadi `.env` lalu isi `OPENCODE_API_KEY` (file `.env` sudah di-ignore). Uji otomatis: `bun test` (37 tes).
