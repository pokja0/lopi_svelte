<script>
	import { onMount, onDestroy } from 'svelte';
	import L from 'leaflet';
	import 'leaflet/dist/leaflet.css';
	import { app } from '../state.svelte';
	import { muatGeo } from '../data';
	import {
		LABEL_FORMASI, LINGKUP_NAMA, angka, judul, saring, ringkas, keputusan,
		bupTahunan, kebutuhanAsn, desaSetara, W_MIN_DESA, urutSisa, kemampuanKecamatan, pensiunKumulatif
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
	let layerKode = new Map();
	let kunciLayer = null;
	let kunciProv = null;
	let kunciFit = null;
	let dibuang = false;
	let mqCetak = null;
	let tanganiMediaCetak = null;

	function gayaKec(r, modeAktif) {
		const v = r ? r[modeAktif] : undefined;
		const isi = v === undefined || v === null ? WARNA_PETA[5] : WARNA_PETA[Math.min(4, Math.max(0, v))];
		return { fillColor: isi, fillOpacity: 0.96, color: '#FFFFFF', weight: 0.55, opacity: 1 };
	}

	function labelTooltip(r, modeAktif) {
		if (!r) return '';
		const v = r[modeAktif];
		const isi = v === undefined || v === null ? LABEL_VERIFIKASI : `${LABEL_FORMASI[modeAktif]} ${angka(v)} ASN`;
		return `${judul(r.kec)} · ${judul(r.kab)} — ${isi}`;
	}

	onMount(async () => {
		if (elPeta) {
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
			mqCetak = window.matchMedia?.('print') ?? null;
			tanganiMediaCetak = () => {
				if (!peta) return;
				peta.invalidateSize();
				if (layerKec?.getLayers().length) {
					peta.fitBounds(layerKec.getBounds(), { padding: [6, 6] });
				}
			};
			mqCetak?.addEventListener?.('change', tanganiMediaCetak);
		}
		try {
			const g = await muatGeo();
			if (dibuang) return;
			geo = g;
		} catch (e) {
			if (!dibuang) geoErr = e.message || String(e);
		} finally {
			if (!dibuang) geoLoading = false;
		}
	});

	onDestroy(() => {
		dibuang = true;
		if (mqCetak && tanganiMediaCetak) mqCetak.removeEventListener?.('change', tanganiMediaCetak);
		if (elPeta?._ro) elPeta._ro.disconnect();
		if (peta) {
			peta.remove();
			peta = null;
		}
		layerKode.clear();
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

	$effect(() => {
		if (!petaSiap || !peta || !geo) return;
		const rows = dataPeta;
		const modeAktif = mode;
		const kunciWilayah = `${app.w.prov}|${app.w.kab}|${app.w.kode}`;
		const items = new Map(rows.map((r) => [r.kode, r]));

		if (layerKec && kunciLayer !== kunciWilayah) {
			peta.removeLayer(layerKec);
			layerKec = null;
			layerKode.clear();
		}
		if (!layerKec) {
			layerKec = L.geoJSON(geo.kec, {
				filter: (f) => items.has(f.properties.kode),
				style: (f) => gayaKec(items.get(f.properties.kode), modeAktif),
				onEachFeature: (f, layer) => {
					const kode = f.properties.kode;
					const r = items.get(kode);
					layerKode.set(kode, layer);
					layer.bindTooltip(labelTooltip(r, modeAktif), { sticky: true, direction: 'auto' });
					layer.on({
						click: () => { if (app.lok.some((x) => x.kode === kode)) kodeAktif = kode; },
						mouseover: () => layer.setStyle({ color: WARNA.tua, weight: 2 }),
						mouseout: () => layer.setStyle({ color: '#FFFFFF', weight: 0.55 })
					});
				}
			}).addTo(peta);
			kunciLayer = kunciWilayah;
			if (kunciFit !== kunciWilayah) {
				if (layerKec.getLayers().length) peta.fitBounds(layerKec.getBounds(), { padding: [6, 6] });
				kunciFit = kunciWilayah;
			}
		}
		layerKode.forEach((layer, kode) => {
			const r = items.get(kode);
			if (!r) return;
			layer.setStyle(gayaKec(r, modeAktif));
			layer.setTooltipContent(labelTooltip(r, modeAktif));
		});

		if (layerProv && kunciProv !== kunciWilayah) {
			peta.removeLayer(layerProv);
			layerProv = null;
		}
		if (!layerProv && app.w.kab === '*') {
			const provSet = new Set(rows.map((r) => r.prov.toUpperCase()));
			layerProv = L.geoJSON(geo.prov, {
				filter: (f) => provSet.has(String(f.properties.PROVINSI).toUpperCase()),
				style: { fill: false, color: '#5B7189', weight: 0.8, opacity: 0.75 },
				interactive: false
			}).addTo(peta);
		}
		kunciProv = kunciWilayah;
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
		const sumber = app.lok.find((r) => r.kode === f.kode);
		const hitungAsn = kebutuhanAsn(sumber, app.pus, app.desa);
		const bup = bupTahunan([sumber], app.periode)[0] ?? [];
		const tahunBup = [];
		const barisTahun = [];
		let kumulatif = 0;
		for (let i = 0; i < bup.length; i++) {
			const th = 2027 + i;
			tahunBup.push(th);
			kumulatif += bup[i];
			const tersisa = sumber.asn - kumulatif;
			const kurang = Math.max(0, hitungAsn.minimum - tersisa);
			barisTahun.push({
				tahun: String(th) + (th === 2027 ? ' *' : ''),
				pensiun_tahun: bup[i],
				pensiun_kumulatif: kumulatif,
				asn_tersisa: tersisa,
				pasca: kurang,
				status: kurang > 0 ? `Perlu ${angka(kurang)} ASN` : 'Masih mampu'
			});
		}
		const verifikasi = sumber.verifikasi !== '';
		const kemampuan = verifikasi ? null : kemampuanKecamatan(sumber, app.pus, app.desa, app.periode, app.semua);
		const desaSetaraNilai = verifikasi ? 0 : desaSetara(sumber, app.pus, app.desa);
		return {
			f, sumber, bup, tahunBup, barisTahun, hitungAsn, verifikasi, kemampuan, desaSetaraNilai,
			totalBup: pensiunKumulatif(sumber, app.periode),
			lingkupAktif: kemampuan ? kemampuan.lingkup[app.lingkup] : null,
			sisaAktif: kemampuan ? (kemampuan.lingkup[app.lingkup]?.sisa ?? kemampuan.pasca) : null,
			lingkupBantuan: kemampuan ? kemampuan.lingkup.find((l) => l.masuk > 0) : null
		};
	});

	const ringkasanLingkup = $derived.by(() => {
		const lk = detail?.kemampuan?.lingkup?.filter((l) => l.lingkup > 0) ?? [];
		const grup = [];
		for (const l of lk) {
			const akhir = grup[grup.length - 1];
			if (akhir && akhir.masuk === l.masuk && akhir.sisa === l.sisa) {
				akhir.nama.push(l.nama);
			} else {
				grup.push({ nama: [l.nama], masuk: l.masuk, sisa: l.sisa });
			}
		}
		return grup.map((g) => ({
			label:
				g.nama.length === 3 ? 'Seluruh lingkup'
				: g.nama.length === 2 ? `${g.nama[0]} dan ${g.nama[1]}`
				: g.nama[0],
			masuk: g.masuk,
			sisa: g.sisa
		}));
	});

	const kolomTahunDetail = [
		{ key: 'tahun', label: 'Tahun' },
		{ key: 'pensiun_tahun', label: 'Pensiun tahun itu', align: 'right' },
		{ key: 'pensiun_kumulatif', label: 'Kumulatif', align: 'right' },
		{ key: 'asn_tersisa', label: 'ASN tersisa', align: 'right' },
		{ key: 'pasca', label: 'Kekurangan setelah pensiun', align: 'right' },
		{ key: 'status', label: 'Status' }
	];

	function telusuri() {
		if (!fokus) return;
		jenis = 'kec';
		cari = judul(fokus.kec);
		halaman = 1;
		setTimeout(() => document.querySelector('.kendali-tabel')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30);
	}

	const kolomProv = [
		'Provinsi', 'ASN tercatat', 'Kebutuhan minimum', 'Pensiun s.d. tahun',
		LABEL_FORMASI.alih, LABEL_FORMASI.masuk, 'Kekurangan awal', 'Kekurangan setelah pensiun', 'Sisa kekurangan'
	];
	const kolomKab = [
		'Provinsi', 'Kabupaten/kota', 'ASN tercatat', 'Kebutuhan minimum', 'Pensiun s.d. tahun',
		LABEL_FORMASI.alih, LABEL_FORMASI.masuk, 'Kekurangan awal', 'Kekurangan setelah pensiun', 'Sisa kekurangan'
	];
	const kolomKec = [
		'Provinsi', 'Kabupaten/kota', 'Kecamatan', 'ASN tercatat', 'Kebutuhan minimum', 'Pensiun s.d. tahun',
		LABEL_FORMASI.alih, LABEL_FORMASI.masuk, 'Kekurangan awal', 'Kekurangan setelah pensiun', 'Sisa kekurangan', 'Verifikasi'
	];
	const kolomCek = ['Provinsi', 'Kabupaten/kota', 'Kecamatan', 'Keterangan'];

	const daftar = $derived.by(() => {
		if (!app.data || !app.model) return [];
		const w2 = { prov: app.w.prov, kab: app.w.kab };
		if (jenis === 'prov') {
			const x = ringkas(saring(app.model.d, { prov: app.w.prov }), ['prov'])
				.sort((a, b) => (b.sisa - a.sisa) || (b.awal - a.awal));
			return keputusan(x);
		}
		if (jenis === 'kab') {
			const x = ringkas(saring(app.model.d, w2), ['prov', 'kab'])
				.sort((a, b) => (b.sisa - a.sisa) || (b.awal - a.awal));
			return keputusan(x);
		}
		if (jenis === 'kec') {
			const z = app.lok;
			const hasilMap = new Map(app.hasil.map((r) => [r.kode, r]));
			const x = z.map((r) => {
				const h = hasilMap.get(r.kode);
				return {
					prov: r.prov, kab: r.kab, kec: r.kec, kode: r.kode, asn: r.asn, verifikasi: r.verifikasi,
					perlu: h ? h.perlu : null,
					pensiun: h ? h.pensiun : pensiunKumulatif(r, app.periode),
					alih: h ? h.alih : null, masuk: h ? h.masuk : null,
					awal: h ? h.awal : null, pasca: h ? h.pasca : null, sisa: h ? h.sisa : null
				};
			});
			return keputusan(urutSisa(x));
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

	const namaTampilan = $derived(
		{ kab: 'Rekap kabupaten/kota', prov: 'Rincian Provinsi', kec: 'Rincian kecamatan', cek: 'Perlu verifikasi' }[jenis]
	);

	const daftarCari = $derived.by(() => {
		const q = cari.trim().toLowerCase();
		if (!q) return daftar;
		const fields = ['Provinsi', 'Kabupaten/kota', 'Kecamatan'].filter(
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
		const labels = jenis === 'prov' ? kolomProv : jenis === 'kab' ? kolomKab : jenis === 'kec' ? kolomKec : kolomCek;
		const numerik = new Set([
			'ASN tercatat', 'Kebutuhan minimum', 'Pensiun s.d. tahun', LABEL_FORMASI.alih,
			LABEL_FORMASI.masuk, 'Kekurangan awal', 'Kekurangan setelah pensiun', 'Sisa kekurangan'
		]);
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
		unduhCsv(`pemindahan_asn_${jenis}_${app.periode}_${app.pus}_${app.desa}_lingkup${app.lingkup}.csv`, kolom, rows);
	}

	const legendaPeta = ['0', '1', '2', '3', '≥4', LABEL_VERIFIKASI];
</script>

<div class="menu-pane">
	<div class="pasang peta-grid">
		<Panel
			title="Peta kekurangan ASN per kecamatan"
			hint="“Sebelum”: kekurangan awal K/0 2026. “Sesudah”: sisa kekurangan setelah pensiun dan rekomendasi penempatan ASN. Pilih kecamatan pada peta untuk meninjau dasar rekomendasi."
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
					<div class="peta-status error">Peta tidak dapat dimuat: {geoErr}</div>
				{/if}
			</div>
			<div class="legenda legenda-peta">
				{#each legendaPeta as l, i}
					<span><i style="background:{WARNA_PETA[i]}"></i>{l}</span>
				{/each}
			</div>
			<div class="keterangan">
				<i class="bi bi-info-circle"></i>Sumber batas wilayah: cahyadsn/wilayah_boundaries dan ardian28/GeoJson-Indonesia-38-Provinsi (MIT).
			</div>
		</Panel>

		<Panel
			title="Kemampuan ASN kecamatan"
			hint="Status kemampuan memenuhi kebutuhan minimum setelah pensiun beserta rekomendasi pemenuhan dari kecamatan lain."
			cls="peta-detail"
		>
			{#if detail}
				<div class="ket-atas">
					{kodeAktif === null && app.lok.length > 1 ? 'Prioritas utama: kecamatan dengan sisa kekurangan terbesar' : 'Kecamatan terpilih'}
				</div>
				<div class="nama-kec">{judul(detail.f.kec)}</div>
				<div class="keterangan">{judul(detail.f.kab)} · {judul(detail.f.prov)}</div>

				{#if detail.verifikasi}
					<div class="kosong kecil"><i class="bi bi-info-circle"></i><span>{LABEL_VERIFIKASI} · {detail.f.verifikasi}</span></div>
					<div class="lintasan"><span>{LABEL_FORMASI.asn}</span><strong>{angka(detail.sumber.asn)}</strong></div>
					<details class="rincian-lipat">
						<summary>Data wilayah dan dasar verifikasi</summary>
						<div class="isi-rincian">
							<div class="lintasan"><span>Pasangan usia subur (PUS)</span><strong>{angka(detail.sumber.pus)}</strong></div>
							<div class="lintasan"><span>Desa/kelurahan</span><strong>{angka(detail.sumber.desa)}</strong></div>
						</div>
					</details>
				{:else}
					<div class="perubahan">
						<span>Kebutuhan minimum {angka(detail.kemampuan.kebutuhan_minimum)} ASN · tersedia {angka(detail.kemampuan.asn_tersisa)} ASN setelah pensiun</span>
						{#if detail.kemampuan.mampu}
							<strong style="color:var(--hijau)">Kelebihan {angka(detail.kemampuan.lebih_pasca)} ASN</strong>
						{:else}
							<strong style={detail.sisaAktif === 0 ? 'color:var(--hijau)' : 'color:var(--jingga)'}>
								{detail.sisaAktif === 0 ? 'Dapat Terpenuhi' : `Sisa kekurangan ${angka(detail.sisaAktif)} ASN`}
							</strong>
						{/if}
					</div>
					<div class="lintasan"><span>{LABEL_FORMASI.asn}</span><strong>{angka(detail.kemampuan.asn_tercatat)}</strong></div>
					<div class="lintasan"><span>Pensiun s.d. {app.periode}</span><strong>{angka(detail.kemampuan.pensiun_kumulatif)}</strong></div>
					<div class="lintasan"><span>ASN tersisa setelah pensiun</span><strong>{angka(detail.kemampuan.asn_tersisa)}</strong></div>
					<div class="lintasan"><span>{LABEL_FORMASI.perlu}</span><strong>{angka(detail.kemampuan.kebutuhan_minimum)}</strong></div>

					{#if detail.kemampuan.mampu}
						<div class="keterangan">
							<i class="bi bi-check-circle"></i>Kebutuhan minimum masih terpenuhi oleh ASN tersisa.
							{#if detail.kemampuan.lebih_pasca > 0}Terdapat kelebihan {angka(detail.kemampuan.lebih_pasca)} ASN setelah pensiun.{:else}Jumlah ASN tersisa sesuai kebutuhan minimum.{/if}
						</div>
						{#if detail.kemampuan.lebih_pasca > 0 && detail.lingkupAktif}
							{#if detail.lingkupAktif.alih > 0}
								<div class="lintasan"><span>{LABEL_FORMASI.alih}</span><strong>{angka(detail.lingkupAktif.alih)} ASN</strong></div>
								{#if detail.lingkupAktif.tujuan.length}
									<div class="keterangan">Rekomendasi tujuan penempatan: {detail.lingkupAktif.tujuan.slice(0, 6).map((t) => `${t.kecamatan} (${angka(t.jumlah)})`).join(', ')}{detail.lingkupAktif.tujuan.length > 6 ? `, +${detail.lingkupAktif.tujuan.length - 6} kecamatan lain` : ''}.</div>
								{/if}
							{:else}
								<div class="keterangan">Pada lingkup {LINGKUP_NAMA[app.lingkup]}, belum tersedia kecamatan tujuan yang dapat dijangkau untuk penempatan ASN.</div>
							{/if}
						{/if}
					{:else}
						<div class="keterangan">
							{#if detail.lingkupAktif && detail.lingkupAktif.masuk > 0 && detail.lingkupAktif.sisa === 0}
								<i class="bi bi-check-circle"></i>Kekurangan {angka(detail.kemampuan.pasca)} ASN setelah pensiun dapat dipenuhi dari {angka(detail.lingkupAktif.masuk)} ASN di kecamatan lain sesuai rekomendasi lingkup ini.
							{:else if detail.lingkupAktif && detail.lingkupAktif.masuk > 0}
								<i class="bi bi-exclamation-circle"></i>Kekurangan setelah pensiun {angka(detail.kemampuan.pasca)} ASN; tersedia {angka(detail.lingkupAktif.masuk)} ASN yang dapat diterima dari kecamatan lain sehingga sisa kekurangan {angka(detail.lingkupAktif.sisa)} ASN.
							{:else}
								<i class="bi bi-exclamation-circle"></i>Kekurangan setelah pensiun {angka(detail.kemampuan.pasca)} ASN; belum tersedia ASN dari kecamatan lain yang dapat diterima pada lingkup ini sehingga diperlukan usulan formasi atau perluasan lingkup.
							{/if}
						</div>
						<h3>Rekomendasi dukungan ASN dari kecamatan lain</h3>
						<div class="keterangan">Setiap lingkup dihitung tersendiri dan tidak dijumlahkan.</div>
						{#each ringkasanLingkup as g}
							<div class="lintasan">
								<span>{g.label}</span>
								<strong>{g.masuk > 0 ? `${angka(g.masuk)} ASN dapat diterima · ${g.sisa === 0 ? 'kebutuhan terpenuhi' : `sisa kekurangan ${angka(g.sisa)}`}` : `Belum tersedia · sisa kekurangan ${angka(g.sisa)}`}</strong>
							</div>
						{/each}
						{#if detail.lingkupAktif?.pendonor?.length}
							<div class="keterangan">
								Kemungkinan sumber dukungan ASN: {detail.lingkupAktif.pendonor.slice(0, 6).map((p) => `${p.kecamatan} (${angka(p.jumlah)})`).join(', ')}{detail.lingkupAktif.pendonor.length > 6 ? `, +${detail.lingkupAktif.pendonor.length - 6} kecamatan lain` : ''}.
							</div>
						{:else if detail.lingkupBantuan}
							<div class="keterangan">
								Pada lingkup {detail.lingkupBantuan.nama} tersedia {angka(detail.lingkupBantuan.masuk)} ASN yang dapat diterima dari {detail.lingkupBantuan.pendonor.slice(0, 6).map((p) => `${p.kecamatan} (${angka(p.jumlah)})`).join(', ')}{detail.lingkupBantuan.pendonor.length > 6 ? `, +${detail.lingkupBantuan.pendonor.length - 6} kecamatan lain` : ''}. Perluas lingkup pemindahan untuk memanfaatkan dukungan tersebut.
							</div>
						{:else}
							<div class="keterangan">Belum tersedia ASN dari kecamatan lain yang dapat dipindahkan pada seluruh lingkup; lanjutkan dengan usulan formasi baru.</div>
						{/if}
					{/if}

					<details class="rincian-lipat">
						<summary>Dasar perhitungan kebutuhan minimum</summary>
						<div class="isi-rincian">
							<div class="lintasan"><span>Kebutuhan menurut PUS</span><strong>{angka(detail.sumber.pus)} ÷ {angka(app.pus)} = {angka(detail.sumber.pus / app.pus, 2)} → {angka(detail.hitungAsn.dariPus)} ASN</strong></div>
							<div class="lintasan"><span>Kebutuhan menurut desa setara</span><strong>{angka(detail.desaSetaraNilai, 2)} ÷ {angka(app.desa)} = {angka(detail.desaSetaraNilai / app.desa, 2)} → {angka(detail.hitungAsn.dariDesa)} ASN</strong></div>
							<div class="lintasan"><span>Nilai tertinggi</span><strong>max(1; {angka(detail.hitungAsn.dariPus)}; {angka(detail.hitungAsn.dariDesa)}) = {angka(Math.max(1, detail.hitungAsn.dariPus, detail.hitungAsn.dariDesa))} ASN</strong></div>
							<div class="lintasan"><span>Batas kapasitas desa/kelurahan</span><strong>min({angka(detail.sumber.desa)}; {angka(Math.max(1, detail.hitungAsn.dariPus, detail.hitungAsn.dariDesa))}) = {angka(detail.hitungAsn.minimum)} ASN</strong></div>
							<div class="keterangan">Desa setara {angka(detail.desaSetaraNilai, 2)} adalah jumlah bobot dari {angka(detail.sumber.desa)} desa/kelurahan. Bobot tiap desa = PUS desa ÷ ({angka(app.pus)} ÷ {angka(app.desa)}) = PUS desa ÷ {angka(app.pus / app.desa, 0)}, dibatasi minimal {Math.round(W_MIN_DESA * 100)}% dan maksimal 100%.</div>
							{#if detail.hitungAsn.terbatas}
								<div class="keterangan"><i class="bi bi-info-circle"></i>Prioritas kapasitas PUS: kebutuhan menurut PUS ({angka(detail.hitungAsn.dariPus)}) melebihi jumlah desa/kelurahan ({angka(detail.sumber.desa)}), sehingga satu desa/kelurahan maksimal dihitung satu ASN dan kebutuhan minimum dibatasi menjadi {angka(detail.hitungAsn.minimum)} ASN.</div>
							{/if}
						</div>
					</details>
				{/if}

				<button type="button" class="btn tautan" onclick={telusuri}>
					<i class="bi bi-arrow-down"></i> Tampilkan rincian di tabel
				</button>
			{:else}
				<div class="kosong"><i class="bi bi-info-circle"></i><span>Tidak tersedia wilayah pada filter ini.</span></div>
			{/if}
		</Panel>

		<Panel
			title="Kemampuan ASN per tahun"
			hint="Proyeksi kemampuan ASN per tahun hingga batas tahun terpilih."
			cls="peta-tahun"
		>
			{#if !detail}
				<div class="kosong"><i class="bi bi-info-circle"></i><span>Tidak tersedia wilayah pada filter ini.</span></div>
			{:else if detail.verifikasi}
				<div class="kosong kecil"><i class="bi bi-info-circle"></i><span>{LABEL_VERIFIKASI}</span></div>
			{:else}
				<PlainTable columns={kolomTahunDetail} rows={detail.barisTahun} cls="tabel-tahun-kec" />
				<div class="keterangan"><i class="bi bi-asterisk"></i>*2027 termasuk tunggakan BUP hingga 2026.</div>
			{/if}
		</Panel>
	</div>

	<Panel
		title="Lembar Keputusan"
		hint="Unduhan CSV mengikuti tampilan dan pencarian aktif. Tabel memuat dasar rekomendasi penataan ASN per wilayah."
		cls="panel-keputusan"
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
					<option value="prov">Rincian Provinsi</option>
					<option value="kec">Rincian kecamatan</option>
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

		<div class="tabel-layar">
			{#if !daftarCari.length}
				<div class="kosong"><i class="bi bi-info-circle"></i><span>Tidak tersedia data untuk pilihan ini.</span></div>
			{:else}
				<PlainTable columns={kolomTabel} rows={potongan} />
			{/if}
		</div>
		<div class="cetak-saja">
			<div class="keterangan">
				Tampilan: {namaTampilan} · {angka(daftar.length)} baris.
			</div>
			{#if daftar.length}
				<PlainTable columns={kolomTabel} rows={daftar} />
			{:else}
				<div class="kosong"><i class="bi bi-info-circle"></i><span>Tidak tersedia data untuk pilihan ini.</span></div>
			{/if}
		</div>
	</Panel>
</div>
