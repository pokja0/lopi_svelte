// @ts-nocheck
// Menyusun static/data/csv/pus_desa_kecamatan.csv dari master_desa.csv (PUS November 2026).
// Sumber: ide-03-komposisi-pkb (Deepseek)/output/tabel/master_desa.csv
// Jalankan dari akar lopi_svelte: bun tools/ekspor_pus_desa.ts [path-master_desa.csv]
import Papa from 'papaparse';

const sumber = process.argv[2] ?? '../../ide-03-komposisi-pkb (Deepseek)/output/tabel/master_desa.csv';
const teksKec = await Bun.file('static/data/csv/kecamatan_1026.csv').text();
const teksDesa = await Bun.file(sumber).text();
const kec = Papa.parse<Record<string, string>>(teksKec, { header: true, skipEmptyLines: true }).data;
const desa = Papa.parse<Record<string, string>>(teksDesa, { header: true, skipEmptyLines: true }).data;

const norm = (v: unknown) =>
	String(v ?? '')
		.toUpperCase()
		.replace(/[^A-Z0-9 ]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
const kunci = (p: unknown, k: unknown, c: unknown) => `${norm(p)}|${norm(k)}|${norm(c)}`;

const peta = new Map<string, { desa: number[]; pus: number }>();
for (const r of desa) {
	const kk = kunci(r.p, r.k, r.c);
	const o = peta.get(kk) ?? { desa: [], pus: 0 };
	const nilai = Number(r.PUS) || 0;
	o.desa.push(nilai);
	o.pus += nilai;
	peta.set(kk, o);
}

const baris: string[] = ['kode,pus_desa'];
let totalDesa = 0;
let totalPus = 0;
const padDesa: string[] = [];
for (const r of kec) {
	const kk = kunci(r.prov, r.kab, r.kec);
	const o = peta.get(kk);
	if (!o) throw new Error(`Kecamatan tidak ditemukan di master_desa: ${r.kode} ${r.kab} ${r.kec}`);
	const jumlahDesa = Number(r.desa) || 0;
	const daftar = o.desa.slice();
	if (daftar.length < jumlahDesa) {
		padDesa.push(`${r.kode} ${r.kec} (${jumlahDesa - daftar.length} desa tanpa baris PUS)`);
		while (daftar.length < jumlahDesa) daftar.push(0);
	}
	if (daftar.length > jumlahDesa) {
		throw new Error(`Jumlah desa master melebihi K/0: ${r.kode} ${r.kec} (${daftar.length} > ${jumlahDesa})`);
	}
	const jumlahPus = daftar.reduce((s, v) => s + v, 0);
	if (jumlahPus !== Number(r.pus)) {
		throw new Error(`Total PUS tidak cocok: ${r.kode} ${r.kec} master=${jumlahPus} K/0=${r.pus}`);
	}
	totalDesa += daftar.length;
	totalPus += jumlahPus;
	baris.push(`${r.kode},"${daftar.join(';')}"`);
}

await Bun.write('static/data/csv/pus_desa_kecamatan.csv', baris.join('\n') + '\n');
console.log(`pus_desa_kecamatan.csv: ${kec.length} kecamatan, ${totalDesa} desa, ${totalPus} PUS`);
if (padDesa.length) console.log('Desa tanpa baris PUS (diisi 0):', padDesa.join('; '));
