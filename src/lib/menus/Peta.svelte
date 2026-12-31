<script>
	import { onMount, onDestroy } from 'svelte';
	import L from 'leaflet';
	import 'leaflet/dist/leaflet.css';
	import { app } from '../state.svelte';
	import { muatGeo } from '../data';
	import {
		LABEL_FORMASI, LINGKUP_NAMA, JALUR, PIHAK, angka, judul, saring, ringkas, keputusan,
		arusKab, bupTahunan, kebutuhanAsn, urutSisa
	} from '../engine';
	import {
		WARNA, WARNA_PETA, PILIHAN_TINGKAT, MODE_SIMULASI, LABEL_VERIFIKASI, unduhCsv
	} from '../ui';
	import Panel from '../components/Panel.svelte';
	import PlainTable from '../components/PlainTable.svelte';

	let mode = $state('sisa');
	let jenis = $state('kab');
	let cari = $state('');
	let halaman = $state(1);
	let kodeAktif = $state(null);

	let elPeta;
	let peta = null;
	let layerKec = null;
	let layerProv = null;
	let petaSiap = $state(false);
	let geo = $state(null);
	let geoErr = $state(null);
	let geoLoading = $state(true);
	let filterKeySebelum = null;

	onMount(async () => {
		try {
			const g = await muatGeo();
			geo = g;
		} catch (e) {
			geoErr = e.message || String(e);
		} finally {
			geoLoading = false;
		}
		peta = L.map(elPeta, {
			zoomSnap: 0.25, zoomDelta: 0.5, minZoom: 4, maxZoom: 15,
			attributionControl: false, scrollWheelZoom: false
		});
		peta.setView([-1.5, 121], 6);
		const ro = new ResizeObserver(() => {
			if (elPeta && elPeta.clientWidth > 0 && elPeta.clientHeight > 0) {
				peta?.invalidateSize();
			}
		});
		ro.observe(elPeta);
		elPeta._ro = ro;
		petaSiap = true;
	});

	onDestroy(() => {
		if (elPeta?._ro) elPeta._ro.disconnect();
		if (peta) {
			peta.remove();
			peta = null;
		}
	});

	// Reset dari tombol Atur ulang global.
	$effect(() => {
		const t = app.resetToken;
		if (t >= 0) {
			mode = 'sisa';
			jenis = 'kab';
			cari = '';
			halaman = 1;
			kodeAktif = null;
		}
	});

	// Filter wilayah berubah: bersihkan pilihan & pencarian.
	$effect(() => {
		const kunci = `${app.w.prov}|${app.w.kab}|${app.w.kode}`;
		if (kunci !== filterKeySebelum) {
			filterKeySebelum = kunci;
			kodeAktif = null;
			cari = '';
			halaman = 1;
		}
	});

	const dataPeta = $derived.by(() => {
		if (!app.data) return [];
		const hasilMap = new Map(app.hasil.map((r) => [r.kode, r]));
		return app.lok.map((r) => {
			const h = hasilMap.get(r.kode);
			return {
				prov: r.prov, kab: r.kab, kec: r.kec, kode: r.kode, verifikasi: r.verifikasi,
				awal: h ? h.awal : undefined,
				sisa: h ? h.sisa : undefined
			};
		});
	});

	function warnaBaris(r) {
		const v = r[mode];
		if (v === undefined || v === null) return WARNA_PETA[5];
		return WARNA_PETA[Math.min(4, Math.max(0, v))];
	}

	$effect(() => {
		if (!petaSiap || !peta || !geo) return;
		const rows = dataPeta;
		const items = new Map(rows.map((r) => [r.kode, r]));
		if (layerKec) peta.removeLayer(layerKec);
		const currentMode = mode;
		layerKec = L.geoJSON(geo.kec, {
			filter: (f) => items.has(f.properties.kode),
			style: (f) => {
				const r = items.get(f.properties.kode);
				return { fillColor: warnaBaris(r), fillOpacity: 0.96, color: '#FFFFFF', weight: 0.55, opacity: 1 };
			},
			onEachFeature: (f, layer) => {
				const r = items.get(f.properties.kode);
				const v = r[currentMode];
				const label = `${judul(r.kec)} · ${judul(r.kab)} — ${v === undefined ? LABEL_VERIFIKASI : `${LABEL_FORMASI[currentMode]} ${angka(v)} formasi`}`;
				layer.bindTooltip(label, { sticky: true, direction: 'auto' });
				layer.on({
					click: () => { if (app.lok.some((x) => x.kode === r.kode)) kodeAktif = r.kode; },
					mouseover: () => layer.setStyle({ color: WARNA.tua, weight: 2 }),
					mouseout: () => layer.setStyle({ color: '#FFFFFF', weight: 0.55 })
				});
			}
		}).addTo(peta);
		if (layerKec.getLayers().length) {
			peta.fitBounds(layerKec.getBounds(), { padding: [6, 6] });
		}
		if (layerProv) {
			peta.removeLayer(layerProv);
			layerProv = null;
		}
		if (app.w.kab === '*') {
			const provSet = new Set(rows.map((r) => r.prov.toUpperCase()));
			layerProv = L.geoJSON(geo.prov, {
				filter: (f) => provSet.has(String(f.properties.PROVINSI).toUpperCase()),
				style: { fill: false, color: '#5B7189', weight: 0.8, opacity: 0.75 },
				interactive: false
			}).addTo(peta);
		}
	});

	const fokus = $derived.by(() => {
		const rows = dataPeta;
		if (!rows.length) return null;
		const aktif = kodeAktif ? rows.find((r) => r.kode === kodeAktif) : null;
		if (aktif) return aktif;
		const urut = urutSisa(rows.map((r, i) => ({ ...r, _i: i })));
		return urut[0];
	});
	const detail = $derived.by(() => {
		const f = fokus;
		if (!f || !app.data) return null;
		const row = app.hasil.find((r) => r.kode === f.kode) ?? null;
		const sumber = app.lok.find((r) => r.kode === f.kode);
		const bup = bupTahunan([sumber], app.periode)[0] ?? [];
		const tahunBup = [];
		for (let t = 2027; t <= app.periode; t++) tahunBup.push(t);
		const totalBup = bup.reduce((s, v) => s + v, 0);
		const hitungAsn = kebutuhanAsn(sumber, app.pus, app.desa);
		return { f, row, sumber, bup, tahunBup, totalBup, hitungAsn };
	});

	function telusuri() {
		if (!fokus) return;
		jenis = 'kec';
		cari = judul(fokus.kec);
		halaman = 1;
		setTimeout(() => document.querySelector('.kendali-tabel')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30);
	}

	const catatanJenis = $derived(
		{
			kab: 'Total dari kecamatan dalam simulasi di kabupaten/kota terpilih.',
			kec: 'ASN dan formasi kosong karena pensiun mengikuti K/0. Kebutuhan minimum dibatasi jumlah desa/kelurahan; kecamatan diprioritaskan jika kebutuhan PUS melebihi batas. Tanda — berarti hasil simulasi tidak tersedia untuk kecamatan perlu verifikasi.',
			arus: 'Usulan penempatan formasi kosong karena pensiun yang berasal dari atau ditujukan ke kabupaten/kota terpilih; tahun 2027 mencakup BUP hingga 2026. Usulan hanya berasal dari kelebihan ASN di atas kebutuhan minimum kecamatan asal dan tidak menambah kekurangan di kecamatan asal.',
			cek: 'Empat formasi kosong karena pensiun hingga 2031 di Sulawesi perlu verifikasi; lokasi setiap beban belum dapat dipastikan.'
		}[jenis]
	);

	const kolomKab = [
		'Provinsi', 'Kabupaten/kota', 'ASN tercatat', 'Kebutuhan minimum', 'Formasi kosong karena pensiun',
		'Diisi oleh ASN di kecamatan asal', 'Diusulkan ke kecamatan lain', 'Diterima dari kecamatan lain', 'Kekurangan awal', 'Sisa kekurangan'
	];
	const kolomKec = [
		'Provinsi', 'Kabupaten/kota', 'Kecamatan', 'ASN tercatat', 'Kebutuhan minimum', 'Formasi kosong karena pensiun',
		'Diisi oleh ASN di kecamatan asal', 'Diusulkan ke kecamatan lain', 'Diterima dari kecamatan lain', 'Kekurangan awal', 'Sisa kekurangan', 'Verifikasi'
	];
	const kolomArus = ['Tahun', 'Provinsi asal', 'Asal', 'Provinsi tujuan', 'Tujuan', 'Formasi', 'Jalur', 'Koordinasi'];
	const kolomCek = ['Provinsi', 'Kabupaten/kota', 'Kecamatan', 'Keterangan'];

	const daftar = $derived.by(() => {
		if (!app.data || !app.model) return [];
		const w2 = { prov: app.w.prov, kab: app.w.kab };
		if (jenis === 'kab') {
			const x = ringkas(saring(app.model.d, w2), ['prov', 'kab'])
				.sort((a, b) => (b.sisa - a.sisa) || (b.awal - a.awal));
			return keputusan(x);
		}
		if (jenis === 'kec') {
			const z = app.lok;
			const bupMat = bupTahunan(z, app.periode);
			const hasilMap = new Map(app.hasil.map((r) => [r.kode, r]));
			const x = z.map((r, i) => {
				const h = hasilMap.get(r.kode);
				return {
					prov: r.prov, kab: r.kab, kec: r.kec, kode: r.kode, asn: r.asn, verifikasi: r.verifikasi,
					bup: bupMat[i].reduce((s, v) => s + v, 0),
					perlu: h ? h.perlu : null, tetap: h ? h.tetap : null, alih: h ? h.alih : null,
					masuk: h ? h.masuk : null, awal: h ? h.awal : null, sisa: h ? h.sisa : null
				};
			});
			return keputusan(urutSisa(x));
		}
		if (jenis === 'arus') {
			return arusKab(app.model, w2).map((r) => ({
				Tahun: r.tahun,
				'Provinsi asal': judul(r.prov_asal),
				Asal: judul(r.dari),
				'Provinsi tujuan': judul(r.prov_tujuan),
				Tujuan: judul(r.ke),
				Formasi: r.formasi,
				Jalur: JALUR[r.tahap - 1],
				Koordinasi: PIHAK[r.tahap - 1]
			}));
		}
		return app.lok
			.filter((r) => r.verifikasi !== '')
			.map((r) => ({
				Provinsi: judul(r.prov),
				'Kabupaten/kota': judul(r.kab),
				Kecamatan: judul(r.kec),
				Keterangan: r.verifikasi
			}));
	});

	const daftarCari = $derived.by(() => {
		const q = cari.trim().toLowerCase();
		if (!q) return daftar;
		const fields = ['Provinsi', 'Kabupaten/kota', 'Kecamatan', 'Provinsi asal', 'Asal', 'Provinsi tujuan', 'Tujuan'].filter(
			(f) => daftar.length && f in daftar[0]
		);
		if (!fields.length) return daftar;
		return daftar.filter((r) => fields.some((f) => String(r[f] ?? '').toLowerCase().includes(q)));
	});

	$effect(() => {
		daftarCari;
		halaman = 1;
	});

	const perHal = 10;
	const akhir = $derived(Math.max(1, Math.ceil(daftarCari.length / perHal)));
	const hal = $derived(Math.min(halaman, akhir));
	const potongan = $derived(daftarCari.slice((hal - 1) * perHal, (hal - 1) * perHal + perHal));

	const kolomTabel = $derived.by(() => {
		const labels = jenis === 'kab' ? kolomKab : jenis === 'kec' ? kolomKec : jenis === 'arus' ? kolomArus : kolomCek;
		const numerik = new Set(['ASN tercatat', 'Kebutuhan minimum', 'Formasi kosong karena pensiun', 'Diisi oleh ASN di kecamatan asal', 'Diusulkan ke kecamatan lain', 'Diterima dari kecamatan lain', 'Kekurangan awal', 'Sisa kekurangan', 'Tahun', 'Formasi']);
		return labels.map((l) => ({
			key: l,
			label: l,
			align: numerik.has(l) ? 'right' : '',
			get: (r) => (r[l] === undefined ? null : r[l]),
			format: (v) => {
				if (v === null || v === undefined || v === '') return '—';
				return typeof v === 'number' ? angka(v) : v;
			}
		}));
	});

	function unduh() {
		const kolom = [
			...kolomTabel.map((c) => ({ key: c.key, label: c.label })),
			{ key: 'Tahun_akhir', label: 'Tahun_akhir' },
			{ key: 'Ambang_PUS', label: 'Ambang_PUS' },
			{ key: 'Ambang_desa', label: 'Ambang_desa' },
			{ key: 'Lingkup', label: 'Lingkup' }
		];
		const rows = daftarCari.map((r) => ({
			...r,
			Tahun_akhir: app.periode,
			Ambang_PUS: app.pus,
			Ambang_desa: app.desa,
			Lingkup: LINGKUP_NAMA[app.lingkup]
		}));
		unduhCsv(`formasi_${jenis}_${app.periode}_${app.pus}_${app.desa}_lingkup${app.lingkup}.csv`, kolom, rows);
	}

	const legendaPeta = ['0', '1', '2', '3', '≥4', LABEL_VERIFIKASI];
