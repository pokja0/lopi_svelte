// Porting logika murni dari dashboard-shiny/R/data.R (commit 0990b30).
// Semua fungsi deterministik dan tidak bergantung pada browser.

export const RENTANG_PUS: readonly [number, number] = [700, 2000];
export const RENTANG_DESA: readonly [number, number] = [1, 10];
export const LINGKUP_NAMA = ['Tanpa pengalihan', 'Dalam kabupaten/kota', 'Dalam provinsi', 'Antarprovinsi'] as const;
export const JALUR = ['Satu kabupaten/kota', 'Lintas kabupaten/kota', 'Lintas provinsi'] as const;
export const PIHAK = [
	'Pemda dan OPD',
	'Perwakilan BKKBN provinsi dan Pemda',
	'Dua eselon II, koordinasi BKN dan KemenPANRB'
] as const;

export const LABEL_FORMASI = {
	asn: 'ASN tercatat',
	perlu: 'Kebutuhan minimum',
	bup: 'Formasi kosong karena pensiun',
	tetap: 'Diisi oleh ASN di kecamatan asal',
	alih: 'Diusulkan ke kecamatan lain',
	masuk: 'Diterima dari kecamatan lain',
	awal: 'Kekurangan awal',
	sisa: 'Sisa kekurangan'
} as const;

export const LABEL_ASN = { lebih: 'Kelebihan ASN', akhir: 'ASN setelah simulasi' } as const;
export const LABEL_LAYANAN = {
	baru: 'KB baru per 1.000 PUS',
	modern: 'Penggunaan KB modern',
	unmet: 'Kebutuhan KB yang belum terpenuhi',
	kbpp: 'KB pascapersalinan'
} as const;

export interface Kecamatan {
	prov: string;
	kab: string;
	kec: string;
	desa: number;
	pus: number;
	asn: number;
	non: number;
	k26: number;
	k27: number;
	k28: number;
	k29: number;
	k30: number;
	k31: number;
	faskes: number;
	rs: number;
	baru: number;
	kbpp: number;
	modern: number;
	unmet: number;
	verifikasi: string;
	kode: string;
	lon: number;
	lat: number;
}

export interface Kebutuhan {
	dariPus: number;
	dariDesa: number;
	minimum: number;
	terbatas: boolean;
}

export interface HasilRow {
	prov: string;
	kab: string;
	kec: string;
	kode: string;
	desa: number;
	pus: number;
	asn: number;
	butuh_pus: number;
	prioritas: boolean;
	perlu: number;
	bup: number;
	akhir: number;
	alih: number;
	masuk: number;
	awal: number;
	sisa: number;
	tetap: number;
}

export interface Arus {
	tahun: number;
	asal: number;
	tujuan: number;
	tahap: number;
}

export interface Model {
	d: HasilRow[];
	arus: Arus[];
	kurang: Float64Array[];
	tahun: number;
}

export interface FilterWilayah {
	prov?: string;
	kab?: string;
	kode?: string;
	[key: string]: string | undefined;
}

export function angka(x: number | null | undefined, des = 0): string {
	if (x === null || x === undefined || Number.isNaN(x)) return '—';
	const neg = x < 0;
	const s = Math.abs(x).toFixed(des);
	const [bulat, pecahan] = s.split('.');
	const ribu = bulat.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
	return (neg ? '-' : '') + ribu + (des > 0 ? ',' + pecahan : '');
}

export function persen(n: number | null | undefined, d: number | null | undefined, des = 1): string {
	if (n === null || n === undefined || d === null || d === undefined || d === 0 || Number.isNaN(n) || Number.isNaN(d)) {
		return '—';
	}
	return `${angka((100 * n) / d, des)}%`;
}

