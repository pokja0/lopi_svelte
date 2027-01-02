<script>
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import { asset } from '$app/paths';
	import { app, MENU, BEBAN_AWAL } from '../lib/state.svelte';
	import { muatData } from '../lib/data';
	import { judul, LINGKUP_NAMA, angka } from '../lib/engine';
	import Modal from '../lib/components/Modal.svelte';
	import FilterSelect from '../lib/components/FilterSelect.svelte';
	import TanyaData from '../lib/components/TanyaData.svelte';
	import Ikhtisar from '../lib/menus/Ikhtisar.svelte';
	import Peta from '../lib/menus/Peta.svelte';
	import Pengaman from '../lib/menus/Pengaman.svelte';
	import Analisis from '../lib/menus/Analisis.svelte';
	import NonAsn from '../lib/menus/NonAsn.svelte';

	import { pasangTooltipGlobal } from '../lib/tooltip';

	let menuTerbuka = $state(false);
	let popover = $state(false);
	let panduan = $state(false);
	let salinStatus = $state('');
	let timerSalin = null;
	let tanggalCetak = $state('');

	onMount(() => {
		const perbaruiTanggal = () => {
			tanggalCetak = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
		};
		perbaruiTanggal();
		window.addEventListener('beforeprint', perbaruiTanggal);
		const bersihTooltip = pasangTooltipGlobal();
		return () => {
			window.removeEventListener('beforeprint', perbaruiTanggal);
			bersihTooltip?.();
			if (timerSalin) clearTimeout(timerSalin);
		};
	});

	onMount(async () => {
		app.bacaUrl();
		const mulaiMuat = performance.now();
		const tungguMinimal = async () => {
			const sisa = 1200 - (performance.now() - mulaiMuat);
			if (sisa > 0) await new Promise((r) => setTimeout(r, sisa));
		};
		try {
			const data = await muatData();
			await tungguMinimal();
			app.inisialisasi(data);
			const w = app.w;
			app.prov = w.prov ?? '*';
			app.kab = w.kab ?? '*';
			app.kode = w.kode ?? '*';
		} catch (e) {
			await tungguMinimal();
			app.error = e?.message || String(e);
			app.loading = false;
		}
	});

	$effect(() => {
		if (app.data) app.tulisUrl();
	});

	$effect(() => {
		const m = app.menu;
		if (m) {
			menuTerbuka = false;
			window.scrollTo({ top: 0, behavior: 'auto' });
		}
	});

	$effect(() => {
		function onDocClick(e) {
			if (popover && !e.target.closest?.('.popover-wrap')) popover = false;
		}
		function onKey(e) {
			if (e.key === 'Escape') popover = false;
		}
		document.addEventListener('click', onDocClick);
		window.addEventListener('keydown', onKey);
		return () => {
			document.removeEventListener('click', onDocClick);
			window.removeEventListener('keydown', onKey);
		};
	});

	const cakupan = $derived.by(() => {
		if (!app.data) return null;
		const w = app.w;
		const pendukung = app.pendukung;
		const tempat = w.kode !== '*' ? judul(app.lok[0]?.kec ?? '') : w.kab !== '*' ? judul(w.kab) : w.prov !== '*' ? judul(w.prov) : '6 provinsi';
		return {
			tempat,
			pendukung,
			nKec: pendukung ? app.lok.length : app.hasil.length,
			periodeTxt: app.menu === 'nonasn' ? 'K/0 23 Desember 2026' : 'Periode tercantum di tiap bagian'
		};
	});

	const opsiProv = $derived.by(() => {
		const raw = [...new Set((app.data?.wilayah ?? []).map((r) => r.prov))].sort();
		return [{ value: '*', label: 'Seluruh Sulawesi' }, ...raw.map((v) => ({ value: v, label: judul(v) }))];
	});
	const opsiKab = $derived.by(() => {
		const rows = (app.data?.wilayah ?? []).filter((r) => app.prov === '*' || r.prov === app.prov);
		const map = new Map();
		for (const r of rows) if (!map.has(r.kab)) map.set(r.kab, judul(r.kab));
		return [
			{ value: '*', label: 'Semua kabupaten/kota' },
			...[...map.entries()].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, 'id'))
		];
	});
	const opsiKec = $derived.by(() => {
		const rows = (app.data?.wilayahUrut ?? []).filter(
			(r) => (app.prov === '*' || r.prov === app.prov) && (app.kab === '*' || r.kab === app.kab)
		);
		return [
			{ value: '*', label: 'Semua kecamatan' },
			...rows.map((r) => ({ value: r.kode, label: app.kab === '*' ? `${r.kec} · ${r.nama_kab}` : r.kec }))
		];
	});

	function reset() {
		app.aturReset();
		popover = false;
	}

	async function salinTautan() {
		app.tulisUrlSegera();
		const url = window.location.href;
		let berhasil = false;
		try {
			if (navigator.clipboard?.writeText) {
				await navigator.clipboard.writeText(url);
				berhasil = true;
			}
		} catch {
			berhasil = false;
		}
		if (!berhasil) {
			try {
				const ta = document.createElement('textarea');
				ta.value = url;
				ta.setAttribute('readonly', '');
				ta.style.position = 'fixed';
				ta.style.opacity = '0';
				document.body.appendChild(ta);
				ta.select();
				berhasil = document.execCommand('copy');
				ta.remove();
			} catch {
				berhasil = false;
			}
		}
		salinStatus = berhasil ? 'ok' : 'gagal';
		if (timerSalin) clearTimeout(timerSalin);
		timerSalin = setTimeout(() => {
			salinStatus = '';
		}, 2200);
	}

	function ubahPus(delta) {
		app.pus = Math.min(2000, Math.max(700, app.pus + delta));
	}

	function ubahDesa(delta) {
		app.desa = Math.min(10, Math.max(1, app.desa + delta));
	}
