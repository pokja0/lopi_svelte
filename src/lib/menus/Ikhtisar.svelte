<script>
	import { app } from '../state.svelte';
	import {
		LABEL_FORMASI, LABEL_ASN, LINGKUP_NAMA, JALUR, PIHAK, angka, persen, ringkas, saring,
		colSumsKurang, judul
	} from '../engine';
	import {
		WARNA, TINGKAT, PILIHAN_TINGKAT, MODE_SIMULASI, LABEL_TERATASI, PESAN_VERIFIKASI,
		PESAN_TANPA_USULAN, formatId, unduhCsv
	} from '../ui';
	import Panel from '../components/Panel.svelte';
	import Kpi from '../components/Kpi.svelte';
	import EChart from '../components/EChart.svelte';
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
		awal: jumlah(d, 'awal'),
		pasca: jumlah(d, 'pasca'),
		sisa: jumlah(d, 'sisa'),
		masuk: jumlah(d, 'masuk'),
		pensiun: jumlah(d, 'pensiun'),
		alih: jumlah(d, 'alih'),
		lebihPasca: jumlah(d, 'lebih_pasca'),
		lebihAkhir: jumlah(d, 'lebih_akhir'),
		nAwal: d.filter((r) => r.awal > 0).length,
		nPasca: d.filter((r) => r.pasca > 0).length,
		nSisa: d.filter((r) => r.sisa > 0).length
	});
	const teratasi = $derived(ring.pasca > 0 ? (100 * (ring.pasca - ring.sisa)) / ring.pasca : null);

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

	// --- Tabel wilayah ---
	const kolWilayah = $derived(app.w.prov === '*' ? 'prov' : app.w.kab === '*' ? 'kab' : 'kec');
	const barisWilayah = $derived.by(() => {
		if (!d.length) return [];
		const x = ringkas(d, kolWilayah)
			.sort((a, b) => (b.sisa - a.sisa) || (b.awal - a.awal));
		return x.map((r) => ({
			wilayah: judul(String(r[kolWilayah])),
			awal: r.awal, pasca: r.pasca, masuk: r.masuk, sisa: r.sisa, perlu: r.perlu
		}));
	});
	const kolomWilayah = $derived([
		{ key: 'wilayah', label: TINGKAT[kolWilayah] },
		{ key: 'awal', label: LABEL_FORMASI.awal, align: 'right' },
		{ key: 'pasca', label: LABEL_FORMASI.pasca, align: 'right' },
		{ key: 'masuk', label: LABEL_FORMASI.masuk, align: 'right' },
		{ key: 'sisa', label: LABEL_FORMASI.sisa, align: 'right' },
		{ key: 'perlu', label: LABEL_FORMASI.perlu, align: 'right' }
	]);
	const totalWilayah = $derived({
		wilayah: 'Total',
		awal: barisWilayah.reduce((s, r) => s + r.awal, 0),
		pasca: barisWilayah.reduce((s, r) => s + r.pasca, 0),
		masuk: barisWilayah.reduce((s, r) => s + r.masuk, 0),
		sisa: barisWilayah.reduce((s, r) => s + r.sisa, 0),
		perlu: barisWilayah.reduce((s, r) => s + r.perlu, 0)
	});

	// --- Panel jalur pemindahan ---
	const jalur = $derived.by(() => {
		if (!app.model || !d.length) return { n: [0, 0, 0], lebih: 0, alih: 0, sisaLebih: 0 };
		const kodeSet = new Set(d.map((r) => r.kode));
		const n = [0, 0, 0];
		for (const a of app.model.arus) {
			if (kodeSet.has(app.model.d[a.asal].kode)) n[a.tahap - 1] += 1;
		}
		return { n, lebih: ring.lebihPasca, alih: ring.alih, sisaLebih: ring.lebihAkhir };
	});

	// --- Divergen ---
	const satuan = $derived({ prov: 'provinsi', kab: 'kabupaten/kota', kec: 'kecamatan' }[divergenLevel]);
	const dataDivergen = $derived.by(() => {
		if (!d.length) return null;
		const mode = modeLebih;
		const level = divergenLevel;
		const label = mode === 'awal' ? 'Sebelum simulasi (K/0 2026)' : 'Sesudah simulasi (pensiun dan pemindahan ASN)';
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
		{ key: 'tahun', label: 'Tahun' },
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
</script>

<div class="menu-pane">
	{#if kosongVerifikasi}
		<div class="kosong"><i class="bi bi-info-circle"></i><span>{PESAN_VERIFIKASI}</span></div>
	{:else}
		<div class="keputusan-utama">
			<div class="keputusan-inti tone-jingga">
				<div class="keputusan-eyebrow">Keputusan utama · {LINGKUP_NAMA[app.lingkup]}</div>
				<div class="keputusan-label">{LABEL_FORMASI.sisa}</div>
				<div class="keputusan-nilai">{angka(ring.sisa)}</div>
				<div class="keputusan-sub">{angka(ring.nSisa)} kecamatan masih kekurangan</div>
				<div class="keputusan-progres">
					<div class="keputusan-progres-isi" style="width:{teratasi === null ? 0 : Math.min(100, Math.max(0, teratasi))}%"></div>
				</div>
				<div class="keputusan-ket">
					Kekurangan yang teratasi <strong>{persen(ring.pasca - ring.sisa, ring.pasca)}</strong>
					{#if ring.pasca > 0} · {angka(ring.masuk)} dari {angka(ring.pasca)} ASN terpenuhi{:else} · Tidak ada kekurangan setelah pensiun{/if}
				</div>
			</div>
			<div class="keputusan-pendukung">
				<div class="keputusan-alur">
					<span>Kekurangan awal <strong>{angka(ring.awal)}</strong></span>
					<i class="bi bi-arrow-right"></i>
					<span>Setelah pensiun <strong>{angka(ring.pasca)}</strong></span>
					<i class="bi bi-arrow-right"></i>
					<span>Diterima dari kecamatan lain <strong>{angka(ring.masuk)}</strong></span>
					<i class="bi bi-arrow-right"></i>
					<span>Sisa kekurangan <strong>{angka(ring.sisa)}</strong></span>
				</div>
				<div class="kumpulan keputusan-tiga">
					<Kpi label={LABEL_FORMASI.pasca} value={angka(ring.pasca)} sub="{angka(ring.nPasca)} kecamatan" icon="bi-people" tone="biru" hint="Kebutuhan minimum dikurangi ASN yang tersisa setelah pensiun sampai tahun terpilih, sebelum pemindahan ASN." />
					<Kpi label={LABEL_FORMASI.alih} value={angka(ring.alih)} sub="dari {angka(ring.lebihPasca)} ASN berlebih setelah pensiun" icon="bi-arrow-left-right" tone="emas" hint="ASN aktif dari kecamatan yang setelah dikurangi pensiun masih berlebih, dipindahkan ke kecamatan yang kekurangan sesuai lingkup." />
					<Kpi label={LABEL_TERATASI} value={persen(ring.pasca - ring.sisa, ring.pasca)} sub={ring.pasca > 0 ? `${angka(ring.masuk)} dari ${angka(ring.pasca)} terpenuhi` : 'Tidak ada kekurangan setelah pensiun'} icon="bi-graph-down-arrow" tone="hijau" hint="Persentase kekurangan setelah pensiun yang dapat dipenuhi dari ASN yang diterima dari kecamatan lain; — bila kekurangan setelah pensiun nol." />
				</div>
			</div>
		</div>
	{/if}

	<div class="pasang atas">
		<Panel title="Sisa kekurangan menurut lingkup pemindahan" hint="Pilih batang untuk mengganti lingkup pemindahan. Batang lebih pendek berarti sisa kekurangan lebih kecil." cls="panel-banding">
			{#snippet action()}
				<span class="tanda">ASN</span>
			{/snippet}
			{#if kosongVerifikasi}
				<div class="chart-kosong" style="height:232px">Wilayah perlu verifikasi</div>
			{:else}
				<div class="klik-baris">
					<EChart
						option={opsiBanding}
						height={232}
						ariaLabel="Sisa kekurangan menurut lingkup pemindahan"
						onZrClick={(ev, chart) => {
							const v = chart.convertFromPixel({ yAxisIndex: 0 }, ev.offsetY);
							if (v >= 0 && v <= 3) app.pilihLingkup(Math.round(v));
						}}
					/>
				</div>
			{/if}
		</Panel>

		<Panel title="Sisa kekurangan per tahun" hint="2026 adalah kekurangan awal. Garis putus-putus: sisa kekurangan setelah pensiun tanpa pemindahan ASN. Tiap titik menghitung ulang seluruh pensiun kumulatif sampai tahun itu; makin banyak yang pensiun, makin sedikit ASN tersisa dan makin kecil kelebihan yang dapat dipindahkan.">
			{#if kosongVerifikasi || !opsiTren}
				<div class="chart-kosong" style="height:201px">Wilayah perlu verifikasi</div>
			{:else}
				<EChart option={opsiTren} height={201} ariaLabel="Sisa kekurangan per tahun" />
			{/if}
			<div class="legenda legenda-kunci">
				<span><i class="garis-putus"></i>{LINGKUP_NAMA[0]}</span>
				<span><i style="background:{WARNA.biru}"></i>Lingkup pemindahan terpilih</span>
			</div>
			<div class="keterangan">
				Tiap titik menghitung ulang pensiun kumulatif sampai tahun itu. Setelah 2027, penambahan pensiun mengurangi ASN tersisa dan kelebihan yang dapat dipindahkan, sehingga sisa kekurangan naik.
			</div>
		</Panel>
	</div>

	<div class="pasang bawah">
		<Panel title="Kebutuhan minimum dan kekurangan menurut wilayah" hint="Klik judul kolom untuk mengurutkan. Pencarian mencakup semua halaman.">
			{#snippet action()}
				<button type="button" class="btn tautan" onclick={() => (app.menu = 'peta')}>
					<i class="bi bi-map"></i> Buka peta
				</button>
			{/snippet}
			{#if !kosongVerifikasi}
				<DataTable columns={kolomWilayah} rows={barisWilayah} totalRow={totalWilayah} pageSizeDefault={6} pageSizes={[6, 12, 24]} cellClass={(r, c) => (c.key === 'sisa' && r.sisa > 0 ? 'sisa-ada' : '')} />
				<div class="keterangan">{LABEL_FORMASI.perlu} {angka(jumlah(d, 'perlu'))} ASN · {angka(jumlah(d, 'asn'))} ASN tercatat · {angka(ring.pensiun)} pensiun</div>
			{:else}
				<div class="kosong"><i class="bi bi-info-circle"></i><span>{PESAN_VERIFIKASI}</span></div>
			{/if}
		</Panel>

		<Panel title="Pemindahan ASN dari kecamatan berlebih" hint="ASN aktif dari kecamatan yang setelah dikurangi pensiun masih berlebih dapat dipindahkan ke kecamatan yang kekurangan. Kecamatan asal tidak turun di bawah kebutuhan minimum.">
			{#if kosongVerifikasi}
				<div class="kosong"><i class="bi bi-info-circle"></i><span>{PESAN_VERIFIKASI}</span></div>
			{:else}
				<div class="rincian-total"><span>ASN berlebih setelah pensiun di wilayah asal</span><strong>{angka(jalur.lebih)}</strong></div>
				{#if jalur.lebih > 0}
					<div class="isi-bar">
						<div style="width:{100 * jalur.alih / Math.max(1, jalur.lebih)}%;background:{WARNA.biru}"></div>
						<div style="width:{100 * jalur.sisaLebih / Math.max(1, jalur.lebih)}%;background:{WARNA.abu}"></div>
					</div>
					<div class="duo">
						<div class="bagian"><span><i style="background:{WARNA.biru}"></i>{LABEL_FORMASI.alih}</span><strong>{angka(jalur.alih)}</strong></div>
						<div class="bagian"><span><i style="background:{WARNA.abu}"></i>Masih berlebih di asal</span><strong>{angka(jalur.sisaLebih)}</strong></div>
					</div>
				{/if}
				<h3>Dipindahkan menurut jalur</h3>
				{#each JALUR as label, j}
					<div class="lintasan">
						<span>{label}<button type="button" class="info" title={PIHAK[j]} aria-label="Keterangan"><i class="bi bi-info-circle"></i></button></span>
						<strong>{angka(jalur.n[j])}</strong>
					</div>
				{/each}
				<div class="keterangan"><i class="bi bi-arrow-down-left"></i>{angka(ring.masuk)} ASN diterima dari kecamatan lain</div>
				<div class="keterangan"><i class="bi bi-info-circle"></i>Yang dipindahkan adalah ASN aktif, bukan pegawai yang pensiun. Kecamatan asal harus masih berlebih setelah dikurangi pensiun sampai tahun terpilih. Kecamatan tujuan cukup memiliki kekurangan setelah pensiun; tidak perlu memiliki pensiunan. Sisa kekurangan menjadi dasar usulan penambahan formasi/ASN baru.</div>
			{/if}
		</Panel>
	</div>

	<Panel
		title="Kekurangan dan kelebihan menurut wilayah"
		hint="“Sebelum” = kondisi K/0 2026; “Sesudah” = setelah pensiun s.d. tahun terpilih dan pemindahan ASN. Delapan wilayah terbesar tiap sisi; pilih Tabel lengkap untuk semua wilayah."
		cls="penuh"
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
					<div class="chart-kosong" style="height:540px">Tidak ada kekurangan atau kelebihan pada wilayah ini</div>
				{/if}
			{/if}
			<div class="keterangan">
				{dataDivergen.label} · Tingkat {dataDivergen.nama_tingkat} · {#if divergenView === 'tabel'}Tabel lengkap · {/if}{LABEL_FORMASI[dataDivergen.mode]} {angka(dataDivergen.total_kurang)} ASN di {angka(dataDivergen.n_kurang)} {satuan} · Kelebihan ASN {angka(dataDivergen.total_lebih)} orang di {angka(dataDivergen.n_lebih)} {satuan}.
			</div>
			{#if modeLebih === 'sisa'}
				<div class="keterangan">
					<i class="bi bi-info-circle"></i>Sesudah simulasi menghitung pensiun sampai {app.periode} dan pemindahan ASN aktif sesuai lingkup. Kelebihan yang masih tersisa belum tersalurkan karena lingkup pemindahan atau tidak ada kecamatan kekurangan yang terjangkau.
				</div>
			{/if}
			{#if divergenView === 'tabel'}
				<DataTable columns={kolomDivergen} rows={dataDivergen.tabel} pageSizeDefault={10} />
				<div class="keterangan">Tabel lengkap · {angka(dataDivergen.tabel.length)} {satuan}</div>
			{/if}
		{/if}
	</Panel>

	<Panel
		title="Asal dan tujuan pemindahan ASN"
		hint="Lebar pita menunjukkan jumlah ASN aktif yang dipindahkan dari wilayah asal ke wilayah tujuan. Tabel lengkap memuat tahun, jalur, dan koordinasi."
		cls="penuh"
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
					<EChart option={opsiSankey} height={dataSankey.tinggi} ariaLabel="Diagram Sankey asal dan tujuan pemindahan ASN" />
				</div>
			{:else}
				<div class="chart-kosong" style="height:480px">Tidak ada pemindahan ASN ke kecamatan lain pada wilayah ini</div>
			{/if}
		{/if}

		{#if !dataSankey}
			<div class="keterangan">{PESAN_TANPA_USULAN}</div>
		{:else}
			<div class="keterangan">
				Tingkat {dataSankey.nama_tingkat} · {sankeyView === 'tabel' ? 'Tabel lengkap' : 'Sankey'} · {angka(dataSankey.asn)} dari {angka(dataSankey.total)} ASN yang dipindahkan di Sulawesi berasal dari atau ditujukan ke wilayah ini. Pemindahan dalam wilayah yang sama tetap ditampilkan.{sankeyView !== 'tabel' && dataSankey.n_link > 35 ? ' Gulir di dalam diagram untuk melihat seluruh wilayah.' : ''}
			</div>
			{#if sankeyView === 'tabel'}
				<DataTable columns={kolomSankey} rows={dataSankey.tabel} pageSizeDefault={10} />
				<div class="keterangan">Tabel lengkap · {angka(dataSankey.tabel.length)} baris asal–tujuan/jalur · total {angka(dataSankey.asn)} ASN · tingkat {dataSankey.nama_tingkat}.</div>
			{/if}
		{/if}
	</Panel>
</div>
