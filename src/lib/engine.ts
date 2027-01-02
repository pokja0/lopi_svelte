// Mesin simulasi LOPI PKB versi Svelte.
// Model: memindahkan ASN aktif dari kecamatan yang masih berlebih setelah
// memperhitungkan pensiun sampai tahun terpilih ke kecamatan yang kekurangan.
// Semua fungsi deterministik dan tidak bergantung pada browser.

import type { MatriksWaktu } from './waktu-tempuh';

export const RENTANG_PUS: readonly [number, number] = [700, 2000];
export const RENTANG_DESA: readonly [number, number] = [1, 10];
/** Bobot minimum PUS satu desa pada perhitungan desa setara berbobot (50%). */
export const W_MIN_DESA = 0.5;
/** Luas acuan satu desa/kelurahan (km2) untuk faktor luas. */
export const L_REF_KM2 = 10;
/** Faktor luas minimum dan maksimum per desa/kelurahan. */
export const W_LUAS_MIN = 0.5;
export const W_LUAS_MAKS = 2;
/** Bobot indeks akses (0-1) pada faktor akses. */
export const BETA_AKSES = 0.5;
export const LINGKUP_NAMA = ['Tanpa pemindahan', 'Dalam kabupaten/kota', 'Dalam provinsi', 'Antarprovinsi'] as const;
export const JALUR = ['Satu kabupaten/kota', 'Lintas kabupaten/kota', 'Lintas provinsi'] as const;
export const PIHAK = [
	'Pemda dan OPD',
	'Perwakilan BKKBN provinsi dan Pemda',
	'Dua eselon II, koordinasi BKN dan KemenPANRB'
] as const;

