# Ekspor data agregat Non-PII dari dashboard-shiny ke proyek Svelte.
# Jalankan dari akar lopi_svelte:
#   Rscript --vanilla tools/ekspor_data_svelte.R [path-ke-dashboard-shiny]
# Skrip ini:
#   1. menyalin CSV, GeoJSON, dan dokumen sumber dari dashboard-shiny/data;
#   2. mengekspor konteks$beban_kb yang belum tersedia sebagai CSV;
#   3. menulis fixture uji paritas mesin simulasi (tests/fixtures/referensi-simulasi.json).
# Data mentah SIGA/K/0 tidak pernah dibaca; hanya RDS/CSV agregat Non-PII.

suppressPackageStartupMessages({
  library(data.table)
  library(jsonlite)
})

args <- commandArgs(trailingOnly = TRUE)
shiny_dir <- if (length(args) >= 1) args[[1]] else file.path("..", "dashboard-shiny")
shiny_dir <- normalizePath(shiny_dir, winslash = "/", mustWork = TRUE)
svelte_dir <- normalizePath(".", winslash = "/", mustWork = TRUE)
cat("Sumber :", shiny_dir, "\n")
cat("Tujuan :", svelte_dir, "\n")

# --- 1. Salin data yang sudah tersedia di dashboard-shiny -------------------
dir.create(file.path(svelte_dir, "static", "data", "csv"), recursive = TRUE, showWarnings = FALSE)
dir.create(file.path(svelte_dir, "static", "data", "geojson"), recursive = TRUE, showWarnings = FALSE)
dir.create(file.path(svelte_dir, "static", "data", "sumber"), recursive = TRUE, showWarnings = FALSE)

for (f in list.files(file.path(shiny_dir, "data", "csv"), pattern = "\\.csv$", full.names = TRUE)) {
  file.copy(f, file.path(svelte_dir, "static", "data", "csv", basename(f)), overwrite = TRUE)
}
for (f in list.files(file.path(shiny_dir, "data", "geojson"), pattern = "\\.geojson$", full.names = TRUE)) {
  file.copy(f, file.path(svelte_dir, "static", "data", "geojson", basename(f)), overwrite = TRUE)
}
for (f in list.files(file.path(shiny_dir, "data", "sumber"), full.names = TRUE)) {
  if (!dir.exists(f)) file.copy(f, file.path(svelte_dir, "static", "data", "sumber", basename(f)), overwrite = TRUE)
}

# --- 2. Ekspor beban_kb dari konteks.rds (belum ada di CSV dashboard) -------
konteks <- readRDS(file.path(shiny_dir, "data", "konteks.rds"))
stopifnot(!is.null(konteks$beban_kb))
beban <- as.data.table(konteks$beban_kb)
fwrite(beban, file.path(svelte_dir, "static", "data", "csv", "beban_kb.csv"))
cat("beban_kb.csv:", nrow(beban), "baris\n")

# --- 3. Fixture uji paritas mesin simulasi ----------------------------------
old_wd <- setwd(shiny_dir)
suppressPackageStartupMessages(library(data.table))
source("R/data.R")
setwd(old_wd)

kasus_def <- list(
  list(id = "default-1250-3-s3", pus = 1250L, desa = 3L, lingkup = 3L, tahun = 2031L),
  list(id = "1250-3-s0", pus = 1250L, desa = 3L, lingkup = 0L, tahun = 2031L),
  list(id = "1250-3-s1", pus = 1250L, desa = 3L, lingkup = 1L, tahun = 2031L),
  list(id = "1250-3-s2", pus = 1250L, desa = 3L, lingkup = 2L, tahun = 2031L),
  list(id = "1000-5-s0", pus = 1000L, desa = 5L, lingkup = 0L, tahun = 2031L),
  list(id = "1000-5-s1", pus = 1000L, desa = 5L, lingkup = 1L, tahun = 2031L),
  list(id = "1000-5-s2", pus = 1000L, desa = 5L, lingkup = 2L, tahun = 2031L),
  list(id = "1000-5-s3", pus = 1000L, desa = 5L, lingkup = 3L, tahun = 2031L),
  list(id = "1000-5-s3-2027", pus = 1000L, desa = 5L, lingkup = 3L, tahun = 2027L),
  list(id = "1000-5-s3-2028", pus = 1000L, desa = 5L, lingkup = 3L, tahun = 2028L),
  list(id = "1000-5-s3-2029", pus = 1000L, desa = 5L, lingkup = 3L, tahun = 2029L),
  list(id = "1000-5-s3-2030", pus = 1000L, desa = 5L, lingkup = 3L, tahun = 2030L),
  list(id = "800-5-s3", pus = 800L, desa = 5L, lingkup = 3L, tahun = 2031L),
  list(id = "1200-5-s3", pus = 1200L, desa = 5L, lingkup = 3L, tahun = 2031L),
  list(id = "1500-5-s3", pus = 1500L, desa = 5L, lingkup = 3L, tahun = 2031L),
  list(id = "1000-3-s3", pus = 1000L, desa = 3L, lingkup = 3L, tahun = 2031L),
  list(id = "1000-4-s3", pus = 1000L, desa = 4L, lingkup = 3L, tahun = 2031L),
  list(id = "1000-6-s3", pus = 1000L, desa = 6L, lingkup = 3L, tahun = 2031L),
  list(id = "1000-9-s3", pus = 1000L, desa = 9L, lingkup = 3L, tahun = 2031L)
)