</script>

<div class="menu-pane">
	<div class="pasang peta-grid">
		<Panel
			title="Kekurangan per kecamatan"
			hint="“Sebelum” = kekurangan awal; “Sesudah” = sisa kekurangan. Pilih kecamatan pada peta untuk rincian."
			cls="peta-panel"
		>
			{#snippet action()}
				<div class="segmen" role="radiogroup" aria-label="Mode kekurangan peta">
					{#each MODE_SIMULASI as m}
						<label class={mode === m.value ? 'aktif' : ''}>
							<input type="radio" name="mode-peta" value={m.value} bind:group={mode} />{m.label}
						</label>
					{/each}
				</div>
			{/snippet}
			<div class="peta-wadah">
				<div class="peta-leaflet" bind:this={elPeta}></div>
				{#if geoLoading}
					<div class="peta-status"><span class="spinner"></span> Memuat batas wilayah…</div>
				{:else if geoErr}
					<div class="peta-status error">Gagal memuat peta: {geoErr}</div>
				{/if}
			</div>
			<div class="legenda legenda-peta">
				{#each legendaPeta as l, i}
					<span><i style="background:{WARNA_PETA[i]}"></i>{l}</span>
				{/each}
			</div>
		</Panel>

		<Panel title="Rincian kecamatan">
			{#if detail}
				<div class="ket-atas">
					{kodeAktif === null && app.lok.length > 1 ? 'Kecamatan dengan sisa kekurangan terbesar' : 'Wilayah terpilih'}
				</div>
				<div class="nama-kec">{judul(detail.f.kec)}</div>
				<div class="keterangan">{judul(detail.f.kab)} · {judul(detail.f.prov)}</div>

				{#if detail.row}
					<div class="perubahan">
						<span>{LABEL_FORMASI.awal} → {LABEL_FORMASI.sisa}</span>
						<strong>{angka(detail.row.awal)}<i class="bi bi-arrow-right"></i>{angka(detail.row.sisa)}</strong>
					</div>
					<div class="lintasan"><span>{LABEL_FORMASI.perlu}</span><strong>{angka(detail.row.perlu)}</strong></div>
					{#if detail.row.prioritas}
						<div class="keterangan"><i class="bi bi-info-circle"></i>Prioritas pengisian karena kebutuhan ASN berdasarkan PUS melebihi kapasitas desa/kelurahan.</div>
					{/if}
				{:else}
					<div class="kosong kecil"><i class="bi bi-info-circle"></i><span>{LABEL_VERIFIKASI} · {detail.f.verifikasi}</span></div>
				{/if}

				<div class="lintasan"><span>{LABEL_FORMASI.asn}</span><strong>{angka(detail.sumber.asn)}</strong></div>
				{#if detail.row}
					<div class="lintasan"><span>{LABEL_FORMASI.masuk}</span><strong>{angka(detail.row.masuk)}</strong></div>
				{/if}

				{#if detail.row}
					<details class="rincian-lipat">
						<summary>Cara menghitung kebutuhan minimum</summary>
						<div class="isi-rincian">
							<div class="lintasan"><span>PUS</span><strong>{angka(detail.sumber.pus)} ÷ {angka(app.pus)} → {angka(detail.hitungAsn.dariPus)} ASN</strong></div>
							<div class="lintasan"><span>Desa/kelurahan</span><strong>{angka(detail.sumber.desa)} ÷ {angka(app.desa)} → {angka(detail.hitungAsn.dariDesa)} ASN</strong></div>
							<div class="keterangan">Bulatkan ke atas, ambil terbesar, minimal 1 ASN.</div>
							<div class="keterangan">Batas kapasitas {angka(detail.sumber.desa)} ASN (satu ASN per desa/kelurahan). Kebutuhan minimum {angka(detail.row.perlu)} ASN.</div>
							{#if detail.hitungAsn.dariPus > detail.sumber.desa}
								<div class="keterangan">Kebutuhan ASN menurut PUS ({angka(detail.hitungAsn.dariPus)} ASN) melebihi kapasitas desa/kelurahan; kecamatan ini diprioritaskan.</div>
							{/if}
						</div>
					</details>
				{:else}
					<details class="rincian-lipat">
						<summary>Data wilayah</summary>
						<div class="isi-rincian">
							<div class="lintasan"><span>Pasangan usia subur (PUS)</span><strong>{angka(detail.sumber.pus)}</strong></div>
							<div class="lintasan"><span>Desa/kelurahan</span><strong>{angka(detail.sumber.desa)}</strong></div>
						</div>
					</details>
				{/if}

				<details class="rincian-lipat">
					<summary>{LABEL_FORMASI.bup} · {angka(detail.totalBup)}</summary>
					<div class="isi-rincian">
						<h3>Formasi kosong karena pensiun per tahun</h3>
						{#each detail.bup as n, i}
							<div class="lintasan">
								<span>{i === 0 ? '2027 (termasuk BUP hingga 2026)' : detail.tahunBup[i]}</span>
								<strong>{angka(n)}</strong>
							</div>
						{/each}
						{#if detail.row}
							<div class="lintasan"><span>{LABEL_FORMASI.tetap}</span><strong>{angka(detail.row.tetap)}</strong></div>
							<div class="lintasan"><span>{LABEL_FORMASI.alih}</span><strong>{angka(detail.row.alih)}</strong></div>
						{/if}
					</div>
				</details>

				<button type="button" class="btn tautan" onclick={telusuri}>
					<i class="bi bi-arrow-down"></i> Tampilkan di tabel
				</button>
			{:else}
				<div class="kosong"><i class="bi bi-info-circle"></i><span>Tidak ada wilayah pada filter ini.</span></div>
			{/if}
		</Panel>
	</div>

	<Panel
		title="Lembar Keputusan"
		hint="CSV mengikuti tampilan dan pencarian. Formasi kosong karena pensiun yang diusulkan ke kecamatan lain hanya berasal dari kelebihan ASN di atas kebutuhan minimum kecamatan asal."
	>
		{#snippet action()}
			<button type="button" class="btn unduh" onclick={unduh}>
				<i class="bi bi-download"></i> Unduh CSV
			</button>
		{/snippet}

		<div class="kendali-tabel">
			<label class="kendali-mini">
				<span>Tampilan</span>
				<select bind:value={jenis} aria-label="Tampilan Lembar Keputusan">
					<option value="kab">Rekap kabupaten/kota</option>
					<option value="kec">Rincian kecamatan</option>
					<option value="arus">Asal dan tujuan usulan penempatan formasi</option>
					<option value="cek">Perlu verifikasi</option>
				</select>
			</label>
			<label class="kendali-mini">
				<span>Cari wilayah</span>
				<input type="search" placeholder="Nama wilayah" bind:value={cari} />
			</label>
			<div class="paginasi">
				<span>{angka(daftarCari.length)} baris</span>
				<button type="button" class="btn-ikon" disabled={hal <= 1} onclick={() => (halaman = hal - 1)} aria-label="Sebelumnya">
					<i class="bi bi-chevron-left"></i>
				</button>
				<span>{hal} / {akhir}</span>
				<button type="button" class="btn-ikon" disabled={hal >= akhir} onclick={() => (halaman = hal + 1)} aria-label="Berikutnya">
					<i class="bi bi-chevron-right"></i>
				</button>
			</div>
		</div>

		{#if !daftarCari.length}
			<div class="kosong"><i class="bi bi-info-circle"></i><span>Tidak ada hasil untuk pilihan ini.</span></div>
		{:else}
			<PlainTable columns={kolomTabel} rows={potongan} />
		{/if}
		<div class="keterangan">{catatanJenis}</div>
	</Panel>

	<div class="keterangan">
		Batas 2026 · cahyadsn/wilayah_boundaries dan ardian28/GeoJson-Indonesia-38-Provinsi (MIT). Toili Jaya dan Sombori Kepulauan belum tercakup di K/0.
	</div>
</div>
