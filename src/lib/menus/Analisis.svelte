<script>
	import { app } from '../state.svelte';
	import { angka, persen, judul, saring } from '../engine';
	import {
		WARNA, WARNA_ZONA, LABEL_LAYANAN, KATEGORI_DOMISILI, KATEGORI_CPNS, JABATAN_CPNS, KATEGORI_BEBAN, formatId
	} from '../ui';
	import Panel from '../components/Panel.svelte';
	import Kpi from '../components/Kpi.svelte';
	import EChart from '../components/EChart.svelte';
	import PlainTable from '../components/PlainTable.svelte';

	const teksChart = { fontFamily: 'Rubik, Arial', color: WARNA.redup, fontSize: 13 };
	const tooltipDasar = (trigger = 'axis') => ({
		trigger, confine: true, backgroundColor: WARNA.tinta, borderWidth: 0,
		textStyle: { color: '#fff', fontSize: 13.5, fontFamily: 'Rubik, sans-serif' },
		valueFormatter: (v) => formatId(Number(v)),
		axisPointer: { type: 'line', lineStyle: { color: WARNA.abu, type: 'dashed' } }
	});
	function kategori(nama) {
		return {
			type: 'category', data: nama,
			axisLabel: { color: WARNA.tinta, interval: 0, margin: 12 },
			axisTick: { show: false }, axisLine: { show: false }
		};
	}
	const jumlah = (rows, key) => rows.reduce((s, r) => s + (Number(r[key]) || 0), 0);
	const lok = $derived(app.lok);

	// --- KPI layanan ---
	const ringLayanan = $derived({
		pus: jumlah(lok, 'pus'),
		modern: jumlah(lok, 'modern'),
		baru: jumlah(lok, 'baru'),
		kbpp: jumlah(lok, 'kbpp')
	});

	// --- Peta Jabatan & CPNS ---
	const cakupanProvinsi = $derived.by(() => {
		const w = app.w;
		let area = w.prov === '*' ? 'Seluruh Sulawesi' : `Provinsi ${judul(w.prov)}`;
		if (w.kab !== '*' || w.kode !== '*') area += ' · Rincian kabupaten/kota dan kecamatan belum tersedia.';
		return area;
	});
	const formasiData = $derived.by(() => {
		let d = app.data?.petaJabatan ?? [];
		if (app.w.prov !== '*') d = d.filter((r) => r.prov.toUpperCase() === app.w.prov);
		const rows = d.map((r) => ({
			Provinsi: r.prov,
			Terisi: r.peta_B,
			Kebutuhan: r.peta_K,
			'Kekurangan menurut Peta Jabatan': r.peta_selisih,
			'CPNS PKB/PLKB': r.cpns_pkbplkb
		}));
		const totalRows = [];
		if (d.length > 1) {
			const total = {
				Provinsi: 'Total Sulawesi',
				Terisi: jumlah(d, 'peta_B'),
				Kebutuhan: jumlah(d, 'peta_K'),
				'Kekurangan menurut Peta Jabatan': jumlah(d, 'peta_selisih'),
				'CPNS PKB/PLKB': jumlah(d, 'cpns_pkbplkb')
			};
			rows.push(total);
			totalRows.push(rows.length - 1);
		}
		return { rows, totalRows };
	});
	const kolomFormasi = [
		{ key: 'Provinsi', label: 'Provinsi' },
		{ key: 'Terisi', label: 'Terisi', align: 'right' },
		{ key: 'Kebutuhan', label: 'Kebutuhan', align: 'right' },
		{ key: 'Kekurangan menurut Peta Jabatan', label: 'Kekurangan menurut Peta Jabatan', align: 'right' },
		{ key: 'CPNS PKB/PLKB', label: 'CPNS PKB/PLKB', align: 'right' }
	];

	const cpnsData = $derived.by(() => {
		const z = saring(app.data?.cpns ?? [], app.w);
		const sum = (kelompok, kategori) =>
			z.filter((r) => r.kelompok === kelompok && r.kategori === kategori).reduce((s, r) => s + r.jumlah, 0);
		const baris = JABATAN_CPNS.map((jabatan) => {
			const row = { Jabatan: jabatan };
			for (const k of KATEGORI_CPNS) row[k] = sum(jabatan, k);
			row.Total = KATEGORI_CPNS.reduce((s, k) => s + row[k], 0);
			return row;
		});
		const rekap = (label, data) => {
			const row = { Jabatan: label };
			for (const k of [...KATEGORI_CPNS, 'Total']) row[k] = data.reduce((s, r) => s + r[k], 0);
			return row;
		};
		const rows = [baris[0], baris[1], rekap('Total PKB/PLKB', [baris[0], baris[1]]), baris[2], rekap('Total CPNS 2026', baris)];
		return {
			rows,
			totalRows: [2, 4],
			dasar: app.w.prov === '*'
				? 'SSCASN · Kemendukbangga/BKKBN · 28 Des 2026'
				: 'SSCASN · Formasi dikelompokkan berdasarkan lokasi provinsi/unit kerja · 28 Des 2026'
		};
	});
	const kolomCpns = [
		{ key: 'Jabatan', label: 'Jabatan' },
		...KATEGORI_CPNS.map((k) => ({ key: k, label: k, align: 'right' })),
		{ key: 'Total', label: 'Total', align: 'right' }
	];

	// --- Domisili ---
	const domisili = $derived(saring(app.data?.domisili ?? [], app.w));
	const domisiliRows = $derived.by(() => {
		const jumlahKelas = [0, 0, 0, 0, 0];
		for (const r of domisili) {
			const k = parseInt(String(r.kelas).slice(0, 1), 10);
			if (k >= 1 && k <= 5) jumlahKelas[k - 1] += r.n;
		}
		const total = jumlahKelas.reduce((s, v) => s + v, 0);
		return { jumlah: jumlahKelas, total, pct: jumlahKelas.map((v) => Math.round((1000 * v) / (total || 1)) / 10) };
	});
	const opsiDomisili = $derived({
		animation: true, animationDuration: 520, animationDurationUpdate: 360, animationEasing: 'cubicOut', animationEasingUpdate: 'cubicOut',
		textStyle: teksChart,
		aria: { enabled: true },
		tooltip: tooltipDasar('axis'),
		grid: { left: 180, right: 55, top: 6, bottom: 12 },
		yAxis: { ...kategori(KATEGORI_DOMISILI), inverse: true },
		xAxis: { type: 'value', show: false, min: 0 },
		series: [
			{
				name: 'Persentase (%)',
				type: 'bar',
				barMaxWidth: 22,
				data: domisiliRows.pct.map((v) => ({ value: v, itemStyle: { color: WARNA.biru, borderRadius: [0, 5, 5, 0] } })),
				label: { show: true, position: 'right', distance: 8, color: WARNA.tinta, fontWeight: 500, formatter: (p) => `${formatId(p.value)}%` }
			}
		]
	});
	const cakupanDomisili = $derived.by(() => {
		const w = app.w;
		const area = w.kode !== '*' ? lok[0]?.kec : w.kab !== '*' ? w.kab : w.prov;
		const nama = !area || area === '*' ? 'Sulawesi' : judul(area);
		if (!domisili.length) return `${nama} · Wilayah tidak tercakup dalam analisis domisili K/0 Desember 2026.`;
		return `${nama} · ${angka(jumlah(domisili, 'n'))} petugas · ${angka(new Set(domisili.map((r) => r.kode)).size)} kecamatan · K/0 Desember 2026`;
	});

	// --- Model domisili & capaian ---
	const capaianRingkas = $derived.by(() => {
		const d = saring(app.data?.capaian ?? [], app.w);
		if (!d.length) return null;
		const sumAsn = jumlah(d, 'asn');
		const lokal = sumAsn > 0 ? persen(d.reduce((s, r) => s + r.local_asn * r.asn, 0), sumAsn, 2) : '—';
		const sumPus = jumlah(d, 'pus');
		const wmean = (kol) => (sumPus > 0 ? d.reduce((s, r) => s + r[kol] * r.pus, 0) / sumPus : NaN);
		const nilai = ['kb', 'mc', 'un', 'ppn'].map(wmean);
		const indikator = ['ASN beralamat di kecamatan tugas', LABEL_LAYANAN.baru, LABEL_LAYANAN.modern, LABEL_LAYANAN.unmet];
		const rows = indikator.map((label, i) => ({
			Indikator: label,
			Nilai: i === 0 ? lokal : i === 1 ? angka(nilai[0], 2) : i === 2 ? `${angka(nilai[1], 2)}%` : i === 3 ? `${angka(nilai[2], 2)}%` : angka(nilai[3], 2)
		}));
		rows.push({
			Indikator: 'KB pascapersalinan di luar rumah sakit per 1.000 PUS',
			Nilai: angka(nilai[3], 2)
		});
		return { rows, n: d.length, totalLok: app.lok.length };
	});
	const kolomRingkasModel = [
		{ key: 'Indikator', label: 'Indikator' },
		{ key: 'Nilai', label: 'Nilai', align: 'right' }
	];
	const modelData = $derived.by(() => {
		const urutan = ['kb', 'mc', 'un', 'ppn'];
		const x = urutan.map((k) => (app.data?.model ?? []).find((r) => r.hasil === k)).filter(Boolean);
		const indikator = [LABEL_LAYANAN.baru, LABEL_LAYANAN.modern, LABEL_LAYANAN.unmet, 'KB pascapersalinan di luar rumah sakit per 1.000 PUS'];
		const rows = x.map((r, i) => ({
			Indikator: indikator[i],
			Koefisien: angka(r.efek_10pp, 2),
			'Interval kepercayaan 95%': `${angka(r.lo_10pp, 2)} s.d. ${angka(r.hi_10pp, 2)}`
		}));
		return { rows, n: x[0]?.n ?? 0, kluster: x[0]?.kluster ?? 0 };
	});
	const kolomModel = [
		{ key: 'Indikator', label: 'Indikator' },
		{ key: 'Koefisien', label: 'Koefisien', align: 'right' },
		{ key: 'Interval kepercayaan 95%', label: 'Interval kepercayaan 95%' }
	];

	// --- Beban KB ---
	const bebanData = $derived.by(() => {
		const d = saring(app.data?.beban ?? [], app.w);
		const map = new Map();
		for (const r of d) {
			const o = map.get(r.kelompok_desa) ?? { kelompok: r.kelompok_desa, baru: 0, pus: 0, kecamatan: 0 };
			o.baru += r.baru;
			o.pus += r.pus;
			o.kecamatan += 1;
			map.set(r.kelompok_desa, o);
		}
		const rows = [...map.values()]
			.sort((a, b) => a.kelompok - b.kelompok)
			.map((o) => {
				const info = KATEGORI_BEBAN[o.kelompok - 1] ?? KATEGORI_BEBAN[0];
				return {
					label: info.label, rentang: info.rentang, zona: info.zona,
					kecamatan: o.kecamatan,
					laju: o.pus > 0 ? Math.round((1000 * o.baru * 10) / o.pus) / 10 : null
				};
			});
		return rows;
	});
	const opsiBeban = $derived.by(() => {
		const x = bebanData;
		const nilaiMaks = x.reduce((s, r) => (r.laju !== null && Number.isFinite(r.laju) ? Math.max(s, r.laju) : s), 0);
		const maks = Math.max(200, Math.ceil((nilaiMaks * 1.18) / 50) * 50);
		return {
			animation: true, animationDuration: 520, animationDurationUpdate: 360, animationEasing: 'cubicOut', animationEasingUpdate: 'cubicOut',
			textStyle: teksChart,
			aria: { enabled: true },
			grid: { left: 176, right: 52, top: 8, bottom: 48 },
			yAxis: {
				type: 'category',
				data: x.map((r) => r.label),
				inverse: true,
				axisLabel: { color: WARNA.tinta, interval: 0, margin: 8, width: 160, overflow: 'break', fontSize: 13 },
				axisTick: { show: false }, axisLine: { show: false }
			},
			xAxis: {
				type: 'value', min: 0, max: maks, splitNumber: 4,
				axisLabel: { color: WARNA.redup, margin: 10, fontSize: 12.5, formatter: (v) => formatId(v) },
				axisLine: { show: false }, axisTick: { show: false },
				splitLine: { lineStyle: { color: WARNA.garis } },
				name: LABEL_LAYANAN.baru, nameLocation: 'middle', nameGap: 30,
				nameTextStyle: { color: WARNA.tinta, fontSize: 13, fontWeight: 600 }
			},
			tooltip: {
				trigger: 'item', confine: true, backgroundColor: WARNA.tinta, borderWidth: 0,
				textStyle: { color: '#fff', fontSize: 13.5, fontFamily: 'Rubik, sans-serif' },
				formatter: (p) =>
					`${p.data.rentang}<br>${formatId(p.value)} KB baru per 1.000 PUS<br>${formatId(p.data.jumlahKecamatan)} kecamatan dalam kelompok`
			},
			series: [
				{
					name: LABEL_LAYANAN.baru,
					type: 'bar',
					barMaxWidth: 22,
					data: x.map((r) => ({
						value: r.laju,
						jumlahKecamatan: r.kecamatan,
						rentang: r.rentang,
						itemStyle: { color: WARNA_ZONA[r.zona], borderRadius: [0, 5, 5, 0] }
					})),
					label: { show: true, position: 'right', distance: 8, color: WARNA.tinta, fontWeight: 500, formatter: (p) => formatId(p.value) }
				}
			]
		};
	});