kode_tetap <- c(
  basis[kec == "BIRINGKANAYA", kode][1],
  basis[kec == "MAMUJU", kode][1],
  basis[kec == "TABONGO", kode][1],
  basis[kec == "BOTUMOITA", kode][1],
  basis[1, kode],
  basis[.N, kode]
)
kode_tetap <- unique(na.omit(kode_tetap))

baris_keputusan <- function(x) {
  lapply(seq_len(nrow(x)), function(i) as.list(x[i]))
}

fixture <- list(
  meta = list(
    sumber = "dashboard-shiny/R/data.R",
    commit = tryCatch(system2("git", c("-C", shQuote(shiny_dir), "rev-parse", "--short", "HEAD"), stdout = TRUE, stderr = FALSE), error = function(e) NA_character_),
    catatan = "Fixture agregat Non-PII untuk uji paritas engine Svelte."
  ),
  info = list(
    n_wilayah = nrow(wilayah),
    n_basis = nrow(basis),
    n_verifikasi = sum(wilayah$verifikasi != ""),
    n_kab = uniqueN(basis$kab),
    sum_asn = sum(basis$asn),
    sum_perlu_1250_3 = sum(hitung(basis, 1250, 3, 3, 2031)$d$perlu),
    n_kode_tetap = length(kode_tetap)
  ),
  judul = {
    nilai <- sort(unique(c(wilayah$prov, wilayah$kab, wilayah$kec)))
    setNames(as.list(judul(nilai)), nilai)
  },
  kasus = lapply(kasus_def, function(k) {
    m <- hitung(basis, k$pus, k$desa, k$lingkup, k$tahun)
    d <- m$d
    kode_contoh <- unique(c(
      kode_tetap,
      d[order(-sisa, -awal)][seq_len(min(5L, .N)), kode],
      d[order(-alih)][seq_len(min(3L, .N)), kode],
      d[order(-masuk)][seq_len(min(3L, .N)), kode]
    ))
    contoh <- lapply(kode_contoh, function(kd) {
      r <- d[kode == kd][1]
      list(
        kode = kd, perlu = r$perlu, butuh_pus = r$butuh_pus, prioritas = r$prioritas,
        bup = r$bup, tetap = r$tetap, alih = r$alih, masuk = r$masuk,
        awal = r$awal, sisa = r$sisa, akhir = r$akhir, asn = r$asn
      )
    })
    out <- list(
      id = k$id, pus = k$pus, desa = k$desa, lingkup = k$lingkup, tahun = k$tahun,
      ringkas = list(
        perlu = sum(d$perlu), bup = sum(d$bup), tetap = sum(d$tetap),
        alih = sum(d$alih), masuk = sum(d$masuk),
        awal = sum(d$awal), sisa = sum(d$sisa), akhir = sum(d$akhir),
        n_awal_pos = sum(d$awal > 0), n_sisa_pos = sum(d$sisa > 0),
        n_prioritas = sum(d$prioritas),
        kurang = as.list(setNames(as.numeric(colSums(m$kurang)), colnames(m$kurang))),
        tahap = as.list(tabulate(m$arus$tahap, nbins = 3))
      ),
      prov = baris_keputusan(ringkas(d, "prov")[order(prov)]),
      contoh = contoh
    )
    # Sertakan arus agregat per (asal, tujuan, tahun, tahap) untuk 2 kasus acuan.
    if (k$id %in% c("default-1250-3-s3", "1000-5-s3")) {
      a <- m$arus[, .(formasi = .N), by = .(tahun, asal, tujuan, tahap)][order(tahun, asal, tujuan)]
      a[, asal := d$kode[asal]]
      a[, tujuan := d$kode[tujuan]]
      out$arus <- baris_keputusan(a)
      out$kab <- baris_keputusan(ringkas(d, c("prov", "kab"))[order(prov, kab)])
      out$kurang_penuh <- lapply(seq_len(nrow(d)), function(i) as.numeric(m$kurang[i, ]))
    }
    out
  })
)

fixture$ringkas_kab <- baris_keputusan(ringkas(hitung(basis, 1250, 3, 3, 2031)$d, c("prov", "kab"))[order(prov, kab)])

dir.create(file.path(svelte_dir, "tests", "fixtures"), recursive = TRUE, showWarnings = FALSE)
write_json(fixture, file.path(svelte_dir, "tests", "fixtures", "referensi-simulasi.json"),
           auto_unbox = TRUE, digits = NA, pretty = TRUE, na = "null")
cat("Fixture uji ditulis:", length(fixture$kasus), "kasus\n")
cat("Ekspor selesai.\n")
