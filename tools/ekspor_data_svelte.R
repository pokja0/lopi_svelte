# Ekspor data agregat Non-PII dari dashboard-shiny ke proyek Svelte.
# Jalankan dari akar lopi_svelte:
#   Rscript --vanilla tools/ekspor_data_svelte.R [path-ke-dashboard-shiny]
# Skrip ini:
#   1. menyalin CSV, GeoJSON, dan dokumen sumber dari dashboard-shiny/data;
#   2. mengekspor konteks$beban_kb yang belum tersedia sebagai CSV.
# Fixture referensi mesin dibuat terpisah oleh tools/buat_fixture_referensi.ts
# (dijalankan otomatis oleh `bun run data:export`) agar mengikuti engine Svelte
# dan tidak bergantung pada model lama di dashboard-shiny.
# Data mentah SIGA/K/0 tidak pernah dibaca; hanya RDS/CSV agregat Non-PII.

suppressPackageStartupMessages({
  library(data.table)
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
cat("Data tersalin. Lanjutkan dengan: bun tools/buat_fixture_referensi.ts\n")
