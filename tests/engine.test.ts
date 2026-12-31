// @ts-nocheck
import { describe, expect, test } from 'bun:test';
import Papa from 'papaparse';
import {
	hitung,
	judul,
	angka,
	persen,
	kebutuhanAsn,
	ringkas,
	arusKab,
	bupTahunan,
	colSumsKurang,
	keputusan
} from '../src/lib/engine.ts';

const csvText = await Bun.file('static/data/csv/kecamatan_1026.csv').text();
const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true });
const num = (v) => (v === '' ? NaN : Number(v));
const wilayah = parsed.data.map((r) => ({
	prov: r.prov,
	kab: r.kab,
	kec: r.kec,
	desa: num(r.desa),
	pus: num(r.pus),
	asn: num(r.asn),
	non: num(r.non),
	k26: num(r.k26),
	k27: num(r.k27),
	k28: num(r.k28),
	k29: num(r.k29),
	k30: num(r.k30),
	k31: num(r.k31),
	faskes: num(r.faskes),
	rs: num(r.rs),
	baru: num(r.baru),
	kbpp: num(r.kbpp),
	modern: num(r.modern),
	unmet: num(r.unmet),
	verifikasi: r.verifikasi ?? '',
	kode: r.kode,
	lon: num(r.lon),
	lat: num(r.lat)
}));
const basis = wilayah.filter((r) => r.verifikasi === '');
const fixture = JSON.parse(await Bun.file('tests/fixtures/referensi-simulasi.json').text());

describe('data dasar', () => {
	test('jumlah wilayah, basis, verifikasi, kabupaten, ASN', () => {
		expect(wilayah.length).toBe(fixture.info.n_wilayah);
		expect(basis.length).toBe(fixture.info.n_basis);
		expect(wilayah.filter((r) => r.verifikasi !== '').length).toBe(fixture.info.n_verifikasi);
		expect(new Set(basis.map((r) => r.kab)).size).toBe(fixture.info.n_kab);
		expect(basis.reduce((s, r) => s + r.asn, 0)).toBe(fixture.info.sum_asn);
		expect(wilayah.every((r) => Number.isFinite(r.lon) && Number.isFinite(r.lat))).toBe(true);
	});
	test('judul() sama dengan tools::toTitleCase R', () => {
		const beda = [];
		for (const [k, v] of Object.entries(fixture.judul)) {
			if (judul(k) !== v) beda.push(`${k} => ${judul(k)} (R: ${v})`);
		}
		expect(beda).toEqual([]);
	});
	test('format angka dan persen', () => {
		expect(angka(1014)).toBe('1.014');
		expect(angka(29.5, 1)).toBe('29,5');
		expect(angka(NaN)).toBe('—');
		expect(persen(299, 1014)).toBe('29,5%');
		expect(persen(1, 0)).toBe('—');
	});
});

describe('paritas mesin simulasi vs R', () => {
	for (const k of fixture.kasus) {
		test(`kasus ${k.id}`, () => {
			const m = hitung(basis, k.pus, k.desa, k.lingkup, k.tahun);
			const d = m.d;
			const ring = k.ringkas;
			expect(d.reduce((s, r) => s + r.perlu, 0)).toBe(ring.perlu);
			expect(d.reduce((s, r) => s + r.bup, 0)).toBe(ring.bup);
			expect(d.reduce((s, r) => s + r.tetap, 0)).toBe(ring.tetap);
			expect(d.reduce((s, r) => s + r.alih, 0)).toBe(ring.alih);
			expect(d.reduce((s, r) => s + r.masuk, 0)).toBe(ring.masuk);
			expect(d.reduce((s, r) => s + r.awal, 0)).toBe(ring.awal);
			expect(d.reduce((s, r) => s + r.sisa, 0)).toBe(ring.sisa);
			expect(d.reduce((s, r) => s + r.akhir, 0)).toBe(ring.akhir);
			expect(d.filter((r) => r.awal > 0).length).toBe(ring.n_awal_pos);
			expect(d.filter((r) => r.sisa > 0).length).toBe(ring.n_sisa_pos);
			expect(d.filter((r) => r.prioritas).length).toBe(ring.n_prioritas);
			const kol = colSumsKurang(m, null);
			const labels = [2026, ...Array.from({ length: k.tahun - 2026 }, (_, i) => 2027 + i)];
			expect(kol).toEqual(labels.map((t) => ring.kurang[String(t)]));
			const tahap = [0, 0, 0];
			for (const a of m.arus) tahap[a.tahap - 1] += 1;
			expect(tahap).toEqual(ring.tahap);
			for (const r of d) {
				expect(r.akhir).toBe(r.asn - r.alih + r.masuk);
				expect(r.awal - r.sisa).toBe(r.masuk);
				expect(r.tetap).toBe(r.bup - r.alih);
				expect(r.perlu).toBeLessThanOrEqual(r.desa);
				expect(r.prioritas).toBe(r.butuh_pus > r.desa);
				expect(r.akhir).toBeGreaterThanOrEqual(Math.min(r.perlu, r.asn));
			}
			if (k.id === 'default-1250-3-s3' || k.id === '1000-5-s3') {
				expect(d.filter((r) => r.prioritas).reduce((s, r) => s + r.sisa, 0)).toBe(0);
			}
			for (const exp of k.prov) {
				const got = ringkas(d, 'prov').find((r) => r.prov === exp.prov);
				expect(got).toBeDefined();
				for (const key of ['asn', 'perlu', 'bup', 'tetap', 'alih', 'masuk', 'awal', 'sisa']) expect(got[key]).toBe(exp[key]);
			}
			for (const exp of k.contoh) {
				const got = d.find((r) => r.kode === exp.kode);
				expect(got).toBeDefined();
				for (const key of ['perlu', 'butuh_pus', 'prioritas', 'bup', 'tetap', 'alih', 'masuk', 'awal', 'sisa', 'akhir', 'asn']) expect(got[key]).toBe(exp[key]);
			}
			if (k.arus) {
				const expMap = new Map();
				for (const a of k.arus) {
					const key = `${a.tahun}|${a.asal}|${a.tujuan}|${a.tahap}`;
					expMap.set(key, (expMap.get(key) ?? 0) + a.formasi);
				}
				const gotMap = new Map();
				for (const a of m.arus) {
					const key = `${a.tahun}|${d[a.asal].kode}|${d[a.tujuan].kode}|${a.tahap}`;
					gotMap.set(key, (gotMap.get(key) ?? 0) + 1);
				}
				expect(gotMap.size).toBe(expMap.size);
				for (const [key, val] of expMap) expect(gotMap.get(key)).toBe(val);
			}
			if (k.kab) {
				const kab = ringkas(d, ['prov', 'kab']);
				expect(kab.length).toBe(k.kab.length);
				for (const exp of k.kab) {
					const got = kab.find((r) => r.prov === exp.prov && r.kab === exp.kab);
					expect(got).toBeDefined();
					for (const key of ['asn', 'perlu', 'bup', 'tetap', 'alih', 'masuk', 'awal', 'sisa']) expect(got[key]).toBe(exp[key]);
				}
			}
			if (k.kurang_penuh) {
				expect(m.kurang.length).toBe(k.kurang_penuh.length);
				for (let i = 0; i < k.kurang_penuh.length; i++) expect(Array.from(m.kurang[i])).toEqual(k.kurang_penuh[i]);
			}
		});
	}
});