</script>

{#if app.loading}
	<div class="muat-layar" transition:fade={{ duration: 340 }}>
		<div class="muat-laut">
			<svg class="muat-ombak ombak-belakang" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true">
				<path d="M0 24 Q 25 10 50 24 T 100 24 T 150 24 T 200 24 V 40 H 0 Z" />
			</svg>
			<img class="logo-lopi berlayar" src={asset('logo/lopi.svg')} alt="" width="176" height="176" />
			<svg class="muat-ombak ombak-depan" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true">
				<path d="M0 27 Q 25 15 50 27 T 100 27 T 150 27 T 200 27 V 40 H 0 Z" />
			</svg>
		</div>
		<div class="muat-indikator"><span class="spinner"></span> Berlayar Menuju Optimalisasi</div>
	</div>
{:else if app.error}
	<div class="muat-layar" transition:fade={{ duration: 250 }}>
		<img class="logo-lopi besar" src={asset('logo/lopi.svg')} alt="LOPI PKB" width="84" height="84" />
		<h1>Data dasbor tidak dapat dimuat</h1>
		<p>{app.error}</p>
		<button type="button" class="btn atur utama" onclick={() => location.reload()}>
			<i class="bi bi-arrow-clockwise"></i> Muat ulang
		</button>
	</div>
{:else}
	<nav class="navbar">
		<div class="nav-inner">
			<button type="button" class="brand" onclick={() => (app.menu = 'utama')} aria-label="LOPI PKB — Ringkasan Formasi">
				<img class="logo-lopi" src={asset('logo/lopi.svg')} alt="" width="44" height="44" />
				<span class="merek">
					<span class="merek-nama">LOPI <span>PKB</span></span>
					<span class="merek-panjang">Langkah Optimalisasi Penataan<br />Insan ASN PKB/PLKB</span>
				</span>
			</button>
			<button type="button" class="nav-toggle" onclick={() => (menuTerbuka = !menuTerbuka)} aria-label="Buka menu" aria-expanded={menuTerbuka}>
				<i class="bi bi-list"></i>
			</button>
			<div id="menu" class="nav-menu {menuTerbuka ? 'terbuka' : ''}">
				{#each MENU as m}
					<button type="button" class="nav-link {app.menu === m.key ? 'active' : ''}" onclick={() => (app.menu = m.key)}>
						<i class="bi {m.icon}"></i>{m.label}
					</button>
				{/each}
				<span class="nav-spacer"></span>
				<button type="button" class="btn bantuan" onclick={() => (panduan = true)}>
					<i class="bi bi-book"></i> Panduan
				</button>
			</div>
		</div>
	</nav>

	<main class="container-fluid">
		<div class="cetak-kepala-laporan">
			<div class="cetak-merek">
				<img src={asset('logo/lopi.svg')} alt="" width="28" height="28" />
				<div>
					<strong>LOPI PKB</strong>
					<span>Langkah Optimalisasi Penataan Insan ASN PKB/PLKB</span>
				</div>
			</div>
			<div class="cetak-info">
				<strong>{app.menuAktif.label}</strong>
				<span>Dicetak {tanggalCetak}</span>
			</div>
		</div>
		<div class="kepala">
			<div class="heading">
				<h1>{app.menuAktif.label}</h1>
				{#if cakupan}
					<div id="cakupan">
						<span><i class="bi bi-geo-alt"></i>{cakupan.tempat}</span>
						<span><i class="bi bi-map"></i>{cakupan.pendukung ? `${angka(cakupan.nKec)} kecamatan terpilih` : `${angka(cakupan.nKec)} kecamatan dalam simulasi`}</span>
						{#if cakupan.pendukung}
							<span><i class="bi bi-calendar4-week"></i>{cakupan.periodeTxt}</span>
						{:else}
							<span><i class="bi bi-people"></i>{angka(app.pus)} PUS dan {app.desa} desa/kelurahan per ASN</span>
							<span><i class="bi bi-signpost-split"></i>{LINGKUP_NAMA[app.lingkup]} · hingga {app.periode}</span>
						{/if}
					</div>
				{/if}
			</div>
			<div class="aksi">
				{#if !app.pendukung}
					<div class="popover-wrap">
						<button type="button" class="btn atur utama" onclick={() => (popover = !popover)} aria-expanded={popover}>
							<i class="bi bi-sliders"></i> Atur Simulasi
						</button>
						{#if popover}
							<div class="ambang-panel" role="dialog" aria-label="Parameter kebutuhan minimum ASN">
								<h3>Parameter Kebutuhan Minimum ASN</h3>
								<div class="slider-blok">
									<span>PUS per ASN <strong>{angka(app.pus)}</strong></span>
									<div class="slider-kendali">
										<button type="button" class="slider-btn" onclick={() => ubahPus(-50)} disabled={app.pus <= 700} aria-label="Kurangi PUS per ASN">
											<i class="bi bi-dash-lg"></i>
										</button>
										<input type="range" min="700" max="2000" step="50" bind:value={app.pus} aria-label="PUS per ASN" />
										<button type="button" class="slider-btn" onclick={() => ubahPus(50)} disabled={app.pus >= 2000} aria-label="Tambah PUS per ASN">
											<i class="bi bi-plus-lg"></i>
										</button>
									</div>
								</div>
								<div class="slider-blok">
									<span>Desa/kelurahan per ASN <strong>{app.desa}</strong></span>
									<div class="slider-kendali">
										<button type="button" class="slider-btn" onclick={() => ubahDesa(-1)} disabled={app.desa <= 1} aria-label="Kurangi desa/kelurahan per ASN">
											<i class="bi bi-dash-lg"></i>
										</button>
										<input type="range" min="1" max="10" step="1" bind:value={app.desa} aria-label="Desa/kelurahan per ASN" />
										<button type="button" class="slider-btn" onclick={() => ubahDesa(1)} disabled={app.desa >= 10} aria-label="Tambah desa/kelurahan per ASN">
											<i class="bi bi-plus-lg"></i>
										</button>
									</div>
								</div>
								<p>Ambang ini menjadi dasar perhitungan kebutuhan minimum ASN setiap kecamatan.</p>
							</div>
						{/if}
					</div>
				{/if}
				<button
					type="button"
					class="btn atur kompak {salinStatus === 'ok' ? 'salin-ok' : ''}"
					onclick={salinTautan}
					title={salinStatus === 'ok' ? 'Tautan disalin' : salinStatus === 'gagal' ? 'Gagal menyalin tautan' : 'Salin tautan filter dan parameter saat ini'}
					aria-label={salinStatus === 'ok' ? 'Tautan disalin' : salinStatus === 'gagal' ? 'Gagal menyalin tautan' : 'Salin tautan'}
				>
					<i class="bi {salinStatus === 'ok' ? 'bi-check2' : 'bi-link-45deg'}"></i>
					<span class="sr-only" aria-live="polite">{salinStatus === 'ok' ? 'Tautan disalin' : salinStatus === 'gagal' ? 'Gagal menyalin tautan' : ''}</span>
				</button>
				<button type="button" class="btn atur kompak" onclick={() => window.print()} title="Cetak tampilan saat ini" aria-label="Cetak tampilan saat ini">
					<i class="bi bi-printer"></i>
				</button>
				<button type="button" class="btn atur" onclick={reset}>
					<i class="bi bi-arrow-counterclockwise"></i> Atur ulang
				</button>
			</div>
		</div>

		<div class="saringan {app.pendukung ? 'pendukung' : ''}">
			<FilterSelect label="Provinsi" value={app.prov} options={opsiProv} onchange={(v) => app.ubahProv(v)} />
			<FilterSelect label="Kabupaten/kota" value={app.kab} options={opsiKab} onchange={(v) => app.ubahKab(v)} />
			<FilterSelect label="Kecamatan" value={app.kode} options={opsiKec} onchange={(v) => (app.kode = v)} />
			{#if !app.pendukung}
				<FilterSelect
					label="Batas tahun pensiun"
					value={app.periode}
					options={[2027, 2028, 2029, 2030, 2031].map((th) => ({ value: th, label: `Hingga ${th}` }))}
					onchange={(v) => (app.periode = Number(v))}
					searchable={false}
				/>
				<FilterSelect
					label="Lingkup pemindahan"
					value={app.lingkup}
					options={LINGKUP_NAMA.map((nm, i) => ({ value: i, label: nm })).filter((o) => o.value > 0)}
					onchange={(v) => (app.lingkup = Number(v))}
					searchable={false}
				/>
			{/if}
		</div>

		{#if app.data}
			{#if app.menu === 'utama'}
				<Ikhtisar />
			{:else if app.menu === 'peta'}
				<Peta />
			{:else if app.menu === 'aman'}
				<Pengaman />
			{:else if app.menu === 'analisis'}
				<Analisis />
			{:else if app.menu === 'nonasn'}
				<NonAsn />
			{/if}
		{/if}
		<div class="cetak-kaki-laporan">
			<span><strong>LOPI PKB</strong> · {app.menuAktif.label} · Dicetak {tanggalCetak}</span>
			<span>Sumber: SIGA K/0 23 Desember 2026; TAPIS Juni 2026; SSCASN 28 Desember 2026; Peta Jabatan 203/KEP/B2/2026; batas wilayah MIT. Verifikasi angka penting melalui SIASN.</span>
		</div>
</main>

	{#if app.data}
		<TanyaData />
	{/if}

	{#if panduan}
		<Modal judul="Panduan Rekomendasi dan Metode Simulasi" onclose={() => (panduan = false)}>
			<h4>Dasar rekomendasi: pindahkan ASN aktif setelah memperhitungkan pensiun</h4>
			<p>Rekomendasi disusun dengan menetapkan kebutuhan minimum ASN setiap kecamatan, lalu mengurangkan pensiun sampai tahun terpilih. ASN aktif pada kecamatan yang masih berlebih setelah pensiun merupakan kandidat yang dapat dipindahkan ke kecamatan yang kekurangan sesuai lingkup terpilih. Pensiunan tidak termasuk ASN yang dapat dipindahkan. Kecamatan asal tidak diturunkan di bawah kebutuhan minimum setelah dikurangi pensiun dan ASN yang dapat dipindahkan.</p>
			<h4>1. Membaca rekomendasi utama</h4>
			<ul>
				<li><strong>Kekurangan awal</strong> adalah kekurangan ASN pada data K/0 2026 sebelum pensiun dan pemindahan; menjadi dasar kebutuhan intervensi awal.</li>
				<li><strong>Kekurangan setelah pensiun</strong> adalah kebutuhan minimum dikurangi ASN tersisa setelah pensiun sampai tahun terpilih. Angka ini dapat lebih besar daripada kekurangan awal karena pensiun mengurangi ASN tersedia.</li>
				<li><strong>Dapat dipindahkan ke kecamatan lain</strong> dihitung di kecamatan asal; <strong>Dapat diterima dari kecamatan lain</strong> dihitung di kecamatan tujuan. <strong>Sisa kekurangan</strong> adalah kekurangan setelah pensiun dikurangi ASN yang dapat diterima, dan menjadi dasar usulan formasi baru.</li>
				<li><strong>Kekurangan yang teratasi</strong> adalah persentase kekurangan setelah pensiun yang dapat dipenuhi dari ASN yang dapat diterima dari kecamatan lain.</li>
			</ul>
			<h4>2. Meninjau kecamatan prioritas dan proyeksi tahunan</h4>
			<p>Buka menu Peta dan Rincian lalu pilih kecamatan. Panel Kemampuan ASN kecamatan menyajikan ASN tersisa setelah pensiun, status kemampuan memenuhi kebutuhan minimum, serta rekomendasi pemenuhan dari kecamatan lain menurut lingkup. Tabel kemampuan per tahun memuat pensiun tahun itu, pensiun kumulatif, ASN tersisa, kekurangan setelah pensiun, dan status.</p>
			<p>Contoh: suatu kecamatan memiliki 15 ASN, kebutuhan minimum 5, dan 2 ASN pensiun pada 2027. ASN tersisa 13 sehingga kebutuhan minimum masih terpenuhi dengan kelebihan 8 ASN. Jika ASN tersisa kurang dari kebutuhan minimum, simulasi merekomendasikan ASN dari kecamatan berlebih pada lingkup pemindahan yang dipilih.</p>
			<h4>3. Menetapkan lingkup pemindahan</h4>
			<p><strong>Tanpa pemindahan</strong> berarti tidak ada ASN yang dapat dipindahkan; sisa kekurangan sama dengan kekurangan setelah pensiun. Lingkup lain menguji pemindahan ASN aktif dari kecamatan berlebih ke kecamatan kekurangan secara bertahap: dalam kabupaten/kota, lalu dalam provinsi, lalu antarprovinsi. Semua kemungkinan pada tahap yang lebih dekat diselesaikan lebih dahulu. Tujuan dipilih berdasarkan prioritas kapasitas PUS, perkiraan waktu tempuh jalan tercepat, rasio kebutuhan terhadap stok, jumlah PUS, lalu urutan data.</p>
			<p><strong>Waktu tempuh jalan</strong> diperkirakan dari jaringan jalan OpenStreetMap (profil mobil) antara titik terdekat jaringan jalan dari pusat kecamatan. Kecamatan yang tidak terhubung jaringan jalan (misalnya pulau kecil tanpa jalan di OSM) diurutkan setelah kecamatan yang terhubung. Perkiraan ini belum memperhitungkan lalu lintas, musim, dan jadwal feri; verifikasi akses lapangan tetap diperlukan.</p>
			<h4>4. Parameter kebutuhan minimum dan batas data</h4>
			<p>Gunakan tombol Atur Simulasi untuk menetapkan ambang pasangan usia subur (PUS) dan desa/kelurahan per ASN. Kebutuhan minimum dihitung dari dua perkiraan: jumlah PUS dibagi ambang PUS, dan jumlah desa/kelurahan berbobot dibagi ambang desa. Bobot tiap desa/kelurahan = bobot PUS × bobot luas × faktor akses: bobot PUS minimal 50% dari satu desa penuh (acuan PUS per desa), bobot luas = luas desa ÷ 10 km² dibatasi 0,5–2, dan faktor akses = 1 + 0,5 × indeks akses kecamatan (0–1). Indeks akses disusun dari waktu tempuh desa ke pusat kecamatan berbasis OpenStreetMap; makin sulit akses, makin besar bobotnya. Kebutuhan minimum memakai angka terbesar dari kedua perkiraan (minimal 1 ASN), lalu dibatasi paling banyak satu ASN per desa/kelurahan. Kecamatan diprioritaskan jika kebutuhan menurut PUS melebihi jumlah desa/kelurahan.</p>
			<p>Pada data petugas SIGA (K/0), label PNS mencakup PPPK. Simulasi mengasumsikan kontrak PPPK diperpanjang sampai BUP. BUP Ahli Madya 60 tahun, Ahli Utama 65 tahun, dan jenjang lain 58 tahun. Tahun 2027 mencakup 146 catatan BUP hingga 2026 yang perlu verifikasi melalui SIASN, termasuk status dan jenjang. Sebanyak 19 kecamatan perlu verifikasi dikeluarkan dari simulasi. Data Non-ASN tidak mengurangi kebutuhan formasi ASN. Tanda — berarti data atau hasil tidak tersedia.</p>
			<h4>5. Sumber data dan batas interpretasi</h4>
			<ul>
				<li><strong>Petugas, pensiun, dan layanan:</strong> SIGA K/0 23 Desember 2026; layanan KB Januari–November 2026. <strong>Desa dan PUS:</strong> TAPIS Juni 2026 dan PUS November 2026.</li>
				<li><strong>Konteks formasi:</strong> Peta Jabatan 203/KEP/B2/2026 dan CPNS 2026 SSCASN 28 Desember 2026; keduanya belum direkonsiliasi ke stok simulasi.</li>
				<li><strong>Batas wilayah:</strong> cahyadsn/wilayah_boundaries dan ardian28/GeoJson-Indonesia-38-Provinsi (MIT). Dua kecamatan baru di Sulawesi Tengah (Toili Jaya, Sombori Kepulauan) belum ada dalam K/0 sehingga tidak digambarkan.</li>
				<li><strong>Luas desa dan indeks akses:</strong> luas desa/kelurahan dihitung dari batas desa cahyadsn/wilayah_boundaries (MIT); waktu tempuh desa ke pusat kecamatan dihitung dengan OSRM/OpenStreetMap profil mobil (2 Januari 2027). Indeks akses 0 = paling mudah, 1 = paling sulit; desa tanpa batas desa memakai rata-rata kecamatan.</li>
				<li><strong>Waktu tempuh jalan:</strong> OpenStreetMap © kontributor OpenStreetMap (ODbL) melalui OSRM profil mobil, dihitung 2 Januari 2027 di luar dasbor. Perkiraan belum memperhitungkan lalu lintas, musim, atau jadwal feri.</li>
			</ul>
		</Modal>
	{/if}
{/if}
