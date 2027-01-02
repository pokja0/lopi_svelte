<script>
	import { app } from '../state.svelte';
	import {
		LABEL_FORMASI, LABEL_ASN, LINGKUP_NAMA, JALUR, PIHAK, angka, persen, saring,
		colSumsKurang, judul, ringkas, keputusan, urutSisa, pensiunKumulatif
	} from '../engine';
	import {
		WARNA, TINGKAT, PILIHAN_TINGKAT, MODE_SIMULASI, LABEL_TERATASI, PESAN_VERIFIKASI,
		PESAN_TANPA_USULAN, formatId, unduhCsv
	} from '../ui';
	import Panel from '../components/Panel.svelte';
	import Kpi from '../components/Kpi.svelte';
	import EChart from '../components/EChart.svelte';
	import PlainTable from '../components/PlainTable.svelte';
	import DataTable from '../components/DataTable.svelte';

	const tooltipDasar = (trigger = 'axis') => ({
		trigger,
		confine: true,
		backgroundColor: WARNA.tinta,
		borderWidth: 0,
		textStyle: { color: '#fff', fontSize: 13.5, fontFamily: 'Rubik, sans-serif' },
		valueFormatter: (v) => formatId(Number(v)),
		axisPointer: { type: 'line', lineStyle: { color: WARNA.abu, type: 'dashed' } }
	});
	const teksChart = { fontFamily: 'Rubik, Arial', color: WARNA.redup, fontSize: 13 };

	let divergenView = $state('grafik');
	let modeLebih = $state('sisa');
	let divergenLevel = $state('kec');
	let sankeyView = $state('sankey');
	let sankeyLevel = $state('prov');

	const d = $derived(app.hasil);
	const kosongVerifikasi = $derived(app.data !== null && d.length === 0);
	const jumlah = (rows, key) => rows.reduce((s, r) => s + (Number(r[key]) || 0), 0);

	// --- Kartu keputusan ---
	const ring = $derived({
		pasca: jumlah(d, 'pasca'),
		sisa: jumlah(d, 'sisa'),
		alih: jumlah(d, 'alih'),
		nSisa: d.filter((r) => r.sisa > 0).length
	});

	// --- Grafik lingkup pemindahan ---
	const nilaiLingkup = $derived(
		app.semua ? app.semua.map((m) => jumlah(saring(m.d, app.w), 'sisa')) : [0, 0, 0, 0]
	);
	const opsiBanding = $derived.by(() => {
		const n = nilaiLingkup;
		const aktif = app.lingkup;
		return {
			animation: true, animationDuration: 520, animationDurationUpdate: 360, animationEasing: 'cubicOut', animationEasingUpdate: 'cubicOut',
			textStyle: teksChart,
			aria: { enabled: true },
			tooltip: tooltipDasar('axis'),
			grid: { left: 163, right: 55, top: 6, bottom: 12 },
			yAxis: {
				type: 'category',
				data: [...LINGKUP_NAMA],
				inverse: true,
				axisLabel: {
					color: WARNA.tinta,
					interval: 0,
					margin: 12,
					fontSize: 13,
					formatter: (v, i) => (i === aktif ? `{aktif|${v}}` : v),
					rich: { aktif: { color: WARNA.biru, fontWeight: 600, fontFamily: 'Rubik', fontSize: 13 } }
				},
				axisTick: { show: false },
				axisLine: { show: false }
			},
			xAxis: { type: 'value', show: false, min: 0, max: Math.max(1, ...n) },
			series: [
				{
					name: LABEL_FORMASI.sisa,
					type: 'bar',
					barMaxWidth: 20,
					showBackground: true,
					backgroundStyle: { color: WARNA.latar, borderRadius: [0, 5, 5, 0] },
					data: n.map((v, i) => ({
						value: v,
						itemStyle: { color: i === aktif ? WARNA.biru : WARNA.abu, borderRadius: [0, 5, 5, 0] }
					})),
					label: {
						show: true,
						position: 'right',
						distance: 8,
						color: WARNA.tinta,
						fontWeight: 500,
						formatter: (p) => formatId(p.value)
					}
				}
			]
		};
	});

	// --- Tren tahunan ---
	const opsiTren = $derived.by(() => {
		if (!app.model || !d.length) return null;
		const kodeSet = new Set(d.map((r) => r.kode));
		const nilai = colSumsKurang(app.model, kodeSet);
		const kat = app.periode >= 2027 ? [2026, ...Array.from({ length: app.periode - 2026 }, (_, i) => 2027 + i)].map(String) : ['2026'];
		const acuan = nilai.map(() => nilai[0]);
		return {
			animation: true, animationDuration: 520, animationDurationUpdate: 360, animationEasing: 'cubicOut', animationEasingUpdate: 'cubicOut',
			textStyle: teksChart,
			aria: { enabled: true },
			tooltip: tooltipDasar('axis'),
			legend: { show: false },
			grid: { left: 50, right: 25, bottom: 34, top: 28 },
			xAxis: {
				type: 'category',
				data: kat,
				boundaryGap: true,
				axisLabel: { color: WARNA.tinta, interval: 0, margin: 12 },
				axisTick: { show: false },
				axisLine: { show: false }
			},
			yAxis: {
				type: 'value',
				min: 0,
				minInterval: 1,
				splitNumber: 4,
				axisLabel: { color: WARNA.redup, margin: 12, formatter: (v) => formatId(v) },
				splitLine: { lineStyle: { color: WARNA.garis, type: 'dashed' } }
			},
			series: [
				{
					name: LINGKUP_NAMA[0],
					type: 'line',
					data: acuan,
					symbol: 'none',
					lineStyle: { type: 'dashed', color: '#91A8CA', width: 2 },
					itemStyle: { color: WARNA.abu }
				},
				{
					name: LABEL_FORMASI.sisa,
					type: 'line',
					data: nilai,
					symbol: 'circle',
					symbolSize: 9,
					itemStyle: { color: WARNA.biru, borderWidth: 2, borderColor: '#fff' },
					lineStyle: { width: 3, color: WARNA.biru },
					areaStyle: {
						color: {
							type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
							colorStops: [
								{ offset: 0, color: 'rgba(21,90,232,.29)' },
								{ offset: 1, color: 'rgba(21,90,232,.015)' }
							]
						}
					},
					label: {
						show: true,
						color: WARNA.tua,
						position: 'top',
						fontWeight: 550,
						fontSize: 12.5,
						backgroundColor: 'rgba(255,255,255,.9)',
						padding: [1, 2],
						formatter: (p) => formatId(p.value)
					}
				}
			]
		};
	});

	// --- Divergen ---
	const satuan = $derived({ prov: 'provinsi', kab: 'kabupaten/kota', kec: 'kecamatan' }[divergenLevel]);
	const dataDivergen = $derived.by(() => {
		if (!d.length) return null;
		const mode = modeLebih;
		const level = divergenLevel;
		const label = mode === 'awal' ? 'Sebelum simulasi (K/0 2026)' : 'Sesudah simulasi (pensiun dan rekomendasi penempatan ASN)';
		const z = d.map((r) => ({
			...r,
			kurang: mode === 'awal' ? r.awal : r.sisa,
			lebih: mode === 'awal' ? Math.max(0, r.asn - r.perlu) : r.lebih_akhir
		}));
		let zz;
		if (level === 'prov') {
			const m = new Map();
			for (const r of z) {
				let o = m.get(r.prov);
				if (!o) {
					o = { key: r.prov, nama: judul(r.prov), sub: '', chart_name: judul(r.prov), tabel_name: judul(r.prov), kurang: 0, lebih: 0, perlu: 0, asn: 0, akhir: 0, awal: 0, n_kec: 0 };
					m.set(r.prov, o);
				}
				o.kurang += r.kurang; o.lebih += r.lebih; o.perlu += r.perlu; o.asn += r.asn; o.akhir += r.akhir; o.awal += r.awal; o.n_kec += 1;
			}
			zz = [...m.values()].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
		} else if (level === 'kab') {
			const m = new Map();
			for (const r of z) {
				const key = `${r.prov}\u0000${r.kab}`;
				let o = m.get(key);
				if (!o) {
					o = { key, prov: r.prov, kab: r.kab, nama: judul(r.kab), sub: judul(r.prov), chart_name: judul(r.kab), tabel_name: `${judul(r.kab)} · ${judul(r.prov)}`, kurang: 0, lebih: 0, perlu: 0, asn: 0, akhir: 0, awal: 0, n_kec: 0 };
					m.set(key, o);
				}
				o.kurang += r.kurang; o.lebih += r.lebih; o.perlu += r.perlu; o.asn += r.asn; o.akhir += r.akhir; o.awal += r.awal; o.n_kec += 1;
			}
			zz = [...m.values()].sort((a, b) => (a.prov !== b.prov ? (a.prov < b.prov ? -1 : 1) : a.kab < b.kab ? -1 : a.kab > b.kab ? 1 : 0));
		} else {
			zz = z
				.map((r) => ({
					...r,
					key: r.kode,
					nama: judul(r.kec),
					sub: `${judul(r.kab)} · ${judul(r.prov)}`,
					chart_name: `${judul(r.kec)} · ${judul(r.kab)}`,
					tabel_name: `${judul(r.kec)} · ${judul(r.kab)}`,
					n_kec: 1
				}))
				.sort((a, b) =>
					a.prov !== b.prov ? (a.prov < b.prov ? -1 : 1) :
					a.kab !== b.kab ? (a.kab < b.kab ? -1 : 1) :
					a.kec < b.kec ? -1 : a.kec > b.kec ? 1 : 0
				);
		}
		const kurang = zz.filter((r) => r.kurang > 0).sort((a, b) => (b.kurang - a.kurang) || (b.awal - a.awal) || a.chart_name.localeCompare(b.chart_name, 'id')).slice(0, 8);
		const lebih = zz.filter((r) => r.lebih > 0).sort((a, b) => (b.lebih - a.lebih) || (b.asn - a.asn) || a.chart_name.localeCompare(b.chart_name, 'id')).slice(0, 8);
		const tabel = zz.map((r) => ({
			wilayah: r.tabel_name,
			kurang: Math.round(r.kurang),
			lebih: Math.round(r.lebih),
			perlu: Math.round(r.perlu),
			asn: Math.round(r.asn),
			akhir: Math.round(r.akhir)
		}));
		return {
			kurang, lebih, label, mode, level,
			nama_tingkat: TINGKAT[level],
			total_kurang: zz.reduce((s, r) => s + r.kurang, 0),
			n_kurang: zz.filter((r) => r.kurang > 0).length,
			total_lebih: zz.reduce((s, r) => s + r.lebih, 0),
			n_lebih: zz.filter((r) => r.lebih > 0).length,
			tabel
		};
	});
	const opsiDivergen = $derived.by(() => {
		const x = dataDivergen;
		if (!x || (!x.kurang.length && !x.lebih.length)) return null;
		const buat = (z, arah) =>
			z.map((r) => {
				const nilai = arah === 'kurang' ? -r.kurang : r.lebih;
				const baris = arah === 'kurang'
					? `${LABEL_FORMASI[x.mode]}: ${angka(r.kurang)} ASN`
					: `${LABEL_ASN.lebih}: ${angka(r.lebih)} ASN`;
				const tip = `<b>${r.nama}</b>${r.sub ? `<br>${r.sub}` : ''}<br>${baris}<br>Kebutuhan minimum: ${angka(r.perlu)} · ASN tercatat: ${angka(r.asn)}${x.mode === 'sisa' ? ` · ${LABEL_ASN.akhir}: ${angka(r.akhir)}` : ''}${x.level !== 'kec' ? ` · ${angka(r.n_kec)} kecamatan` : ''}`;
				return {
					name: r.chart_name,
					value: nilai,
					label: {
						show: true,
						position: arah === 'kurang' ? 'left' : 'right',
						color: WARNA.tinta,
						fontSize: 12.5,
						fontWeight: 500,
						formatter: (p) => formatId(Math.abs(Number(p.value)))
					},
					itemStyle: {
						color: arah === 'kurang' ? '#B42318' : WARNA.hijau,
						borderRadius: arah === 'kurang' ? [4, 0, 0, 4] : [0, 4, 4, 0]
					},
					tip
				};
			});
		const items = [...buat(x.kurang, 'kurang'), ...buat(x.lebih, 'lebih')];
		const nama = items.map((z) => z.name);
		const maks = Math.max(x.kurang.reduce((s, r) => Math.max(s, r.kurang), 0), x.lebih.reduce((s, r) => Math.max(s, r.lebih), 0), 1);
		const langkah = maks <= 4 ? 2 : maks <= 12 ? 5 : maks <= 40 ? 10 : maks <= 100 ? 20 : 50;
		const batas = Math.ceil((maks * 1.15) / langkah) * langkah;
		return {
			animation: true, animationDuration: 520, animationDurationUpdate: 360, animationEasing: 'cubicOut', animationEasingUpdate: 'cubicOut',
			textStyle: teksChart,
			aria: { enabled: true },
			grid: { left: 232, right: 38, top: 8, bottom: 32 },
			yAxis: {
				type: 'category', data: nama, inverse: true,
				axisLabel: { color: WARNA.tinta, interval: 0, margin: 8, width: 210, overflow: 'break', fontSize: 12.5 },
				axisTick: { show: false }, axisLine: { show: false }
			},
			xAxis: {
				type: 'value', min: -batas, max: batas, interval: langkah,
				axisLabel: { color: WARNA.redup, margin: 10, fontSize: 12.5, formatter: (v) => formatId(Math.abs(v)) },
				axisLine: { show: false }, axisTick: { show: false },
				splitLine: { lineStyle: { color: WARNA.garis } }
			},
			tooltip: {
				trigger: 'item', confine: true, backgroundColor: WARNA.tinta, borderWidth: 0,
				textStyle: { color: '#fff', fontSize: 14, fontFamily: 'Rubik, sans-serif' },
				formatter: (p) => p.data.tip
			},
			series: [{ name: 'ASN', type: 'bar', barMaxWidth: 18, data: items }]
		};
	});
	const kolomDivergen = $derived([
		{ key: 'wilayah', label: 'Wilayah' },
		{ key: 'kurang', label: LABEL_FORMASI[modeLebih], align: 'right' },
		{ key: 'lebih', label: LABEL_ASN.lebih, align: 'right' },
		{ key: 'perlu', label: 'Kebutuhan minimum', align: 'right' },
		{ key: 'asn', label: 'ASN tercatat', align: 'right' },
		...(modeLebih === 'sisa' ? [{ key: 'akhir', label: LABEL_ASN.akhir, align: 'right' }] : [])
	]);

	function unduhDivergen() {
		if (!dataDivergen) return;
		const kolom = [
			...kolomDivergen.map((c) => ({ key: c.key, label: c.label })),
			{ key: 'Tahun_akhir', label: 'Tahun_akhir' },
			{ key: 'Ambang_PUS', label: 'Ambang_PUS' },
			{ key: 'Ambang_desa', label: 'Ambang_desa' },
			{ key: 'Lingkup', label: 'Lingkup' },
			{ key: 'Mode', label: 'Mode' }
		];
		const rows = dataDivergen.tabel.map((r) => ({
			...r,
			Tahun_akhir: app.periode,
			Ambang_PUS: app.pus,
			Ambang_desa: app.desa,
			Lingkup: LINGKUP_NAMA[app.lingkup],
			Mode: dataDivergen.mode === 'awal' ? 'Sebelum simulasi' : 'Sesudah simulasi'
		}));
		unduhCsv(
			`kekurangan_kelebihan_${divergenLevel}_${dataDivergen.mode}_${app.periode}_${app.pus}_${app.desa}_lingkup${app.lingkup}.csv`,
			kolom,
			rows
		);
	}

	// --- Sankey ---
	const dataSankey = $derived.by(() => {
		if (!app.model || !d.length) return null;
		const model = app.model;
		const kodeSet = new Set(d.map((r) => r.kode));
		const ids = new Set();
		model.d.forEach((r, i) => { if (kodeSet.has(r.kode)) ids.add(i); });
		const a = model.arus.filter((x) => ids.has(x.asal) || ids.has(x.tujuan));
		if (!a.length) return null;
		const level = sankeyLevel;
		const keyAsal = (r) => level === 'prov' ? r.prov : level === 'kab' ? `${r.prov}|${r.kab}` : `${r.prov}|${r.kab}|${r.kec}`;
		const keyTujuan = keyAsal;
		const lblAsal = (r) => level === 'prov' ? judul(r.prov) : level === 'kab' ? judul(r.kab) : `${judul(r.kec)} · ${judul(r.kab)}`;
		const lblTujuan = lblAsal;
		const map = new Map();
		const mapTabel = new Map();
		for (const f of a) {
			const ra = model.d[f.asal];
			const rt = model.d[f.tujuan];
			const asal = lblAsal(ra);
			const tujuan = lblTujuan(rt);
			const asal_key = keyAsal(ra);
			const tujuan_key = keyTujuan(rt);
			const key = `${asal_key}\u0000${tujuan_key}\u0000${asal}\u0000${tujuan}`;
			let row = map.get(key);
			if (!row) {
				row = { asn: 0, asal, tujuan, asal_key, tujuan_key, from: `Asal · ${asal}`, to: `Tujuan · ${tujuan}` };
				map.set(key, row);
			}
			row.asn += 1;
			const keyTabel = `${asal_key}\u0000${tujuan_key}\u0000${f.tahap}`;
			let baris = mapTabel.get(keyTabel);
			if (!baris) {
				baris = {
					tahun: app.periode, prov_asal: judul(ra.prov), asal,
					prov_tujuan: judul(rt.prov), tujuan, asn: 0,
					jalur: JALUR[f.tahap - 1], koordinasi: PIHAK[f.tahap - 1],
					asal_key, tujuan_key, tahap: f.tahap
				};
				mapTabel.set(keyTabel, baris);
			}
			baris.asn += 1;
		}
		const x = [...map.values()].sort((p, q) =>
			p.asal_key !== q.asal_key ? (p.asal_key < q.asal_key ? -1 : 1) :
			p.tujuan_key < q.tujuan_key ? -1 : p.tujuan_key > q.tujuan_key ? 1 : 0
		);
		const tabel = [...mapTabel.values()].sort((p, q) =>
			p.asal_key !== q.asal_key ? (p.asal_key < q.asal_key ? -1 : 1) :
			p.tujuan_key !== q.tujuan_key ? (p.tujuan_key < q.tujuan_key ? -1 : 1) :
			p.tahap - q.tahap
		);
		const asalUnik = [...new Map(x.map((r) => [r.asal_key, r.from])).entries()].sort((p, q) => (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0));
		const tujuanUnik = [...new Map(x.map((r) => [r.tujuan_key, r.to])).entries()].sort((p, q) => (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0));
		const lv = level;
		const kiriKanan = lv === 'prov' ? 220 : lv === 'kab' ? 230 : 300;
		const gap = lv === 'prov' ? 14 : lv === 'kab' ? 9 : 6;
		const fs = lv === 'prov' ? 12.5 : 11.5;
		const nodeGap = gap;
		const lh = Math.ceil(fs * 1.3);
		const nodes = [
			...asalUnik.map(([, nm]) => ({
				name: nm,
				itemStyle: { color: WARNA.biru },
				label: { position: 'left', color: WARNA.tinta, fontSize: fs, fontFamily: 'Rubik, Arial', width: kiriKanan - 16, overflow: 'break', lineHeight: lh }
			})),
			...tujuanUnik.map(([, nm]) => ({
				name: nm,
				itemStyle: { color: WARNA.emas },
				label: { position: 'right', color: WARNA.tinta, fontSize: fs, fontFamily: 'Rubik, Arial', width: kiriKanan - 16, overflow: 'break', lineHeight: lh }
			}))
		];
		const links = x.map((r) => ({ source: r.from, target: r.to, value: r.asn }));
		const nNode = Math.max(asalUnik.length, tujuanUnik.length, 1);
		const tinggi = Math.max(480, 30 + nNode * (nodeGap + lh + 8));
		return {
			level, nama_tingkat: TINGKAT[level], nodes, links,
			asn: x.reduce((s, r) => s + r.asn, 0),
			total: model.arus.length,
			n_link: x.length,
			tabel,
			tinggi, kiriKanan, nodeGap, fs
		};
	});
	const opsiSankey = $derived.by(() => {
		const x = dataSankey;
		if (!x) return null;
		const lv = x.level;
		return {
			animation: true, animationDuration: 520, animationDurationUpdate: 360, animationEasing: 'cubicOut', animationEasingUpdate: 'cubicOut',
			textStyle: teksChart,
			aria: { enabled: true },
			tooltip: {
				trigger: 'item', confine: true, backgroundColor: WARNA.tinta, borderWidth: 0,
				textStyle: { color: '#fff', fontSize: 13.5, fontFamily: 'Rubik, sans-serif' },
				formatter: (p) =>
					p.dataType === 'edge'
						? `${p.data.source} → ${p.data.target}<br>${formatId(p.value)} ASN`
						: `${p.name}<br>${formatId(p.value ?? 0)} ASN`
			},
			series: [
				{
					type: 'sankey',
					left: x.kiriKanan, right: x.kiriKanan, top: 15, bottom: 15,
					nodeWidth: lv === 'prov' ? 16 : 14,
					nodeGap: x.nodeGap,
					layoutIterations: 0,
					orient: 'horizontal',
					data: x.nodes,
					links: x.links,
					lineStyle: { color: 'gradient', curveness: 0.5, opacity: 0.38 },
					itemStyle: { borderWidth: 0 },
					label: {
						color: WARNA.tinta, fontSize: x.fs, fontFamily: 'Rubik, Arial',
						formatter: (p) => `${p.name} (${formatId(p.value ?? 0)})`
					},
					edgeLabel: { show: false },
					emphasis: {
						focus: 'adjacency',
						lineStyle: { opacity: 0.7 },
						edgeLabel: { show: true, color: WARNA.tinta, fontSize: 11.5, formatter: (p) => formatId(p.value) }
					}
				}
			]
		};
	});
	const kolomSankey = $derived([
		{ key: 'tahun', label: 'Hingga tahun' },
		...(sankeyLevel !== 'prov' ? [{ key: 'prov_asal', label: 'Provinsi asal' }] : []),
		{ key: 'asal', label: 'Asal' },
		...(sankeyLevel !== 'prov' ? [{ key: 'prov_tujuan', label: 'Provinsi tujuan' }] : []),
		{ key: 'tujuan', label: 'Tujuan' },
		{ key: 'asn', label: 'ASN', align: 'right' },
		{ key: 'jalur', label: 'Jalur' },
		{ key: 'koordinasi', label: 'Koordinasi' }
	]);

	function unduhArus() {
		if (!dataSankey) return;
		const kolom = kolomSankey.map((c) => ({ key: c.key, label: c.label }));
		unduhCsv(
			`pemindahan_asn_${sankeyLevel}_${app.periode}_${app.pus}_${app.desa}_lingkup${app.lingkup}.csv`,
			kolom,
			dataSankey.tabel
		);
	}

	// --- Lembar Keputusan (rekap dan rincian wilayah) ---
	let keputusanJenis = $state('kab');
	let keputusanCari = $state('');
	let keputusanHalaman = $state(1);
	let keputusanFilterKey = null;
	let keputusanResetTerakhir = app.resetToken;

	const keputusanKolomProv = [
		'Provinsi', 'ASN tercatat', 'Kebutuhan minimum', 'Pensiun s.d. tahun',
		LABEL_FORMASI.alih, LABEL_FORMASI.masuk, 'Kekurangan awal', 'Kekurangan setelah pensiun', 'Sisa kekurangan'
	];
	const keputusanKolomKab = [
		'Provinsi', 'Kabupaten/kota', 'ASN tercatat', 'Kebutuhan minimum', 'Pensiun s.d. tahun',
		LABEL_FORMASI.alih, LABEL_FORMASI.masuk, 'Kekurangan awal', 'Kekurangan setelah pensiun', 'Sisa kekurangan'
	];
	const keputusanKolomKec = [
		'Provinsi', 'Kabupaten/kota', 'Kecamatan', 'ASN tercatat', 'Kebutuhan minimum', 'Pensiun s.d. tahun',
		LABEL_FORMASI.alih, LABEL_FORMASI.masuk, 'Kekurangan awal', 'Kekurangan setelah pensiun', 'Sisa kekurangan', 'Verifikasi'
	];
	const keputusanKolomCek = ['Provinsi', 'Kabupaten/kota', 'Kecamatan', 'Keterangan'];

	const keputusanDaftar = $derived.by(() => {
		if (!app.data || !app.model) return [];
		const w2 = { prov: app.w.prov, kab: app.w.kab };
		if (keputusanJenis === 'prov') {
			const x = ringkas(saring(app.model.d, { prov: app.w.prov }), ['prov'])
				.sort((a, b) => (b.sisa - a.sisa) || (b.awal - a.awal));
			return keputusan(x);
		}
		if (keputusanJenis === 'kab') {
			const x = ringkas(saring(app.model.d, w2), ['prov', 'kab'])
				.sort((a, b) => (b.sisa - a.sisa) || (b.awal - a.awal));
			return keputusan(x);
		}
		if (keputusanJenis === 'kec') {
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

	const keputusanNamaTampilan = $derived(
		{ kab: 'Rekap kabupaten/kota', prov: 'Rincian Provinsi', kec: 'Rincian kecamatan', cek: 'Perlu verifikasi' }[keputusanJenis]
	);

	const keputusanDaftarCari = $derived.by(() => {
		const q = keputusanCari.trim().toLowerCase();
		if (!q) return keputusanDaftar;
		const fields = ['Provinsi', 'Kabupaten/kota', 'Kecamatan'].filter(
			(f) => keputusanDaftar.length && f in keputusanDaftar[0]
		);
		if (!fields.length) return keputusanDaftar;
		return keputusanDaftar.filter((r) => fields.some((f) => String(r[f] ?? '').toLowerCase().includes(q)));
	});

	$effect(() => {
		const kunci = `${app.w.prov}|${app.w.kab}|${app.w.kode}`;
		if (kunci !== keputusanFilterKey) {
			keputusanFilterKey = kunci;
			keputusanCari = '';
			keputusanHalaman = 1;
			keputusanJenis = app.w.kode !== '*' || app.w.kab !== '*' ? 'kec' : 'kab';
		}
	});

	$effect(() => {
		const t = app.resetToken;
		if (t !== keputusanResetTerakhir) {
			keputusanResetTerakhir = t;
			keputusanJenis = app.w.kode !== '*' || app.w.kab !== '*' ? 'kec' : 'kab';
			keputusanCari = '';
			keputusanHalaman = 1;
		}
	});

	$effect(() => {
		keputusanDaftarCari;
		keputusanHalaman = 1;
	});

	const keputusanPerHal = 10;
	const keputusanAkhir = $derived(Math.max(1, Math.ceil(keputusanDaftarCari.length / keputusanPerHal)));
	const keputusanHal = $derived(Math.min(keputusanHalaman, keputusanAkhir));
	const keputusanPotongan = $derived(
		keputusanDaftarCari.slice((keputusanHal - 1) * keputusanPerHal, (keputusanHal - 1) * keputusanPerHal + keputusanPerHal)
	);

	const keputusanKolomTabel = $derived.by(() => {
		const labels = keputusanJenis === 'prov' ? keputusanKolomProv
			: keputusanJenis === 'kab' ? keputusanKolomKab
			: keputusanJenis === 'kec' ? keputusanKolomKec : keputusanKolomCek;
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

	function unduhKeputusan() {
		const kolom = [
			...keputusanKolomTabel.map((c) => ({ key: c.key, label: c.label })),
			{ key: 'Tahun_akhir', label: 'Tahun_akhir' },
			{ key: 'Ambang_PUS', label: 'Ambang_PUS' },
			{ key: 'Ambang_desa', label: 'Ambang_desa' },
			{ key: 'Lingkup', label: 'Lingkup' }
		];
		const rows = keputusanDaftarCari.map((r) => ({
			...r,
			Tahun_akhir: app.periode,
			Ambang_PUS: app.pus,
			Ambang_desa: app.desa,
			Lingkup: LINGKUP_NAMA[app.lingkup]
		}));
		unduhCsv(`pemindahan_asn_${keputusanJenis}_${app.periode}_${app.pus}_${app.desa}_lingkup${app.lingkup}.csv`, kolom, rows);
	}
</script>

<div class="menu-pane">
	{#if kosongVerifikasi}
		<div class="kosong"><i class="bi bi-info-circle"></i><span>{PESAN_VERIFIKASI}</span></div>
	{:else}
		<div class="keputusan-utama">
			<div class="keputusan-inti tone-jingga">
				<div class="keputusan-eyebrow">Rekomendasi · {LINGKUP_NAMA[app.lingkup]}</div>
				<div class="keputusan-label">{LABEL_FORMASI.sisa}</div>
				<div class="keputusan-nilai {ring.sisa === 0 ? 'nilai-terpenuhi' : ''}">{ring.sisa === 0 ? 'Terpenuhi' : angka(ring.sisa)}</div>
				<div class="keputusan-sub">
					{#if ring.sisa > 0}
						{angka(ring.nSisa)} kecamatan memerlukan pemenuhan ASN pada lingkup ini
					{:else}
						Tidak ada kecamatan yang masih kekurangan setelah rekomendasi penempatan ASN
					{/if}
				</div>
			</div>
			<div class="keputusan-pendukung">
				<div class="kumpulan keputusan-tiga">
					<Kpi label={LABEL_FORMASI.pasca} value={angka(ring.pasca)} sub="dasar pertimbangan penempatan" icon="bi-people" tone="biru" hint="Kebutuhan minimum dikurangi ASN yang tersisa setelah pensiun sampai tahun terpilih, sebelum rekomendasi penempatan ASN." />
					<Kpi label={LABEL_FORMASI.alih} value={angka(ring.alih)} sub="sesuai lingkup pemindahan" icon="bi-arrow-left-right" tone="emas" hint="Rekomendasi penempatan ASN aktif yang dapat dipindahkan dari kecamatan yang setelah dikurangi pensiun masih berlebih ke kecamatan yang kekurangan sesuai lingkup terpilih." />
					<Kpi label={LABEL_TERATASI} value={persen(ring.pasca - ring.sisa, ring.pasca)} sub="dari kekurangan setelah pensiun" icon="bi-graph-down-arrow" tone="hijau" hint="Persentase kekurangan setelah pensiun yang dapat dipenuhi dari ASN yang dapat diterima dari kecamatan lain; — bila kekurangan setelah pensiun nol." />
				</div>
			</div>
		</div>
	{/if}

	<div class="pasang atas">
		<Panel title="Sisa kekurangan menurut lingkup pemindahan" hint="Batang Tanpa pemindahan merupakan pembanding dasar. Pilih salah satu batang lingkup untuk mengganti lingkup; batang yang lebih pendek menunjukkan sisa kekurangan yang lebih kecil." cls="panel-banding">
			{#snippet action()}
				<span class="tanda">ASN</span>
			{/snippet}
			{#if kosongVerifikasi}
				<div class="chart-kosong" style="height:232px">Data memerlukan verifikasi</div>
			{:else}
				<div class="klik-baris">
					<EChart
						option={opsiBanding}
						height={232}
						ariaLabel="Sisa kekurangan menurut lingkup pemindahan"
						onZrClick={(ev, chart) => {
							const v = chart.convertFromPixel({ yAxisIndex: 0 }, ev.offsetY);
							if (v >= 1 && v <= 3) app.pilihLingkup(Math.round(v));
						}}
					/>
				</div>
			{/if}
		</Panel>

		<Panel title="Sisa kekurangan per tahun" hint="2026 menggambarkan kekurangan awal; garis putus-putus menunjukkan skenario tanpa pemindahan.">
			{#if kosongVerifikasi || !opsiTren}
				<div class="chart-kosong" style="height:201px">Data memerlukan verifikasi</div>
			{:else}
				<EChart option={opsiTren} height={201} ariaLabel="Sisa kekurangan per tahun" />
			{/if}
			<div class="legenda legenda-kunci">
				<span><i class="garis-putus"></i>{LINGKUP_NAMA[0]}</span>
				<span><i style="background:{WARNA.biru}"></i>Lingkup pemindahan terpilih</span>
			</div>
		</Panel>
	</div>

	<Panel
		title="Kekurangan dan kelebihan menurut wilayah"
		hint="Sebelum: kondisi K/0 2026. Sesudah: setelah pensiun dan rekomendasi penempatan ASN. Gunakan tabel lengkap untuk menetapkan prioritas wilayah."
		cls="penuh panel-divergen"
	>
		{#snippet action()}
			<div class="kendali-panel">
				<label class="kendali-mini">
					<span>Tampilan</span>
					<select bind:value={divergenView} aria-label="Tampilan divergen">
						<option value="grafik">Grafik</option>
						<option value="tabel">Tabel lengkap</option>
					</select>
				</label>
				<div class="segmen" role="radiogroup" aria-label="Mode simulasi">
					{#each MODE_SIMULASI as m}
						<label class={modeLebih === m.value ? 'aktif' : ''}>
							<input type="radio" name="mode-lebih" value={m.value} bind:group={modeLebih} />{m.label}
						</label>
					{/each}
				</div>
				<label class="kendali-mini">
					<span>Tingkat wilayah</span>
					<select bind:value={divergenLevel} aria-label="Tingkat wilayah divergen">
						{#each PILIHAN_TINGKAT as t}
							<option value={t.value}>{t.label}</option>
						{/each}
					</select>
				</label>
				{#if divergenView === 'tabel' && dataDivergen}
					<button type="button" class="btn unduh" onclick={unduhDivergen}>
						<i class="bi bi-download"></i> Unduh CSV
					</button>
				{/if}
			</div>
		{/snippet}

		{#if !dataDivergen}
			<div class="kosong"><i class="bi bi-info-circle"></i><span>{PESAN_VERIFIKASI}</span></div>
		{:else}
			{#if divergenView !== 'tabel'}
				<div class="legenda">
					<span><i style="background:#B42318"></i>{LABEL_FORMASI[dataDivergen.mode]}</span>
					<span><i style="background:{WARNA.hijau}"></i>{LABEL_ASN.lebih}</span>
				</div>
				{#if opsiDivergen}
					<EChart option={opsiDivergen} height={540} ariaLabel="Kekurangan dan kelebihan menurut wilayah" />
				{:else}
					<div class="chart-kosong" style="height:540px">Tidak terdapat kekurangan maupun kelebihan ASN pada cakupan ini</div>
				{/if}
			{/if}
			{#if divergenView === 'tabel'}
				<DataTable columns={kolomDivergen} rows={dataDivergen.tabel} pageSizeDefault={10} />
			{/if}
		{/if}
	</Panel>

	<Panel
		title="Rekomendasi asal dan tujuan penempatan ASN"
		hint="Lebar pita menunjukkan jumlah ASN aktif yang dapat dipindahkan dari wilayah asal ke wilayah tujuan sebagai bahan pertimbangan. Tabel lengkap memuat tahun, jalur, dan koordinasi sebagai dasar tindak lanjut."
		cls="penuh panel-sankey"
	>
		{#snippet action()}
			<div class="kendali-panel">
				<label class="kendali-mini">
					<span>Tampilan</span>
					<select bind:value={sankeyView} aria-label="Tampilan sankey">
						<option value="sankey">Sankey</option>
						<option value="tabel">Tabel lengkap</option>
					</select>
				</label>
				<label class="kendali-mini">
					<span>Tingkat wilayah</span>
					<select bind:value={sankeyLevel} aria-label="Tingkat wilayah sankey">
						{#each PILIHAN_TINGKAT as t}
							<option value={t.value}>{t.label}</option>
						{/each}
					</select>
				</label>
				{#if sankeyView === 'tabel' && dataSankey}
					<button type="button" class="btn unduh" onclick={unduhArus}>
						<i class="bi bi-download"></i> Unduh CSV
					</button>
				{/if}
			</div>
		{/snippet}

		{#if sankeyView !== 'tabel'}
			{#if dataSankey && opsiSankey}
				<div class="sankey-gulir">
					<EChart option={opsiSankey} height={dataSankey.tinggi} ariaLabel="Diagram Sankey rekomendasi asal dan tujuan penempatan ASN" />
				</div>
			{:else}
				<div class="chart-kosong" style="height:480px">Belum terdapat rekomendasi penempatan ASN pada cakupan ini</div>
			{/if}
		{/if}

		{#if sankeyView === 'tabel'}
			{#if dataSankey}
				<DataTable columns={kolomSankey} rows={dataSankey.tabel} pageSizeDefault={10} />
			{:else}
				<div class="keterangan">{PESAN_TANPA_USULAN}</div>
			{/if}
		{/if}
		<div class="cetak-saja">
			{#if dataSankey && dataSankey.tabel.length}
				<PlainTable columns={kolomSankey} rows={dataSankey.tabel} />
			{:else}
				<div class="keterangan">{PESAN_TANPA_USULAN}</div>
			{/if}
		</div>
	</Panel>

	<Panel
		title="Lembar Keputusan"
		hint="Rekap dan rincian keputusan penataan ASN per wilayah. Tampilan awal mengikuti tingkat wilayah yang dipilih; pilih Tampilan untuk melihat rekap kabupaten/kota, rincian provinsi, rincian kecamatan, atau perlu verifikasi. Unduhan CSV mengikuti tampilan dan pencarian aktif."
		cls="panel-keputusan"
	>
		{#snippet action()}
			<button type="button" class="btn unduh" onclick={unduhKeputusan}>
				<i class="bi bi-download"></i> Unduh CSV
			</button>
		{/snippet}

		<div class="kendali-tabel">
			<label class="kendali-mini">
				<span>Tampilan</span>
				<select bind:value={keputusanJenis} aria-label="Tampilan Lembar Keputusan">
					<option value="kec">Rincian kecamatan</option>
					<option value="kab">Rekap kabupaten/kota</option>
					<option value="prov">Rincian Provinsi</option>
					<option value="cek">Perlu verifikasi</option>
				</select>
			</label>
			<label class="kendali-mini">
				<span>Cari wilayah</span>
				<input type="search" placeholder="Nama wilayah" bind:value={keputusanCari} />
			</label>
			<div class="paginasi">
				<span>{angka(keputusanDaftarCari.length)} baris</span>
				<button type="button" class="btn-ikon" disabled={keputusanHal <= 1} onclick={() => (keputusanHalaman = keputusanHal - 1)} aria-label="Sebelumnya">
					<i class="bi bi-chevron-left"></i>
				</button>
				<span>{keputusanHal} / {keputusanAkhir}</span>
				<button type="button" class="btn-ikon" disabled={keputusanHal >= keputusanAkhir} onclick={() => (keputusanHalaman = keputusanHal + 1)} aria-label="Berikutnya">
					<i class="bi bi-chevron-right"></i>
				</button>
			</div>
		</div>

		<div class="tabel-layar">
			{#if !keputusanDaftarCari.length}
				<div class="kosong"><i class="bi bi-info-circle"></i><span>Tidak tersedia data untuk pilihan ini.</span></div>
			{:else}
				<PlainTable columns={keputusanKolomTabel} rows={keputusanPotongan} />
			{/if}
		</div>
		<div class="cetak-saja">
			<div class="keterangan">
				Tampilan: {keputusanNamaTampilan} · {angka(keputusanDaftar.length)} baris.
			</div>
			{#if keputusanDaftar.length}
				<PlainTable columns={keputusanKolomTabel} rows={keputusanDaftar} />
			{:else}
				<div class="kosong"><i class="bi bi-info-circle"></i><span>Tidak tersedia data untuk pilihan ini.</span></div>
			{/if}
		</div>
	</Panel>
</div>