</script>

<div class="menu-pane">
	<div class="kumpulan">
		<Kpi label="Pasangan usia subur (PUS)" value={angka(ringLayanan.pus)} sub="{angka(lok.length)} kecamatan · Nov 2026" icon="bi-people" tone="biru" />
		<Kpi label={LABEL_LAYANAN.modern} value={persen(ringLayanan.modern, ringLayanan.pus, 2)} sub="dari PUS · Nov 2026" icon="bi-percent" tone="hijau" hint="Persentase PUS yang menggunakan kontrasepsi modern." />
		<Kpi label="KB baru" value={angka(ringLayanan.baru)} sub="fasilitas kesehatan · Jan–Nov 2026" icon="bi-hospital" tone="emas" hint="Jumlah peserta menurut lokasi fasilitas kesehatan. Nilai nol tidak membuktikan tidak adanya layanan." />
		<Kpi label={LABEL_LAYANAN.kbpp} value={angka(ringLayanan.kbpp)} sub="fasilitas kesehatan · Jan–Nov 2026" icon="bi-heart-pulse" tone="hijau" hint="Peserta KB pascapersalinan dihitung menurut lokasi fasilitas kesehatan. Rujukan rumah sakit dapat melintasi wilayah asal peserta." />
	</div>

	<div class="pasang atas">
		<Panel title="Peta Jabatan dan CPNS 2026" hint="Peta Jabatan 203/KEP/B2/2026 masih perlu dicocokkan dengan 3.773 ASN K/0. Lokasi CPNS SSCASN hingga unit kerja provinsi.">
			{#snippet action()}<span class="tanda">Konteks</span>{/snippet}
			<div class="keterangan">{cakupanProvinsi}</div>
			<PlainTable columns={kolomFormasi} rows={formasiData.rows} totalRows={formasiData.totalRows} />
			<div class="keterangan">Formasi CPNS 2026 belum diperhitungkan sebagai pengurang angka kekurangan menurut Peta Jabatan.</div>
			<div class="keterangan">Peta Jabatan 2026 · SSCASN 28 Des 2026</div>
		</Panel>

		<Panel title="Domisili dan wilayah tugas" hint="Alamat K/0 dibandingkan dengan wilayah tugas; alamat tercatat bisa berbeda dari domisili kini.">
			{#if !domisili.length}
				<div class="chart-kosong" style="height:230px">Data domisili tidak tersedia</div>
			{:else}
				<EChart option={opsiDomisili} height={230} ariaLabel="Domisili dan wilayah tugas" />
			{/if}
			<div class="keterangan">{cakupanDomisili}</div>
		</Panel>
	</div>

	<div class="pasang setara">
		<Panel title="Formasi CPNS menurut kategori" hint="Formasi CPNS 2026 belum masuk hitungan ASN K/0. Kolom CPNS pada tabel provinsi hanya PKB/PLKB.">
			<div class="keterangan">{cakupanProvinsi}</div>
			<PlainTable columns={kolomCpns} rows={cpnsData.rows} totalRows={cpnsData.totalRows} />
			<div class="keterangan">{cpnsData.dasar}</div>
		</Panel>

		<Panel title="Domisili dan capaian KB" hint="Ringkasan memakai kecamatan dalam analisis domisili. Buka model Sulawesi untuk estimasi hubungan.">
			{#if capaianRingkas}
				<PlainTable columns={kolomRingkasModel} rows={capaianRingkas.rows} />
				<div class="keterangan">Cakupan ringkasan wilayah · {angka(capaianRingkas.n)} dari {angka(capaianRingkas.totalLok)} kecamatan terpilih dengan analisis domisili.</div>
			{:else}
				<div class="kosong"><i class="bi bi-info-circle"></i><span>Wilayah terpilih tidak tercakup dalam analisis domisili.</span></div>
			{/if}
			<details class="rincian-model">
				<summary>Model hubungan domisili dan capaian KB · Sulawesi</summary>
				<div class="keterangan">{angka(modelData.n)} kecamatan dengan minimal dua ASN · {angka(modelData.kluster)} kabupaten/kota</div>
				<div class="keterangan">Koefisien: perubahan capaian per +10 poin persentase ASN beralamat di kecamatan tugas.</div>
				<PlainTable columns={kolomModel} rows={modelData.rows} />
				<div class="keterangan">Penggunaan KB modern dan unmet need dinyatakan dalam poin persentase.</div>
				<div class="keterangan">Model membandingkan kecamatan dalam kabupaten/kota yang sama; hubungan bukan sebab-akibat. Interval kepercayaan gabungan kabupaten/kota se-Sulawesi.</div>
			</details>
		</Panel>
	</div>

	<Panel
		title="KB baru menurut beban petugas"
		hint="Beban dihitung dalam desa per FTE (ASN dan Non-ASN) mengikuti filter wilayah; analisis AGV mencakup 1.026 kecamatan Sulawesi."
		cls="analisis-beban penuh"
	>
		<div class="legenda legenda-beban">
			<span><i style="background:{WARNA_ZONA.Optimal}"></i>Optimal (1–3 desa)</span>
			<span><i style="background:{WARNA_ZONA.Jenuh}"></i>Jenuh (≤1 desa)</span>
			<span><i style="background:{WARNA_ZONA.Kritis}"></i>Kritis (&gt;3 desa atau belum ada catatan petugas di K/0)</span>
		</div>
		{#if !bebanData.length}
			<div class="chart-kosong" style="height:290px">Data beban petugas tidak tersedia untuk wilayah ini</div>
		{:else}
			<EChart option={opsiBeban} height={290} ariaLabel="KB baru menurut beban petugas" />
		{/if}
		<div class="keterangan">1 FTE = satu petugas penuh waktu; desa binaan dibagi menurut waktu tugas.</div>
		<div class="policy-box">
			<p>Di seluruh Sulawesi, KB baru per 1.000 PUS pada kelompok &gt;6 desa per FTE 39,5% lebih rendah daripada kelompok &gt;2–3 desa per FTE (102,5 vs 169,4). Perbandingan tetap mengacu pada seluruh Sulawesi saat filter berubah.</p>
			<p>Di wilayah kekurangan petugas, tambahan 1 FTE per 1.000 PUS berkaitan dengan kenaikan KB baru 27,9 dan MKJP 2,1 poin (p=0,037).</p>
			<p><strong>Implikasi kebijakan untuk Sulawesi.</strong> Batas yang disarankan 3 desa dan 667–800 PUS per petugas; jangan menambah formasi di 106 kecamatan yang sudah kelebihan petugas.</p>
		</div>
	</Panel>
</div>
