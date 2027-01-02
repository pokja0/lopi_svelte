<script>
	import { app } from '../state.svelte';
	import { angka, persen, judul, saring } from '../engine';
	import {
		WARNA, LABEL_LAYANAN, LABEL_DESA_NON, LABEL_TANPA_CATATAN, LABEL_TANPA_NONASN,
		JENJANG_BANDS, PILIHAN_TINGKAT, formatId, unduhCsv
	} from '../ui';
	import Panel from '../components/Panel.svelte';
	import Kpi from '../components/Kpi.svelte';
	import EChart from '../components/EChart.svelte';
	import PlainTable from '../components/PlainTable.svelte';
	import DataTable from '../components/DataTable.svelte';

	const teksChart = { fontFamily: 'Rubik, Arial', color: WARNA.redup, fontSize: 13 };
	const tooltipDasar = {
		trigger: 'axis', confine: true, backgroundColor: WARNA.tinta, borderWidth: 0,
		textStyle: { color: '#fff', fontSize: 13.5, fontFamily: 'Rubik, sans-serif' },
		valueFormatter: (v) => formatId(Number(v)),
		axisPointer: { type: 'line', lineStyle: { color: WARNA.abu, type: 'dashed' } }
	};
	const sum = (rows, key) => rows.reduce((s, r) => s + (Number(r[key]) || 0), 0);

	let tingkat = $state('prov');

	const dataWilayah = $derived.by(() => {
		const w = app.w;
		const p = app.data?.profil ?? [];
		if (w.kode !== '*') return saring(p.filter((r) => r.kode !== '*'), w);
		return saring(p.filter((r) => r.kode === '*'), { prov: w.prov, kab: w.kab, kode: '*' });
	});
	const dataKecamatan = $derived(saring((app.data?.profil ?? []).filter((r) => r.kode !== '*'), app.w));
	const dataDesaFilter = $derived(saring(app.data?.non ?? [], app.w));

	function ambilRegion(d) {
		const w = app.w;
		if (w.kode !== '*') return saring(d.filter((r) => r.kode !== '*'), w);
		return saring(d.filter((r) => r.kode === '*'), { prov: w.prov, kab: w.kab, kode: '*' });
	}
	const dataSdm = $derived(ambilRegion(app.data?.sdm ?? []));
	const dataUsia = $derived(ambilRegion(app.data?.sdm_usia ?? []));

	const sdmStatus = $derived.by(() => {
		if (!dataSdm.length) return null;
		const map = new Map();
		for (const r of dataSdm) {
			let o = map.get(r.status);
			if (!o) {
				o = { status: r.status };
				for (const k of Object.keys(r)) {
					if (!['prov', 'kab', 'kode', 'status'].includes(k)) o[k] = 0;
				}
				map.set(r.status, o);
			}
			for (const k of Object.keys(r)) {
				if (!['prov', 'kab', 'kode', 'status'].includes(k)) o[k] += r[k];
			}
		}
		return [...map.values()];
	});
	function nilaiStatus(st, kolom) {
		if (!sdmStatus) return 0;
		const z = sdmStatus.find((r) => r.status === st);
		return z ? z[kolom] ?? 0 : 0;
	}

	const usiaRingkas = $derived.by(() => {
		if (!dataUsia.length) return null;
		const out = {};
		for (const st of ['Non-ASN', 'ASN']) {
			const z = dataUsia.filter((r) => r.status === st);
			if (!z.length) {
				out[st] = { n: 0, median: NaN, nBand: JENJANG_BANDS.map(() => 0), pct: JENJANG_BANDS.map(() => NaN) };
				continue;
			}
			const nBand = JENJANG_BANDS.map(() => 0);
			const nilai = [];
			for (const r of z) {
				const u = r.usia;
				let idx = 4;
				if (u < 25) idx = 0;
				else if (u < 35) idx = 1;
				else if (u < 45) idx = 2;
				else if (u < 55) idx = 3;
				nBand[idx] += r.n;
				for (let i = 0; i < r.n; i++) nilai.push(u);
			}
			nilai.sort((a, b) => a - b);
			const N = nilai.length;
			const median = N === 0 ? NaN : N % 2 === 1 ? nilai[(N - 1) / 2] : (nilai[N / 2 - 1] + nilai[N / 2]) / 2;
			const total = nBand.reduce((s, v) => s + v, 0);
			out[st] = { n: N, median, nBand, pct: nBand.map((v) => (total > 0 ? (100 * v) / total : NaN)) };
		}
		return out;
	});

	function angkaRingkas(x) {
		if (x === null || x === undefined || Number.isNaN(x)) return '—';
		return Math.abs(x - Math.round(x)) < 0.05 ? angka(x, 0) : angka(x, 1);
	}

	// --- KPI & catatan ---
	const ringkas = $derived.by(() => {
		const total = sdmStatus ? sum(sdmStatus, 'n') : 0;
		const nNon = nilaiStatus('Non-ASN', 'n');
		const nAsn = nilaiStatus('ASN', 'n');
		const medNon = usiaRingkas ? usiaRingkas['Non-ASN'].median : NaN;
		const medAsn = usiaRingkas ? usiaRingkas['ASN'].median : NaN;
		const d3Non = nilaiStatus('Non-ASN', 'didik_d3') + nilaiStatus('Non-ASN', 'didik_s1');
		const d3Asn = nilaiStatus('ASN', 'didik_d3') + nilaiStatus('ASN', 'didik_s1');
		const kipNon = nilaiStatus('Non-ASN', 'kip');
		const kipAsn = nilaiStatus('ASN', 'kip');
		const desaNon = sum(dataDesaFilter, 'desa_non');
		const mandiri = sum(dataDesaFilter, 'mandiri');
		return { total, nNon, nAsn, medNon, medAsn, d3Non, d3Asn, kipNon, kipAsn, desaNon, mandiri };
	});

	// --- Capaian menurut komposisi ---
	const capaianKelompok = $derived.by(() => {
		const d = saring(app.data?.capaian_kec ?? [], app.w);
		if (!d.length) return null;
		const grup = (r) => (r.fte_nonpns > r.fte_asn ? 'Non-ASN' : r.fte_asn > r.fte_nonpns ? 'ASN' : 'Seimbang');
		const seimbang = d.filter((r) => grup(r) === 'Seimbang').length;
		const map = new Map();
		for (const r of d) {
			const g = grup(r);
			if (g === 'Seimbang') continue;
			let o = map.get(g);
			if (!o) {
				o = { grup: g, n_kec: 0, pus: 0, pa: 0, pa_modern: 0, kbpp: 0, kb_baru: 0, unmet: 0, mkjp: 0, fte_asn: 0, fte_non: 0 };
				map.set(g, o);
			}
			o.n_kec += 1; o.pus += r.pus; o.pa += r.pa; o.pa_modern += r.pa_modern;
			o.kbpp += r.kbpp; o.kb_baru += r.kb_baru; o.unmet += r.unmet; o.mkjp += r.mkjp;
			o.fte_asn += r.fte_asn; o.fte_non += r.fte_nonpns;
		}
		const z = [...map.values()].map((o) => ({
			...o,
			kbpp_1k: o.pus > 0 ? (1000 * o.kbpp) / o.pus : NaN,
			kb_baru_1k: o.pus > 0 ? (1000 * o.kb_baru) / o.pus : NaN,
			cpr: o.pus > 0 ? (100 * o.pa) / o.pus : NaN,
			mcpr: o.pus > 0 ? (100 * o.pa_modern) / o.pus : NaN,
			mkjp_pct: o.pus > 0 ? (100 * o.mkjp) / o.pus : NaN,
			unmet_pct: o.pus > 0 ? (100 * o.unmet) / o.pus : NaN
		}));
		return { z, seimbang, n_total: d.length };
	});
	function ambilGrup(cd, nama, kolom) {
		if (!cd) return NaN;
		const z = cd.z.find((r) => r.grup === nama);
		return z ? z[kolom] : NaN;
	}
	const barisCapaian = $derived.by(() => {
		const cd = capaianKelompok;
		if (!cd || !cd.z.length) return [];
		const defs = [
			[`${LABEL_LAYANAN.kbpp} per 1.000 PUS`, 'kbpp_1k', ''],
			[LABEL_LAYANAN.baru, 'kb_baru_1k', ''],
			['Peserta KB aktif per 100 PUS', 'cpr', ''],
			[LABEL_LAYANAN.modern, 'mcpr', '%'],
			['MKJP per 100 PUS', 'mkjp_pct', ''],
			[LABEL_LAYANAN.unmet, 'unmet_pct', '%']
		];
		return defs.map(([label, kol, akhiran]) => {
			const a = ambilGrup(cd, 'Non-ASN', kol);
			const b = ambilGrup(cd, 'ASN', kol);
			let mx = Math.max(Number.isFinite(a) ? a : -Infinity, Number.isFinite(b) ? b : -Infinity);
			if (!Number.isFinite(mx) || mx <= 0) mx = 1;
			const lebar = (v) => (Number.isNaN(v) ? 0 : Math.round((100 * v) / mx * 10) / 10);
			const teks = (v) => (Number.isNaN(v) ? '—' : `${angka(v, 1)}${akhiran}`);
			return { label, a, b, wa: lebar(a), wb: lebar(b), ta: teks(a), tb: teks(b) };
		});
	});
	const catatanCapaian = $derived.by(() => {
		const cd = capaianKelompok;
		if (!cd) return 'Data capaian tidak tersedia untuk wilayah ini.';
		const nNon = ambilGrup(cd, 'Non-ASN', 'n_kec');
		const nAsn = ambilGrup(cd, 'ASN', 'n_kec');
		const fNon = ambilGrup(cd, 'Non-ASN', 'fte_non');
		const fAsn = ambilGrup(cd, 'ASN', 'fte_asn');
		const fNon2 = ambilGrup(cd, 'ASN', 'fte_non');
		const fAsn2 = ambilGrup(cd, 'Non-ASN', 'fte_asn');
		const txtNon = Number.isNaN(nNon) || nNon === 0
			? 'Non-ASN dominan: tidak ada kecamatan pada filter ini'
			: `Non-ASN dominan: ${angka(nNon)} kecamatan (FTE Non-ASN ${angkaRingkas(fNon)}; FTE ASN ${angkaRingkas(fAsn2)})`;
		const txtAsn = Number.isNaN(nAsn) || nAsn === 0
			? 'ASN dominan: tidak ada kecamatan pada filter ini'
			: `ASN dominan: ${angka(nAsn)} kecamatan (FTE ASN ${angkaRingkas(fAsn)}; FTE Non-ASN ${angkaRingkas(fNon2)})`;
		return `${txtNon} · ${txtAsn}. ${cd.seimbang > 0 ? `${angka(cd.seimbang)} kecamatan seimbang tidak disertakan. ` : ''}Angka merangkum layanan faskes per kecamatan; perbedaan antarkelompok tidak menunjukkan kinerja per petugas atau sebab-akibat.`;
	});

	// --- Usia ---
	const opsiUsia = $derived.by(() => {
		const u = usiaRingkas;
		if (!u || u['Non-ASN'].n + u['ASN'].n === 0) return null;
		const non = u['Non-ASN'].pct.map((v) => (Number.isNaN(v) ? 0 : Math.round(v * 10) / 10));
		const asn = u['ASN'].pct.map((v) => (Number.isNaN(v) ? 0 : Math.round(v * 10) / 10));
		const label = { show: true, position: 'top', color: WARNA.tinta, fontSize: 12, fontWeight: 500, formatter: (p) => `${formatId(p.value, 1)}%` };
		return {
			animation: true, animationDuration: 520, animationDurationUpdate: 360, animationEasing: 'cubicOut', animationEasingUpdate: 'cubicOut',
			textStyle: teksChart,
			aria: { enabled: true },
			tooltip: tooltipDasar,
			color: [WARNA.emas, WARNA.biru],
			legend: {
				show: true, top: 0, left: 0, itemWidth: 12, itemHeight: 9, itemGap: 18,
				textStyle: { color: WARNA.tinta, fontFamily: 'Rubik, Arial', fontSize: 13 }
			},
			grid: { left: 44, right: 14, top: 38, bottom: 28 },
			xAxis: {
				type: 'category', data: JENJANG_BANDS,
				axisLabel: { color: WARNA.tinta, fontSize: 12.5, interval: 0 },
				axisTick: { show: false }, axisLine: { lineStyle: { color: WARNA.garis } }
			},
			yAxis: {
				type: 'value', min: 0,
				axisLabel: { color: WARNA.redup, formatter: (v) => `${v}%` },
				splitLine: { lineStyle: { color: WARNA.garis, type: 'dashed' } }
			},
			series: [
				{ name: 'Non-ASN', type: 'bar', barMaxWidth: 36, barGap: '8%', data: non, itemStyle: { color: WARNA.emas, borderRadius: [3, 3, 0, 0] }, label },
				{ name: 'ASN', type: 'bar', barMaxWidth: 36, data: asn, itemStyle: { color: WARNA.biru, borderRadius: [3, 3, 0, 0] }, label }
			]
		};
	});
	const catatanUsia = $derived.by(() => {
		const u = usiaRingkas;
		if (!u) return 'Data usia tidak tersedia untuk wilayah ini.';
		const non = u['Non-ASN'];
		const asn = u['ASN'];
		if (non.n === 0 && asn.n === 0) return 'Data usia tidak tersedia untuk wilayah ini.';
		const bawahNon = non.nBand[0] + non.nBand[1];
		const bawahAsn = asn.nBand[0] + asn.nBand[1];
		const anomNon = nilaiStatus('Non-ASN', 'usia_anomali');
		const anomAsn = nilaiStatus('ASN', 'usia_anomali');
		return `Median usia Non-ASN ${angka(non.median, 1)} tahun (n=${angka(non.n)}) dan ASN ${angka(asn.median, 1)} tahun (n=${angka(asn.n)}). Di bawah 35 tahun: ${persen(bawahNon, non.n)} untuk Non-ASN dan ${persen(bawahAsn, asn.n)} untuk ASN. Usia <20 tahun dan tanggal lahir pengganti 2007 dikecualikan (${angka(anomNon)} Non-ASN dan ${angka(anomAsn)} ASN). Implikasi kebijakan: sebaran usia ini menjadi dasar pemetaan regenerasi dan prioritas usulan PPPK.`;
	});

	// --- Keahlian ---
	const keahlianData = $derived.by(() => {
		if (!sdmStatus) return null;
		const nNon = nilaiStatus('Non-ASN', 'n');
		const nAsn = nilaiStatus('ASN', 'n');
		const hitung = (st, kol) => {
			const n = nilaiStatus(st, 'n');
			if (n <= 0) return NaN;
			const kolom = Array.isArray(kol) ? kol : [kol];
			return (100 * kolom.reduce((s, k) => s + nilaiStatus(st, k), 0)) / n;
		};
		const indikator = ['Pendidikan D3 ke atas', 'Program studi kesehatan', 'KIP/Konseling', 'Pelatihan fungsional', 'KIE'];
		return {
			nNon, nAsn, indikator,
			non: [hitung('Non-ASN', ['didik_d3', 'didik_s1']), hitung('Non-ASN', 'prodi_kes'), hitung('Non-ASN', 'kip'), hitung('Non-ASN', 'pelfung'), hitung('Non-ASN', 'kie')],
			asn: [hitung('ASN', ['didik_d3', 'didik_s1']), hitung('ASN', 'prodi_kes'), hitung('ASN', 'kip'), hitung('ASN', 'pelfung'), hitung('ASN', 'kie')]
		};
	});
	const opsiKeahlian = $derived.by(() => {
		const x = keahlianData;
		if (!x || (x.non.every(Number.isNaN) && x.asn.every(Number.isNaN))) return null;
		const non = x.non.map((v) => (Number.isNaN(v) ? 0 : Math.round(v * 10) / 10));
		const asn = x.asn.map((v) => (Number.isNaN(v) ? 0 : Math.round(v * 10) / 10));
		const label = { show: true, position: 'right', color: WARNA.tinta, fontSize: 12, fontWeight: 500, formatter: (p) => `${formatId(p.value, 1)}%` };
		return {
			animation: true, animationDuration: 520, animationDurationUpdate: 360, animationEasing: 'cubicOut', animationEasingUpdate: 'cubicOut',
			textStyle: teksChart,
			aria: { enabled: true },
			tooltip: tooltipDasar,
			color: [WARNA.emas, WARNA.biru],
			legend: {
				show: true, top: 0, left: 0, itemWidth: 12, itemHeight: 9, itemGap: 18,
				textStyle: { color: WARNA.tinta, fontFamily: 'Rubik, Arial', fontSize: 13 }
			},
			grid: { left: 190, right: 64, top: 40, bottom: 24 },
			xAxis: {
				type: 'value', min: 0, max: 100,
				axisLabel: { color: WARNA.redup, formatter: (v) => `${v}%` },
				splitLine: { lineStyle: { color: WARNA.garis, type: 'dashed' } }
			},
			yAxis: {
				type: 'category', data: x.indikator, inverse: true,
				axisLabel: { color: WARNA.tinta, fontSize: 12.5, interval: 0, width: 178, overflow: 'break' },
				axisTick: { show: false }, axisLine: { show: false }
			},
			series: [
				{ name: 'Non-ASN', type: 'bar', barMaxWidth: 14, barGap: '12%', data: non, itemStyle: { color: WARNA.emas, borderRadius: [0, 3, 3, 0] }, label },
				{ name: 'ASN', type: 'bar', barMaxWidth: 14, data: asn, itemStyle: { color: WARNA.biru, borderRadius: [0, 3, 3, 0] }, label }
			]
		};
	});
	const catatanKeahlian = $derived.by(() => {
		const x = keahlianData;
		if (!x || (x.nNon === 0 && x.nAsn === 0)) return 'Data pendidikan dan pelatihan tidak tersedia untuk wilayah ini.';
		const nbNon = nilaiStatus('Non-ASN', 'nbina_total') / Math.max(nilaiStatus('Non-ASN', 'nbina_n'), 1);
		const nbAsn = nilaiStatus('ASN', 'nbina_total') / Math.max(nilaiStatus('ASN', 'nbina_n'), 1);
		const pct = (v) => (Number.isNaN(v) ? '—' : `${angka(v, 1)}%`);
		return `Pendidikan D3 ke atas mencakup ${pct(x.non[0])} Non-ASN dan ${pct(x.asn[0])} ASN; program studi kesehatan mencakup ${pct(x.non[1])} Non-ASN dan ${pct(x.asn[1])} ASN. KIP/Konseling tercatat untuk ${pct(x.non[2])} Non-ASN dan ${pct(x.asn[2])} ASN; pelatihan fungsional untuk ${pct(x.non[3])} Non-ASN dan ${pct(x.asn[3])} ASN. Rata-rata desa binaan per petugas sebesar ${angka(nbNon, 1)} untuk Non-ASN dan ${angka(nbAsn, 1)} untuk ASN. Rekomendasi: kualifikasi dan pelatihan tersebut menjadi dasar penyusunan program pengembangan kapasitas serta prioritas usulan PPPK.`;
	});

	// --- Tabel Non-ASN menurut wilayah ---
	const tabelData = $derived.by(() => {
		const lv = tingkat;
		const w = app.w;
		const lok = app.lok;
		const namaKec = w.kode !== '*' ? judul(lok[0]?.kec ?? '') : '';
		const cakupan = w.kode !== '*' ? `Kecamatan ${namaKec}` : w.kab !== '*' ? judul(w.kab) : '';
		const akhiranProv = cakupan ? ` (cakupan ${cakupan})` : '';
		const akhiranKab = w.kode !== '*' ? ` (cakupan Kecamatan ${namaKec})` : '';
		if (lv === 'kec') {
			if (!dataKecamatan.length) return null;
			const wilMap = new Map((app.data?.wilayah ?? []).map((r) => [r.kode, r]));
			const dn = saring(app.data?.non ?? [], w);
			const dnMap = new Map();
			for (const r of dn) {
				const o = dnMap.get(r.kode) ?? { desa: 0, pus: 0 };
				o.desa += r.desa_non; o.pus += r.mandiri;
				dnMap.set(r.kode, o);
			}
			return dataKecamatan.map((p) => {
				const wk = wilMap.get(p.kode);
				const d = dnMap.get(p.kode);
				return {
					Wilayah: `${judul(wk?.kec ?? '')} · ${judul(p.kab)}`,
					NonASN: p.non, Total: p.total, Motor: p.motor_non, Android: p.android_non,
					Desa: d ? d.desa : null, PUS: d ? d.pus : null
				};
			});
		}
		if (!dataWilayah.length) return null;
		const dn = saring(app.data?.non ?? [], w);
		const rows = [];
		if (lv === 'prov') {
			const map = new Map();
			for (const p of dataWilayah) {
				const o = map.get(p.prov) ?? { NonASN: 0, Total: 0, Motor: 0, Android: 0 };
				o.NonASN += p.non; o.Total += p.total; o.Motor += p.motor_non; o.Android += p.android_non;
				map.set(p.prov, o);
			}
			const dd = new Map();
			for (const r of dn) {
				const o = dd.get(r.prov) ?? { Desa: 0, PUS: 0 };
				o.Desa += r.desa_non; o.PUS += r.mandiri;
				dd.set(r.prov, o);
			}
			for (const [prov, o] of map) {
				const d = dd.get(prov);
				rows.push({ Wilayah: `${judul(prov)}${akhiranProv}`, ...o, Desa: d ? d.Desa : null, PUS: d ? d.PUS : null });
			}
		} else {
			const map = new Map();
			for (const p of dataWilayah) {
				const key = `${p.prov}\u0000${p.kab}`;
				let o = map.get(key);
				if (!o) {
					o = { prov: p.prov, kab: p.kab, NonASN: 0, Total: 0, Motor: 0, Android: 0 };
					map.set(key, o);
				}
				o.NonASN += p.non; o.Total += p.total; o.Motor += p.motor_non; o.Android += p.android_non;
			}
			const dd = new Map();
			for (const r of dn) {
				const key = `${r.prov}\u0000${r.kab}`;
				const o = dd.get(key) ?? { Desa: 0, PUS: 0 };
				o.Desa += r.desa_non; o.PUS += r.mandiri;
				dd.set(key, o);
			}
			for (const [key, o] of map) {
				const d = dd.get(key);
				rows.push({ Wilayah: `${judul(o.kab)}${akhiranKab} · ${judul(o.prov)}`, NonASN: o.NonASN, Total: o.Total, Motor: o.Motor, Android: o.Android, Desa: d ? d.Desa : null, PUS: d ? d.PUS : null });
			}
		}
		rows.sort((a, b) => (b.NonASN - a.NonASN) || a.Wilayah.localeCompare(b.Wilayah, 'id'));
		return rows;
	});
	const satuanTingkat = $derived({ prov: 'provinsi', kab: 'kabupaten/kota', kec: 'kecamatan' }[tingkat]);
	const keteranganCakupan = $derived.by(() => {
		const w = app.w;
		if (w.kode !== '*') return `Cakupan tabel: Kecamatan ${judul(app.lok[0]?.kec ?? '')}; nama wilayah induk diberi keterangan cakupan.`;
		if (w.kab !== '*') return `Cakupan tabel: ${judul(w.kab)}; pada tingkat provinsi, nama wilayah induk diberi keterangan cakupan.`;
		return '';
	});
	const kolomUsia = [
		{ key: 'kelompok', label: 'Kelompok usia' },
		{ key: 'non', label: 'Non-ASN', align: 'right' },
		{ key: 'asn', label: 'ASN', align: 'right' }
	];
	const barisUsia = $derived.by(() => {
		const u = usiaRingkas;
		if (!u) return [];
		const sel = (v) => (Number.isNaN(v) ? '—' : `${angka(v, 1)}%`);
		return JENJANG_BANDS.map((kelompok, i) => ({
			kelompok,
			non: sel(u['Non-ASN'].pct[i]),
			asn: sel(u['ASN'].pct[i])
		}));
	});
	const kolomKeahlian = [
		{ key: 'indikator', label: 'Indikator' },
		{ key: 'non', label: 'Non-ASN', align: 'right' },
		{ key: 'asn', label: 'ASN', align: 'right' }
	];
	const barisKeahlian = $derived.by(() => {
		const x = keahlianData;
		if (!x) return [];
		const sel = (v) => (Number.isNaN(v) ? '—' : `${angka(v, 1)}%`);
		return x.indikator.map((indikator, i) => ({ indikator, non: sel(x.non[i]), asn: sel(x.asn[i]) }));
	});

	function unduhTabel() {
		if (!tabelData?.length) return;
		const kolom = [
			{ key: 'Wilayah', label: 'Wilayah' },
			{ key: 'NonASN', label: 'Non-ASN' },
			{ key: 'Total', label: 'Total petugas' },
			{ key: 'Porsi', label: 'Persentase Non-ASN' },
			{ key: 'Desa', label: LABEL_DESA_NON },
			{ key: 'PUS', label: 'PUS di desa tersebut' },
			{ key: 'Motor', label: 'Sepeda motor Non-ASN' },
			{ key: 'Android', label: 'Android Non-ASN' }
		];
		const rows = tabelData.map((r) => ({
			...r,
			Porsi: r.Total ? Math.round((1000 * r.NonASN) / r.Total) / 10 : null
		}));
		unduhCsv(`non_asn_${tingkat}.csv`, kolom, rows);
	}

	const kolomTabel = [
		{ key: 'Wilayah', label: 'Wilayah' },
		{ key: 'NonASN', label: 'Non-ASN', align: 'right' },
		{ key: 'Total', label: 'Total petugas', align: 'right' },
		{
			key: 'Porsi', label: 'Persentase Non-ASN', align: 'right',
			get: (r) => (r.Total ? (100 * r.NonASN) / r.Total : NaN),
			format: (v) => (v === null || Number.isNaN(v) ? '—' : `${angka(v, 1)}%`)
		},
		{ key: 'Desa', label: LABEL_DESA_NON, align: 'right' },
		{ key: 'PUS', label: 'PUS di desa tersebut', align: 'right' },
		{ key: 'Motor', label: 'Sepeda motor Non-ASN', align: 'right' },
		{ key: 'Android', label: 'Android Non-ASN', align: 'right' }
	];