export const LABEL_FORMASI = {
	asn: 'ASN tercatat',
	perlu: 'Kebutuhan minimum',
	pensiun: 'Pensiun s.d. tahun',
	alih: 'Dapat dipindahkan ke kecamatan lain',
	masuk: 'Dapat diterima dari kecamatan lain',
	awal: 'Kekurangan awal',
	pasca: 'Kekurangan setelah pensiun',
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
	/** Jumlah PUS tiap desa/kelurahan (opsional; dipakai untuk bobot desa setara). */
	pus_desa?: number[];
	/** Luas tiap desa/kelurahan dalam km2 (urutannya sama dengan pus_desa). */
	luas_desa?: number[];
	/** Waktu tempuh desa ke pusat kecamatan dalam menit (urutannya sama dengan pus_desa). */
	akses_menit?: number[];
	/** Indeks akses kecamatan 0-1 (0 = paling mudah, 1 = paling sulit). */
	indeks_akses?: number;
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
	pensiun: number;
	aktif: number;
	alih: number;
	masuk: number;
	awal: number;
	pasca: number;
	sisa: number;
	lebih_pasca: number;
	lebih_akhir: number;
	akhir: number;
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

/**
 * Jumlah desa setara berbobot. Tiap desa berbobot PUS_desa / (pus/desa) dengan
 * lantai wMin, dikali faktor luas (luas_desa / L_REF_KM2, dibatasi W_LUAS_MIN-
 * W_LUAS_MAKS) dan faktor akses (1 + BETA_AKSES x indeks_akses kecamatan).
 */
export function desaSetara(
	row: Pick<Kecamatan, 'pus' | 'desa' | 'pus_desa' | 'luas_desa' | 'indeks_akses'>,
	pus: number,
	desa: number,
	wMin = W_MIN_DESA
): number {
	const acuan = pus / desa;
	const daftar = row.pus_desa ?? [];
	const luas = row.luas_desa ?? [];
	const indeks = Number.isFinite(Number(row.indeks_akses))
		? Math.max(0, Math.min(1, Number(row.indeks_akses)))
		: 0;
	const fAkses = 1 + BETA_AKSES * indeks;
	let total = 0;
	if (daftar.length) {
		for (let i = 0; i < daftar.length; i++) {
			const p = Number.isFinite(Number(daftar[i])) ? Number(daftar[i]) : 0;
			const wP = acuan > 0 ? Math.max(wMin, Math.min(1, p / acuan)) : 1;
			const l = Number(luas[i]);
			const wL = Number.isFinite(l) && l > 0 ? Math.max(W_LUAS_MIN, Math.min(W_LUAS_MAKS, l / L_REF_KM2)) : 1;
			total += wP * wL;
		}
		if (daftar.length < row.desa) total += (row.desa - daftar.length) * wMin;
		return total * fAkses;
	}
	const rasio = row.desa > 0 ? row.pus / row.desa : 0;
	const bobot = acuan > 0 ? Math.max(wMin, Math.min(1, rasio / acuan)) : 1;
	return row.desa * bobot * fAkses;
}

export function kebutuhanAsn(
	row: Pick<Kecamatan, 'pus' | 'desa' | 'pus_desa' | 'luas_desa' | 'indeks_akses'>,
	pus: number,
	desa: number,
	wMin = W_MIN_DESA
): Kebutuhan {
	const dariPus = Math.ceil(row.pus / pus);
	const dariDesa = Math.ceil(desaSetara(row, pus, desa, wMin) / desa);
	const minimum = Math.min(row.desa, Math.max(1, dariPus, dariDesa));
	return { dariPus, dariDesa, minimum, terbatas: dariPus > row.desa };
}

type KunciPensiun = 'k26' | 'k27' | 'k28' | 'k29' | 'k30' | 'k31';

/** Jumlah pensiun pada satu tahun. Tahun 2027 memasukkan tunggakan BUP hingga 2026. */
export function pensiunTahun(row: Pick<Kecamatan, KunciPensiun>, tahun: number): number {
	const kunci = `k${tahun - 2000}` as KunciPensiun;
	const v = Number(row[kunci]) || 0;
	return tahun === 2027 ? v + (Number(row.k26) || 0) : v;
}

/** Jumlah pensiun kumulatif 2027 sampai tahun terpilih. */
export function pensiunKumulatif(row: Pick<Kecamatan, KunciPensiun>, tahun: number): number {
	let total = 0;
	for (let t = 2027; t <= tahun; t++) total += pensiunTahun(row, t);
	return total;
}

interface Konteks {
	n: number;
	kb: Kebutuhan[];
	butuh: number[];
	prioritas: boolean[];
	pusArr: number[];
	kab: Int32Array;
	prov: Int32Array;
	waktu: MatriksWaktu;
	barisWaktu: Int32Array;
	kolomWaktu: Int32Array;
}

function siapkanKonteks(basis: Kecamatan[], pus: number, desa: number, waktu: MatriksWaktu): Konteks {
	const n = basis.length;
	const kb = basis.map((r) => kebutuhanAsn(r, pus, desa));
	const butuh = kb.map((k) => k.minimum);
	const prioritas = kb.map((k) => k.terbatas);
	const pusArr = basis.map((r) => r.pus);
	const kabIdMap = new Map<string, number>();
	const provIdMap = new Map<string, number>();
	const kab = new Int32Array(n);
	const prov = new Int32Array(n);
	const barisWaktu = new Int32Array(n);
	const kolomWaktu = new Int32Array(n);
	for (let i = 0; i < n; i++) {
		const idx = waktu.indeks.get(basis[i].kode);
		if (idx === undefined) throw new Error(`Kode kecamatan tidak ada pada matriks waktu tempuh: ${basis[i].kode}`);
		barisWaktu[i] = idx;
		kolomWaktu[i] = idx;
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
	return { n, kb, butuh, prioritas, pusArr, kab, prov, waktu, barisWaktu, kolomWaktu };
}

function satuHorizon(basis: Kecamatan[], ctx: Konteks, lingkup: number, tahun: number): { d: HasilRow[]; arus: Arus[] } {
	const { n, kb, butuh, prioritas, pusArr, kab, prov, waktu, barisWaktu, kolomWaktu } = ctx;
	const nWaktu = waktu.n;
	const menitWaktu = waktu.menit;
	const bup = new Float64Array(n);
	const aktif = new Float64Array(n);
	const pasca = new Int32Array(n);
	const lebihPasca = new Int32Array(n);
	const awal = new Int32Array(n);
	for (let i = 0; i < n; i++) {
		const r = basis[i];
		bup[i] = pensiunKumulatif(r, tahun);
		aktif[i] = r.asn - bup[i];
		awal[i] = Math.max(0, butuh[i] - r.asn);
		const selisih = butuh[i] - aktif[i];
		pasca[i] = Math.max(0, selisih);
		lebihPasca[i] = Math.max(0, -selisih);
	}

	const stok = Float64Array.from(aktif);
	const sisaDonor = Int32Array.from(lebihPasca);
	const sisaTujuan = Int32Array.from(pasca);
	const arus: Arus[] = [];

	for (let j = 1; j <= lingkup; j++) {
		for (let s = 0; s < n; s++) {
			let persediaan = sisaDonor[s];
			if (persediaan <= 0) continue;
			const barisS = barisWaktu[s] * nWaktu;
			while (persediaan > 0) {
				let terbaik = -1;
				let terPrioritas = 0;
				let terWaktu = Infinity;
				let terRasio = -Infinity;
				let terPus = -Infinity;
				for (let k = 0; k < n; k++) {
					if (sisaTujuan[k] <= 0) continue;
					if (j === 1 && kab[k] !== kab[s]) continue;
					if (j === 2 && prov[k] !== prov[s]) continue;
					const pri = prioritas[k] ? 1 : 0;
					const waktuTempuh = menitWaktu[barisS + kolomWaktu[k]];
					const rasio = butuh[k] / Math.max(stok[k], 0.5);
					const p = pusArr[k];
					let lebihBaik = false;
					if (terbaik === -1) {
						lebihBaik = true;
					} else if (pri !== terPrioritas) {
						lebihBaik = pri > terPrioritas;
					} else if (waktuTempuh !== terWaktu) {
						lebihBaik = waktuTempuh < terWaktu;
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
						terWaktu = waktuTempuh;
						terRasio = rasio;
						terPus = p;
					}
				}
				if (terbaik < 0) break;
				sisaDonor[s] -= 1;
				persediaan -= 1;
				sisaTujuan[terbaik] -= 1;
				stok[terbaik] += 1;
				arus.push({ tahun, asal: s, tujuan: terbaik, tahap: j });
			}
		}
	}

	const alih = new Int32Array(n);
	const masuk = new Int32Array(n);
	for (const a of arus) {
		alih[a.asal] += 1;
		masuk[a.tujuan] += 1;
	}

	const d: HasilRow[] = basis.map((r, i) => {
		const akhir = aktif[i] - alih[i] + masuk[i];
		return {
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
			pensiun: bup[i],
			aktif: aktif[i],
			alih: alih[i],
			masuk: masuk[i],
			awal: awal[i],
			pasca: pasca[i],
			sisa: Math.max(0, butuh[i] - akhir),
			lebih_pasca: lebihPasca[i],
			lebih_akhir: Math.max(0, akhir - butuh[i]),
			akhir
		};
	});
	return { d, arus };
}

export function hitung(
	basis: Kecamatan[],
	pus: number,
	desa: number,
	lingkup: number,
	tahun: number,
	waktu: MatriksWaktu
): Model {
	if (pus < RENTANG_PUS[0] || pus > RENTANG_PUS[1]) throw new Error(`PUS di luar rentang: ${pus}`);
	if (desa < RENTANG_DESA[0] || desa > RENTANG_DESA[1]) throw new Error(`Desa di luar rentang: ${desa}`);
	if (![0, 1, 2, 3].includes(lingkup)) throw new Error(`Lingkup tidak valid: ${lingkup}`);
	if (tahun < 2027 || tahun > 2031 || !Number.isInteger(tahun)) throw new Error(`Tahun tidak valid: ${tahun}`);
	if (!waktu) throw new Error('Matriks waktu tempuh belum dimuat');

	const ctx = siapkanKonteks(basis, pus, desa, waktu);
	const th: number[] = [];
	for (let t = 2027; t <= tahun; t++) th.push(t);
	const kolomTahun = th.length + 1;
	const kurang: Float64Array[] = Array.from({ length: ctx.n }, () => new Float64Array(kolomTahun));
	for (let i = 0; i < ctx.n; i++) kurang[i][0] = Math.max(0, ctx.butuh[i] - basis[i].asn);

	let akhir: { d: HasilRow[]; arus: Arus[] } | null = null;
	for (let ti = 0; ti < th.length; ti++) {
		const res = satuHorizon(basis, ctx, lingkup, th[ti]);
		for (let i = 0; i < ctx.n; i++) kurang[i][ti + 1] = res.d[i].sisa;
		if (ti === th.length - 1) akhir = res;
	}
	return { d: akhir!.d, arus: akhir!.arus, kurang, tahun };
}

export function ringkas<T extends Record<string, any>>(d: T[], kol: string | string[]): Record<string, any>[] {
	const cols = Array.isArray(kol) ? kol : [kol];
	const jumlahKol = ['asn', 'perlu', 'pensiun', 'aktif', 'alih', 'masuk', 'awal', 'pasca', 'sisa', 'lebih_pasca', 'lebih_akhir'];
	const map = new Map<string, Record<string, any>>();
	for (const r of d) {
		const key = cols.map((c) => String(r[c])).join('\u0000');
		let z = map.get(key);
		if (!z) {
			z = {};
			for (const c of cols) z[c] = r[c];
			for (const c of jumlahKol) z[c] = 0;
			map.set(key, z);
		}
		for (const c of jumlahKol) z[c] += Number(r[c]) || 0;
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
	asn: number;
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
				asn: 0
			};
			map.set(key, row);
		}
		row.asn += 1;
	}
	const rows = [...map.values()];
	rows.sort((a, b) => {
		if (a.tahun !== b.tahun) return a.tahun - b.tahun;
		if (a.asn !== b.asn) return b.asn - a.asn;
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
	return rows.map((r) => th.map((yr) => pensiunTahun(r, yr)));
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

/** Salin basis dengan mengubah jumlah pensiun pada satu tahun untuk satu kecamatan. */
export function ubahPensiunTahun(basis: Kecamatan[], kode: string, tahun: number, jumlah: number): Kecamatan[] {
	if (tahun < 2027 || tahun > 2031) throw new Error(`Tahun tidak valid: ${tahun}`);
	const nilai = Math.max(0, Math.trunc(jumlah));
	return basis.map((r) => {
		if (r.kode !== kode) return r;
		const o = { ...r };
		if (tahun === 2027) {
			o.k26 = 0;
			o.k27 = nilai;
		} else {
			const kunci = `k${tahun - 2000}` as KunciPensiun;
			o[kunci] = nilai;
		}
		return o;
	});
}

export interface PendonorRow {
	kode: string;
	kecamatan: string;
	kabupaten_kota: string;
	provinsi: string;
	jumlah: number;
}

export interface KemampuanLingkup {
	lingkup: number;
	nama: string;
	masuk: number;
	alih: number;
	sisa: number;
	lebih_akhir: number;
	asn_akhir: number | null;
	pendonor: PendonorRow[];
	tujuan: PendonorRow[];
}

export interface KemampuanKecamatan {
	kode: string;
	kecamatan: string;
	kabupaten_kota: string;
	provinsi: string;
	tahun: number;
	asn_tercatat: number;
	kebutuhan_minimum: number;
	pensiun_tahun: number;
	pensiun_kumulatif: number;
	asn_tersisa: number;
	pasca: number;
	lebih_pasca: number;
	mampu: boolean;
	status: 'mampu' | 'perlu_bantuan';
	lingkup: KemampuanLingkup[];
}

function daftarArus(model: Model, indeks: number, arah: 'masuk' | 'keluar'): PendonorRow[] {
	const map = new Map<string, PendonorRow>();
	for (const a of model.arus) {
		const cocok = arah === 'masuk' ? a.tujuan === indeks : a.asal === indeks;
		if (!cocok) continue;
		const lain = model.d[arah === 'masuk' ? a.asal : a.tujuan];
		if (!lain) continue;
		const row = map.get(lain.kode) ?? {
			kode: lain.kode,
			kecamatan: judul(lain.kec),
			kabupaten_kota: judul(lain.kab),
			provinsi: judul(lain.prov),
			jumlah: 0
		};
		row.jumlah += 1;
		map.set(lain.kode, row);
	}
	return [...map.values()].sort((a, b) => (b.jumlah - a.jumlah) || a.kecamatan.localeCompare(b.kecamatan, 'id'));
}

/** Kemampuan satu kecamatan setelah pensiun dan hasil pemindahan untuk empat lingkup. */
export function kemampuanKecamatan(
	target: Kecamatan,
	pus: number,
	desa: number,
	tahun: number,
	models: Model[]
): KemampuanKecamatan {
	const kb = kebutuhanAsn(target, pus, desa);
	const bup = pensiunKumulatif(target, tahun);
	const aktif = target.asn - bup;
	const pasca = Math.max(0, kb.minimum - aktif);
	const lebihPasca = Math.max(0, aktif - kb.minimum);
	const lingkup: KemampuanLingkup[] = models.map((model, i) => {
		const indeks = model.d.findIndex((r) => r.kode === target.kode);
		const row = indeks >= 0 ? model.d[indeks] : null;
		return {
			lingkup: i,
			nama: LINGKUP_NAMA[i],
			masuk: row?.masuk ?? 0,
			alih: row?.alih ?? 0,
			sisa: row?.sisa ?? pasca,
			lebih_akhir: row?.lebih_akhir ?? lebihPasca,
			asn_akhir: row?.akhir ?? aktif,
			pendonor: indeks >= 0 ? daftarArus(model, indeks, 'masuk') : [],
			tujuan: indeks >= 0 ? daftarArus(model, indeks, 'keluar') : []
		};
	});
	return {
		kode: target.kode,
		kecamatan: judul(target.kec),
		kabupaten_kota: judul(target.kab),
		provinsi: judul(target.prov),
		tahun,
		asn_tercatat: target.asn,
		kebutuhan_minimum: kb.minimum,
		pensiun_tahun: pensiunTahun(target, tahun),
		pensiun_kumulatif: bup,
		asn_tersisa: aktif,
		pasca,
		lebih_pasca: lebihPasca,
		mampu: pasca === 0,
		status: pasca === 0 ? 'mampu' : 'perlu_bantuan',
		lingkup
	};
}