describe('acuan tambahan versi Shiny', () => {
	test('Biringkanaya: batas kapasitas desa dan prioritas', () => {
		const bir = basis.find((r) => r.kec === 'BIRINGKANAYA');
		expect(kebutuhanAsn(bir, 1250, 3)).toEqual({ dariPus: 22, dariDesa: 4, minimum: 11, terbatas: true });
		const row = hitung(basis, 1250, 3, 3, 2031).d.find((r) => r.kec === 'BIRINGKANAYA');
		expect([row.perlu, row.butuh_pus, row.awal, row.masuk, row.sisa, row.prioritas]).toEqual([11, 22, 1, 1, 0, true]);
	});
	test('arus_kab: Wajo ke Kota Makassar dan Sulawesi Utara', () => {
		const m = hitung(basis, 1000, 5, 3, 2031);
		const d = m.d;
		expect(d.filter((r) => r.prov === 'SULAWESI UTARA').reduce((s, r) => s + r.sisa, 0)).toBe(239);
		expect(d.filter((r) => r.prov === 'SULAWESI BARAT').reduce((s, r) => s + r.alih - r.masuk, 0)).toBe(34);
		expect(d.filter((r) => r.kab === 'WAJO').reduce((s, r) => s + r.alih, 0)).toBe(30);
		expect(d.filter((r) => r.kab === 'KOTA MAKASSAR').reduce((s, r) => s + r.masuk, 0)).toBe(18);
		const a = arusKab(m, { kab: 'WAJO' });
		expect(a.filter((r) => r.dari === 'WAJO' && r.ke === 'KOTA MAKASSAR').reduce((s, r) => s + r.formasi, 0)).toBe(6);
	});
	test('bupTahunan konsisten dengan bup akumulatif', () => {
		for (const th of [2027, 2028, 2029, 2030, 2031]) {
			const m = hitung(basis, 1000, 5, 3, th);
			const bup = bupTahunan(basis, th);
			const kol = colSumsKurang(m, null);
			expect(kol[kol.length - 1]).toBe(m.d.reduce((s, r) => s + r.sisa, 0));
			for (let i = 0; i < basis.length; i++) {
				expect(bup[i].reduce((s, v) => s + v, 0)).toBe(m.d[i].bup);
				if (i === 0) expect(bup[i][0]).toBe(basis[i].k27 + basis[i].k26);
			}
		}
	});
	test('keputusan() memakai judul kolom yang sama', () => {
		const k = keputusan(ringkas(hitung(basis, 1250, 3, 3, 2031).d, ['prov', 'kab']));
		expect(k.length).toBe(81);
		expect(Object.keys(k[0])).toEqual([
			'Provinsi',
			'Kabupaten/kota',
			'ASN tercatat',
			'Kebutuhan minimum',
			'Formasi kosong karena pensiun',
			'Diisi oleh ASN di kecamatan asal',
			'Diusulkan ke kecamatan lain',
			'Diterima dari kecamatan lain',
			'Kekurangan awal',
			'Sisa kekurangan'
		]);
	});
	test('ambang batas bawah dan atas valid', () => {
		const min = hitung(basis, 700, 1, 3, 2031);
		const max = hitung(basis, 2000, 10, 3, 2031);
		expect(min.d.every((r) => r.perlu === Math.min(r.desa, Math.max(1, Math.ceil(r.pus / 700), Math.ceil(r.desa))))).toBe(true);
		expect(max.d.every((r) => r.perlu === Math.min(r.desa, Math.max(1, Math.ceil(r.pus / 2000), Math.ceil(r.desa / 10))))).toBe(true);
	});
});