export function judul(x: string): string {
	if (!x) return x;
	return x
		.toLowerCase()
		.replace(/(^|[\s\-/.(])(\p{L})/gu, (_m: string, sep: string, huruf: string) => sep + huruf.toUpperCase());
}

export function saring<T extends Record<string, any>>(rows: T[], w: FilterWilayah): T[] {
	if (!rows.length) return rows;
	const kolom = Object.keys(w).filter((k) => k in rows[0]);
	const aktif = kolom.filter((k) => w[k] !== undefined && w[k] !== '*');
	if (!aktif.length) return rows.slice();
	return rows.filter((r) => aktif.every((k) => r[k] === w[k]));
}

export function kebutuhanAsn(row: Pick<Kecamatan, 'pus' | 'desa'>, pus: number, desa: number): Kebutuhan {
	const dariPus = Math.ceil(row.pus / pus);
	const dariDesa = Math.ceil(row.desa / desa);
	const minimum = Math.min(row.desa, Math.max(1, dariPus, dariDesa));
	return { dariPus, dariDesa, minimum, terbatas: dariPus > row.desa };
}

export function hitung(basis: Kecamatan[], pus: number, desa: number, lingkup: number, tahun: number): Model {
	if (pus < RENTANG_PUS[0] || pus > RENTANG_PUS[1]) throw new Error(`PUS di luar rentang: ${pus}`);
	if (desa < RENTANG_DESA[0] || desa > RENTANG_DESA[1]) throw new Error(`Desa di luar rentang: ${desa}`);
	if (![0, 1, 2, 3].includes(lingkup)) throw new Error(`Lingkup tidak valid: ${lingkup}`);
	if (tahun < 2027 || tahun > 2031) throw new Error(`Tahun tidak valid: ${tahun}`);

	const n = basis.length;
	const kb = basis.map((r) => kebutuhanAsn(r, pus, desa));
	const butuh = kb.map((k) => k.minimum);
	const prioritas = kb.map((k) => k.terbatas);
	const stok = basis.map((r) => r.asn);
	const pusArr = basis.map((r) => r.pus);
	const lon = basis.map((r) => r.lon);
	const lat = basis.map((r) => r.lat);

	const kabIdMap = new Map<string, number>();
	const provIdMap = new Map<string, number>();
	const kab = new Int32Array(n);
	const prov = new Int32Array(n);
	for (let i = 0; i < n; i++) {
		const kk = `${basis[i].prov}\u0000${basis[i].kab}`;
		let id = kabIdMap.get(kk);
		if (id === undefined) {
			id = kabIdMap.size;
			kabIdMap.set(kk, id);
		}
		kab[i] = id;
		const pk = basis[i].prov;
		let pid = provIdMap.get(pk);
		if (pid === undefined) {
			pid = provIdMap.size;
			provIdMap.set(pk, pid);
		}
		prov[i] = pid;
	}

	const th: number[] = [];
	for (let t = 2027; t <= tahun; t++) th.push(t);
	const kolomTahun = th.length + 1;
	const kurang: Float64Array[] = Array.from({ length: n }, () => new Float64Array(kolomTahun));
	for (let i = 0; i < n; i++) kurang[i][0] = Math.max(0, butuh[i] - stok[i]);
	const bup = new Float64Array(n);
	const arus: Arus[] = [];

	const cosLat = new Float64Array(n);
	for (let i = 0; i < n; i++) cosLat[i] = Math.cos((lat[i] * Math.PI) / 180);

	for (let ti = 0; ti < th.length; ti++) {
		const thn = th[ti];
		const kunci = `k${thn - 2000}` as keyof Kecamatan;
		const asal: number[] = [];
		for (let i = 0; i < n; i++) {
			let pensiun = basis[i][kunci] as number;
			if (ti === 0) pensiun += basis[i].k26;
			bup[i] += pensiun;
			const bebas = Math.min(pensiun, Math.max(0, stok[i] - butuh[i]));
			stok[i] -= bebas;
			for (let b = 0; b < bebas; b++) asal.push(i);
		}
		const m = asal.length;
		const tujuan = new Int32Array(m).fill(-1);
		const tahap = new Int32Array(m);
		for (let j = 1; j <= lingkup; j++) {
			for (let a = 0; a < m; a++) {
				if (tujuan[a] !== -1) continue;
				const s = asal[a];
				let terbaik = -1;
				let terPrioritas = 0;
				let terJarak = Infinity;
				let terRasio = -Infinity;
				let terPus = -Infinity;
				const dxBase = cosLat[s];
				const lonS = lon[s];
				const latS = lat[s];
				for (let k = 0; k < n; k++) {
					if (stok[k] >= butuh[k]) continue;
					if (j === 1 && kab[k] !== kab[s]) continue;
					if (j === 2 && prov[k] !== prov[s]) continue;
					const pri = prioritas[k] ? 1 : 0;
					const dx = (lon[k] - lonS) * dxBase;
					const dy = lat[k] - latS;
					const jarak = Math.sqrt(dx * dx + dy * dy);
					const rasio = butuh[k] / Math.max(stok[k], 0.5);
					const p = pusArr[k];
					let lebihBaik = false;
					if (terbaik === -1) {
						lebihBaik = true;
					} else if (pri !== terPrioritas) {
						lebihBaik = pri > terPrioritas;
					} else if (jarak !== terJarak) {
						lebihBaik = jarak < terJarak;
					} else if (rasio !== terRasio) {
						lebihBaik = rasio > terRasio;
					} else if (p !== terPus) {
						lebihBaik = p > terPus;
					} else {
						lebihBaik = k < terbaik;
					}
					if (lebihBaik) {
						terbaik = k;
						terPrioritas = pri;
						terJarak = jarak;
						terRasio = rasio;
						terPus = p;
					}
				}
				if (terbaik >= 0) {
					tujuan[a] = terbaik;
					tahap[a] = j;
					stok[terbaik] += 1;
				}
			}
		}
		for (let a = 0; a < m; a++) {
			if (tujuan[a] === -1) stok[asal[a]] += 1;
			else arus.push({ tahun: thn, asal: asal[a], tujuan: tujuan[a], tahap: tahap[a] });
		}
		for (let i = 0; i < n; i++) kurang[i][ti + 1] = Math.max(0, butuh[i] - stok[i]);
	}

	const alih = new Int32Array(n);
	const masuk = new Int32Array(n);
	for (const a of arus) {
		alih[a.asal] += 1;
		masuk[a.tujuan] += 1;
	}
	const d: HasilRow[] = basis.map((r, i) => ({
		prov: r.prov,
		kab: r.kab,
		kec: r.kec,
		kode: r.kode,
		desa: r.desa,
		pus: r.pus,
		asn: r.asn,
		butuh_pus: kb[i].dariPus,
		prioritas: prioritas[i],
		perlu: butuh[i],
		bup: bup[i],
		akhir: stok[i],
		alih: alih[i],
		masuk: masuk[i],
		awal: kurang[i][0],
		sisa: kurang[i][kolomTahun - 1],
		tetap: bup[i] - alih[i]
	}));
	return { d, arus, kurang, tahun };
}

export function ringkas<T extends Record<string, any>>(d: T[], kol: string | string[]): Record<string, any>[] {
	const cols = Array.isArray(kol) ? kol : [kol];
	const map = new Map<string, Record<string, any>>();
	for (const r of d) {
		const key = cols.map((c) => String(r[c])).join('\u0000');
		let z = map.get(key);
		if (!z) {
			z = {};
			for (const c of cols) z[c] = r[c];
			z.asn = 0;
			z.perlu = 0;
			z.bup = 0;
			z.tetap = 0;
			z.alih = 0;
			z.masuk = 0;
			z.awal = 0;
			z.sisa = 0;
			map.set(key, z);
		}
		z.asn += r.asn;
		z.perlu += r.perlu;
		z.bup += r.bup;
		z.tetap += r.tetap;
		z.alih += r.alih;
		z.masuk += r.masuk;
		z.awal += r.awal;
		z.sisa += r.sisa;
	}
	return [...map.values()];
}

export interface ArusKabRow {
	tahun: number;
	dari: string;
	prov_asal: string;
	ke: string;
	prov_tujuan: string;
	tahap: number;
	arah: string;
	formasi: number;
}

export function arusKab(model: Model, w: FilterWilayah): ArusKabRow[] {
	const diSet = new Set(saring(model.d, w).map((r) => r.kode));
	const di = model.d.map((r) => diSet.has(r.kode));
	const map = new Map<string, ArusKabRow>();
	for (const a of model.arus) {
		const asalDi = di[a.asal];
		const tujuanDi = di[a.tujuan];
		if (!asalDi && !tujuanDi) continue;
		const arah = asalDi && tujuanDi ? 'Internal' : asalDi ? 'Keluar' : 'Masuk';
		const asal = model.d[a.asal];
		const tujuan = model.d[a.tujuan];
		const key = [a.tahun, asal.prov, asal.kab, tujuan.prov, tujuan.kab, a.tahap, arah].join('\u0000');
		let row = map.get(key);
		if (!row) {
			row = {
				tahun: a.tahun,
				dari: asal.kab,
				prov_asal: asal.prov,
				ke: tujuan.kab,
				prov_tujuan: tujuan.prov,
				tahap: a.tahap,
				arah,
				formasi: 0
			};
			map.set(key, row);
		}
		row.formasi += 1;
	}
	const rows = [...map.values()];
	rows.sort((a, b) => {
		if (a.tahun !== b.tahun) return a.tahun - b.tahun;
		if (a.formasi !== b.formasi) return b.formasi - a.formasi;
		if (a.dari !== b.dari) return a.dari < b.dari ? -1 : 1;
		if (a.ke !== b.ke) return a.ke < b.ke ? -1 : 1;
		return 0;
	});
	return rows;
}

export function bupTahunan(
	rows: Pick<Kecamatan, 'k26' | 'k27' | 'k28' | 'k29' | 'k30' | 'k31'>[],
	tahun: number
): number[][] {
	const th: number[] = [];
	for (let t = 2027; t <= tahun; t++) th.push(t);
	return rows.map((r) =>
		th.map((yr, i) => {
			const v = r[`k${yr - 2000}` as keyof typeof r] as number;
			return i === 0 ? v + r.k26 : v;
		})
	);
}

export function keputusan(x: Record<string, any>[]): Record<string, any>[] {
	return x.map((r) => {
		const out: Record<string, any> = {
			Provinsi: judul(String(r.prov)),
			'Kabupaten/kota': judul(String(r.kab))
		};
		if ('kec' in r) out.Kecamatan = judul(String(r.kec));
		for (const key of Object.keys(LABEL_FORMASI) as (keyof typeof LABEL_FORMASI)[]) {
			if (key in r) out[LABEL_FORMASI[key]] = r[key];
		}
		if ('verifikasi' in r) out.Verifikasi = r.verifikasi;
		return out;
	});
}

export function colSumsKurang(model: Model, kodeSet: Set<string> | null = null): number[] {
	const cols = model.kurang[0]?.length ?? 0;
	const out = new Array(cols).fill(0);
	for (let i = 0; i < model.d.length; i++) {
		if (kodeSet && !kodeSet.has(model.d[i].kode)) continue;
		const row = model.kurang[i];
		for (let c = 0; c < cols; c++) out[c] += row[c];
	}
	return out;
}

export function urutSisa<T extends { sisa?: number | null; awal?: number | null; kec?: string }>(rows: T[]): T[] {
	return rows.slice().sort((a, b) => {
		const aNa = a.sisa === undefined || a.sisa === null;
		const bNa = b.sisa === undefined || b.sisa === null;
		if (aNa !== bNa) return aNa ? 1 : -1;
		if (!aNa && !bNa) {
			if (a.sisa !== b.sisa) return (b.sisa as number) - (a.sisa as number);
			const aa = a.awal ?? 0;
			const ba = b.awal ?? 0;
			if (aa !== ba) return ba - aa;
		}
		const ak = a.kec ?? '';
		const bk = b.kec ?? '';
		return ak < bk ? -1 : ak > bk ? 1 : 0;
	});
}
