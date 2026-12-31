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

	onMount(() => {
		const bersihTooltip = pasangTooltipGlobal();
		return () => {
			bersihTooltip?.();
			if (timerSalin) clearTimeout(timerSalin);
		};
	});

	onMount(async () => {
		app.bacaUrl();
		const mulaiMuat = performance.now();
		const tungguMinimal = async () => {
			const sisa = 2000 - (performance.now() - mulaiMuat);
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
		<h1>Gagal memuat data dasbor</h1>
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
							<div class="ambang-panel" role="dialog" aria-label="Kebutuhan minimum per ASN">
								<h3>Kebutuhan minimum per ASN</h3>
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
								<p>Batas kebutuhan minimum per kecamatan.</p>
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
					options={LINGKUP_NAMA.map((nm, i) => ({ value: i, label: nm }))}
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

</main>

	{#if app.data}
		<TanyaData />
	{/if}

	{#if panduan}
		<Modal judul="Cara membaca simulasi" onclose={() => (panduan = false)}>
			<h4>Pindahkan ASN aktif, hitung pensiun lebih dahulu</h4>
			<p>Setiap kecamatan memiliki kebutuhan minimum ASN. Pensiun sampai tahun terpilih mengurangi ASN yang tersedia. Jika setelah pensiun masih ada ASN lebih banyak daripada kebutuhan minimum, ASN aktif yang berlebih dapat dipindahkan ke kecamatan yang kekurangan. Yang dipindahkan adalah ASN aktif, bukan pegawai yang pensiun. Kecamatan asal tidak boleh turun di bawah kebutuhan minimum setelah dikurangi pensiun dan ASN yang dipindahkan.</p>
			<h4>1. Baca indikator Ringkasan Formasi</h4>
			<ul>
				<li><strong>Kekurangan awal</strong> adalah kekurangan ASN pada data K/0 2026 sebelum pensiun dan pemindahan.</li>
				<li><strong>Kekurangan setelah pensiun</strong> adalah kebutuhan minimum dikurangi ASN tersisa setelah pensiun sampai tahun terpilih. Angkanya bisa lebih besar daripada kekurangan awal karena pensiun mengurangi ASN.</li>
				<li><strong>Dipindahkan ke kecamatan lain</strong> dihitung di kecamatan asal; <strong>Diterima dari kecamatan lain</strong> dihitung di kecamatan tujuan. <strong>Sisa kekurangan</strong> adalah kekurangan setelah pensiun dikurangi ASN yang diterima.</li>
				<li><strong>Kekurangan yang teratasi</strong> adalah persentase kekurangan setelah pensiun yang dapat dipenuhi dari ASN yang diterima dari kecamatan lain.</li>
			</ul>
			<h4>2. Periksa satu kecamatan dan satu tahun</h4>
			<p>Buka Peta dan Rincian lalu pilih kecamatan. Panel Kemampuan ASN kecamatan menunjukkan ASN tersisa setelah pensiun, status masih mampu atau perlu bantuan, dan dari kecamatan mana bantuan dapat diterima. Tabel kemampuan per tahun memuat pensiun tahun itu, pensiun kumulatif, ASN tersisa, dan status. Kolom Uji skenario dapat diubah, misalnya menjadi 2 pensiun pada tahun terpilih, untuk melihat akibatnya.</p>
			<p>Contoh: suatu kecamatan memiliki 15 ASN, kebutuhan minimum 5, dan 2 ASN pensiun pada 2027. ASN tersisa 13, masih mampu, dengan kelebihan 8 ASN. Jika ASN tersisa kurang dari kebutuhan minimum, simulasi mencari ASN dari kecamatan yang berlebih pada lingkup pemindahan yang dipilih.</p>
			<h4>3. Bandingkan lingkup pemindahan</h4>
			<p><strong>Tanpa pemindahan</strong> berarti tidak ada ASN yang dipindahkan; sisa kekurangan sama dengan kekurangan setelah pensiun. Lingkup lain menguji pemindahan ASN aktif dari kecamatan berlebih ke kecamatan kekurangan secara bertahap: dalam kabupaten/kota, lalu dalam provinsi, lalu antarprovinsi. Semua kemungkinan pada tahap yang lebih dekat diselesaikan lebih dahulu. Tujuan dipilih berdasarkan prioritas kapasitas PUS, jarak terdekat, rasio kebutuhan terhadap stok, jumlah PUS, lalu urutan data.</p>
			<h4>4. Kebutuhan minimum dan cakupan data</h4>
			<p>Gunakan tombol Atur Simulasi untuk menetapkan batas pasangan usia subur (PUS) dan desa/kelurahan per ASN. Kebutuhan minimum adalah nilai terbesar dari jumlah PUS dibagi batas PUS, jumlah desa/kelurahan dibagi batas desa, dan satu ASN, dibulatkan ke atas, lalu dibatasi jumlah desa/kelurahan. Kecamatan diprioritaskan jika kebutuhan menurut PUS melebihi jumlah desa/kelurahan.</p>
			<p>Pada data petugas SIGA (K/0), label PNS mencakup PPPK. Simulasi mengasumsikan kontrak PPPK diperpanjang sampai BUP. BUP Ahli Madya 60 tahun, Ahli Utama 65 tahun, dan jenjang lain 58 tahun. Tahun 2027 mencakup 146 catatan BUP hingga 2026 yang perlu verifikasi melalui SIASN, termasuk status dan jenjang. Sebanyak 19 kecamatan perlu verifikasi dikeluarkan dari simulasi. Data Non-ASN tidak mengurangi kebutuhan formasi ASN. Tanda — berarti data atau hasil tidak tersedia.</p>
			<h4>5. Sumber data dan cakupan</h4>
			<ul>
				<li><strong>Petugas, pensiun, dan layanan:</strong> SIGA K/0 23 Desember 2026; layanan KB Januari–November 2026. <strong>Desa dan PUS:</strong> TAPIS Juni 2026 dan PUS November 2026.</li>
				<li><strong>Konteks formasi:</strong> Peta Jabatan 203/KEP/B2/2026 dan CPNS 2026 SSCASN 28 Desember 2026; keduanya belum direkonsiliasi ke stok simulasi.</li>
				<li><strong>Batas wilayah:</strong> cahyadsn/wilayah_boundaries dan ardian28/GeoJson-Indonesia-38-Provinsi (MIT). Dua kecamatan baru di Sulawesi Tengah (Toili Jaya, Sombori Kepulauan) belum ada dalam K/0 sehingga tidak digambarkan.</li>
			</ul>
		</Modal>
	{/if}
{/if}
