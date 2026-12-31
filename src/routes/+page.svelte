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

	onMount(() => {
		const bersihTooltip = pasangTooltipGlobal();
		return () => bersihTooltip?.();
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
							<div class="ambang-panel" role="dialog" aria-label="Beban per ASN">
								<h3>Beban per ASN</h3>
								<label class="slider-blok">
									<span>PUS per ASN <strong>{angka(app.pus)}</strong></span>
									<input type="range" min="700" max="2000" step="50" bind:value={app.pus} />
								</label>
								<label class="slider-blok">
									<span>Desa/kelurahan per ASN <strong>{app.desa}</strong></span>
									<input type="range" min="1" max="10" step="1" bind:value={app.desa} />
								</label>
								<p>Tentukan berapa pasangan usia subur (PUS) dan desa/kelurahan yang dapat ditangani satu ASN. Simulasi memakai kedua batas ini untuk menghitung kebutuhan minimum tiap kecamatan.</p>
							</div>
						{/if}
					</div>
				{/if}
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
					label="Lingkup penempatan"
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

		<footer class="kaki">
			<span>SIGA · K/0 23 Desember 2026 · Layanan Januari–November 2026</span>
			<span class="penyusun">Cakupan: enam provinsi Sulawesi · Disusun oleh Perwakilan BKKBN Provinsi Sulawesi Barat · Datathon BKN 2026</span>
		</footer>
	</main>

	{#if app.data}
		<TanyaData />
	{/if}

	{#if panduan}
		<Modal judul="Cara membaca simulasi" onclose={() => (panduan = false)}>
			<h4>Pensiun menambah beban, bukan membuka lowongan</h4>
			<p>Pensiun tidak membuka lowongan atau formasi baru. Saat ASN mencapai batas usia pensiun (BUP), desa dan PUS yang sebelumnya dilayani tetap ada sehingga beban kerjanya menambah beban ASN yang tersisa. Kebiasaan umum: beban itu langsung ditanggung ASN di kecamatan yang sama. Dasbor ini membantu melihat apakah beban tambahan dapat lebih merata dan menguji kemungkinan lain selain menambah beban ke ASN di kecamatan asal, yaitu mengusulkan penempatan beban tambahan ke kecamatan lain. Jumlah formasi tidak bertambah, pegawai aktif tidak dipindahkan, dan kecamatan tujuan ditentukan oleh kekurangan ASN, bukan oleh ada/tidaknya pensiunan di kecamatan tujuan.</p>
			<h4>1. Baca empat indikator Ringkasan Formasi</h4>
			<ul>
				<li><strong>Kekurangan awal</strong> adalah jumlah formasi yang diperlukan agar setiap kecamatan mencapai kebutuhan minimum sebelum simulasi.</li>
				<li><strong>Formasi kosong karena pensiun</strong> adalah beban tambahan kerja saat ASN mencapai BUP. <strong>Diisi oleh ASN di kecamatan asal</strong> berarti formasi kosong itu tidak diusulkan ke kecamatan lain. <strong>Diusulkan ke kecamatan lain</strong> dihitung di kecamatan asal; di kecamatan tujuan, formasi yang sama dihitung sebagai <strong>Diterima dari kecamatan lain</strong>.</li>
				<li><strong>Sisa kekurangan</strong> adalah kekurangan awal dikurangi formasi yang diterima dari kecamatan lain. Angka ini menjadi dasar usulan penambahan formasi/ASN baru.</li>
				<li><strong>Kekurangan yang teratasi</strong> menunjukkan persentase kekurangan awal yang dapat dipenuhi dari formasi yang diterima dari kecamatan lain. Jika kekurangan awal nol, persentase tidak dihitung.</li>
			</ul>
			<p>Filter wilayah menyaring hasil simulasi enam provinsi. Jumlah formasi yang diusulkan ke kecamatan lain dan yang diterima dari kecamatan lain bisa berbeda di wilayah terpilih. Peta menandai kecamatan yang perlu verifikasi dengan warna abu-abu.</p>
			<h4>2. Bandingkan lingkup penempatan</h4>
			<p>Gunakan filter Lingkup penempatan atau pilih batang grafik. Lingkup Tanpa pengalihan berarti seluruh formasi kosong karena pensiun diisi oleh ASN di kecamatan asal, sesuai kebiasaan umum. Pada lingkup lain, simulasi menguji kemungkinan lain: hanya formasi kosong karena pensiun dari kecamatan dengan kelebihan ASN di atas kebutuhan minimum yang dapat diusulkan ke kecamatan lain. Kelebihan ASN yang tidak disertai pensiun tidak dapat diusulkan ke kecamatan lain dan tidak mengurangi sisa kekurangan.</p>
			<p>Simulasi mencari tujuan di kabupaten/kota yang sama terlebih dahulu, lalu di provinsi yang sama, lalu di provinsi lain sesuai lingkup penempatan. Jika tidak ada tujuan yang memenuhi syarat, formasi kosong karena pensiun diisi oleh ASN di kecamatan asal. Formasi tidak berpindah dengan sendirinya; yang diuji adalah lokasi penempatan atau usulan penempatan, dan pegawai aktif tidak dipindahkan.</p>
			<p>Karena pegawai aktif tidak dipindahkan, kelebihan ASN yang tidak disertai formasi kosong karena pensiun hingga batas tahun tetap tinggal di kecamatan asal. Itulah sebabnya pada mode “Sesudah” masih ada kelebihan ASN di beberapa kecamatan sekaligus sisa kekurangan di kecamatan lain; kelebihan tersebut tidak mengurangi sisa kekurangan.</p>
			<h4>3. Periksa kebutuhan minimum</h4>
			<p>Gunakan tombol Atur Simulasi untuk menetapkan batas pasangan usia subur (PUS) dan desa/kelurahan per ASN. Bagi jumlah PUS dan jumlah desa/kelurahan dengan batas masing-masing. Bulatkan kedua hasil ke atas dan ambil yang terbesar, paling sedikit satu ASN. Kebutuhan minimum tidak melebihi jumlah desa/kelurahan.</p>
			<p>Kecamatan mendapat prioritas pengisian jika kebutuhan ASN berdasarkan PUS melebihi jumlah desa/kelurahan. Urutan berikutnya: kecamatan tujuan terdekat dari kecamatan asal, lalu rasio kebutuhan minimum terhadap jumlah ASN, lalu jumlah PUS.</p>
			<h4>4. Pahami cakupan data</h4>
			<p>Pada data petugas SIGA (K/0), label PNS mencakup PPPK. Keduanya dihitung sebagai ASN. Simulasi mengasumsikan kontrak PPPK diperpanjang sampai BUP; pensiun menambah beban ASN yang tersisa. BUP Ahli Madya 60 tahun, Ahli Utama 65 tahun, dan jenjang lain 58 tahun. Tahun 2027 mencakup 146 catatan BUP hingga 2026 yang perlu verifikasi melalui SIASN, termasuk status dan jenjang.</p>
			<p>Menu Non-ASN membandingkan capaian layanan, usia, pendidikan, dan pelatihan serta menampilkan jumlah desa yang hanya dibina Non-ASN. Data ini mendukung usulan prioritas PPPK dan tidak mengurangi kebutuhan formasi ASN.</p>
			<p>Kemendukbangga/BKKBN mengusulkan formasi dan berkoordinasi dengan BKN serta KemenPANRB. Setiap usulan memerlukan verifikasi jenjang dan persetujuan. Data CPNS dan Peta Jabatan disajikan terpisah. Tanda — berarti data atau hasil tidak tersedia.</p>
		</Modal>
	{/if}
{/if}