</script>

<div class="menu-pane">
	<div class="kumpulan">
		<Kpi
			label="Non-ASN"
			value={ringkas.total > 0 ? angka(ringkas.nNon) : '—'}
			sub={ringkas.total > 0 ? `${persen(ringkas.nNon, ringkas.total)} dari ${angka(ringkas.total)} petugas · K/0 Des 2026` : LABEL_TANPA_CATATAN}
			icon="bi-people"
			tone="emas"
			hint="Jumlah petugas Non-ASN pada K/0; menjadi dasar usulan prioritas PPPK dan tidak mengurangi kebutuhan formasi ASN."
		/>
		<Kpi
			label="Median usia Non-ASN"
			value={Number.isNaN(ringkas.medNon) ? '—' : angka(ringkas.medNon, 1)}
			sub={Number.isNaN(ringkas.medAsn) ? 'tahun · Median usia ASN belum tersedia' : `tahun · ASN ${angka(ringkas.medAsn, 1)} tahun`}
			icon="bi-calendar-event"
			tone="biru"
			hint="Usia dihitung per 23 Desember 2026; usia di bawah 20 tahun dan tanggal lahir pengganti tahun 2007 dikecualikan. Sebaran usia menjadi dasar pemetaan regenerasi dan usulan PPPK."
		/>
		<Kpi
			label="Pendidikan D3 ke atas"
			value={ringkas.nNon > 0 ? persen(ringkas.d3Non, ringkas.nNon) : '—'}
			sub={ringkas.nNon > 0 ? `${angka(ringkas.d3Non)} orang · ASN ${persen(ringkas.d3Asn, ringkas.nAsn)}` : LABEL_TANPA_NONASN}
			icon="bi-mortarboard"
			tone="hijau"
			hint="Persentase Non-ASN berpendidikan D3, D4/S1, atau S2; menjadi dasar pertimbangan kualifikasi dalam usulan PPPK."
		/>
		<Kpi
			label="KIP/Konseling"
			value={ringkas.nNon > 0 ? persen(ringkas.kipNon, ringkas.nNon) : '—'}
			sub={ringkas.nNon > 0 ? `${angka(ringkas.kipNon)} orang · ASN ${persen(ringkas.kipAsn, ringkas.nAsn)}` : LABEL_TANPA_NONASN}
			icon="bi-patch-check"
			tone="jingga"
			hint="Persentase Non-ASN dengan catatan pelatihan KIP/Konseling pada kolom Pelatihan Teknis K/0; menjadi dasar prioritas penguatan kapasitas."
		/>
	</div>

	{#if ringkas.total === 0}
		<div class="keterangan"><i class="bi bi-info-circle"></i>{LABEL_TANPA_CATATAN}</div>
	{:else if ringkas.nNon === 0}
		<div class="keterangan"><i class="bi bi-info-circle"></i>{LABEL_TANPA_NONASN}</div>
	{/if}

	<Panel
		title="Capaian layanan menurut komposisi petugas"
		hint="Kelompok dominan ditentukan dari FTE; kecamatan seimbang tidak disertakan. Olahan AGV memasukkan 12 PLKB tanpa status ke FTE Non-ASN. Setiap baris membandingkan dua kelompok dengan skala tersendiri; capaian merupakan agregat faskes/kecamatan dan tidak menunjukkan kinerja per petugas atau sebab-akibat."
	>
		{#if !barisCapaian.length}
			<div class="kosong"><i class="bi bi-info-circle"></i><span>Belum tersedia kelompok pembanding Non-ASN dan ASN pada cakupan ini (kecamatan seimbang atau data belum tersedia).</span></div>
		{:else}
			<div class="banding">
				<div class="banding-kepala">
					<div class="legenda">
						<span><i style="background:{WARNA.emas}"></i>Non-ASN dominan</span>
						<span><i style="background:{WARNA.biru}"></i>ASN dominan</span>
					</div>
					<span class="banding-satuan">Nilai dibobot menurut jumlah PUS di wilayah terpilih</span>
				</div>
				{#each barisCapaian as b}
					<div class="banding-baris">
						<div class="banding-nama">{b.label}</div>
						<div class="banding-dual">
							<div class="banding-item non" title="{b.label} — Non-ASN dominan">
								<div class="banding-lacak"><i style="width:{b.wa}%"></i></div>
								<span class="banding-nilai">{b.ta}</span>
							</div>
							<div class="banding-item asn" title="{b.label} — ASN dominan">
								<div class="banding-lacak"><i style="width:{b.wb}%"></i></div>
								<span class="banding-nilai">{b.tb}</span>
							</div>
						</div>
					</div>
				{/each}
			</div>
		{/if}
	</Panel>

	<div class="pasang atas">
		<Panel
			title="Usia petugas Non-ASN dan ASN"
			hint="Sebaran usia per kelompok, K/0 23 Desember 2026; usia di bawah 20 tahun dan tanggal lahir pengganti tahun 2007 dikecualikan. Gunakan untuk memetakan kebutuhan regenerasi dan usulan PPPK."
		>
			{#if !opsiUsia}
				<div class="chart-kosong" style="height:320px">Data usia belum tersedia untuk cakupan ini</div>
			{:else}
				<EChart option={opsiUsia} height={320} ariaLabel="Usia petugas Non-ASN dan ASN" />
				<p class="keterangan">{catatanUsia}</p>
				<details class="rincian-lipat">
					<summary>Lihat tabel usia</summary>
					<PlainTable columns={kolomUsia} rows={barisUsia} />
				</details>
			{/if}
		</Panel>

		<Panel
			title="Pendidikan dan pelatihan Non-ASN dan ASN"
			hint="Persentase terhadap seluruh Non-ASN atau ASN K/0; D3 ke atas mencakup D3, D4/S1, dan S2; prodi kesehatan mencakup Bidan, Perawat, dan Kesehatan Masyarakat. Gunakan untuk menyusun prioritas pengembangan kapasitas."
		>
			{#if !opsiKeahlian}
				<div class="chart-kosong" style="height:320px">Data pendidikan dan pelatihan belum tersedia untuk cakupan ini</div>
			{:else}
				<EChart option={opsiKeahlian} height={320} ariaLabel="Pendidikan dan pelatihan Non-ASN dan ASN" />
				<p class="keterangan">{catatanKeahlian}</p>
				<details class="rincian-lipat">
					<summary>Lihat tabel pendidikan dan pelatihan</summary>
					<PlainTable columns={kolomKeahlian} rows={barisKeahlian} />
				</details>
			{/if}
		</Panel>
	</div>

	<Panel
		title="Non-ASN menurut wilayah"
		hint={`Tabel mengikuti filter dan tingkat wilayah (${satuanTingkat}). Desa dan PUS Non-ASN berasal dari cakupan 821 kecamatan Juni 2026; tanda — berarti data belum tersedia.`}
	>
		{#snippet action()}
			<label class="kendali-mini">
				<span>Tingkat wilayah</span>
				<select bind:value={tingkat} aria-label="Tingkat wilayah Non-ASN">
					{#each PILIHAN_TINGKAT as t}
						<option value={t.value}>{t.label}</option>
					{/each}
				</select>
			</label>
			{#if tabelData?.length}
				<button type="button" class="btn unduh" onclick={unduhTabel}>
					<i class="bi bi-download"></i> Unduh CSV
				</button>
			{/if}
		{/snippet}
		{#if keteranganCakupan}
			<div class="keterangan"><i class="bi bi-info-circle"></i>{keteranganCakupan}</div>
		{/if}
		{#if !tabelData || !tabelData.length}
			<div class="kosong"><i class="bi bi-info-circle"></i><span>Data Non-ASN belum tersedia untuk cakupan ini.</span></div>
		{:else}
			<DataTable columns={kolomTabel} rows={tabelData} pageSizeDefault={10} />
		{/if}
	</Panel>
</div>
