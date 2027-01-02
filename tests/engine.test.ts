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
	keputusan,
	kemampuanKecamatan,
	ubahPensiunTahun,
	pensiunTahun,
	pensiunKumulatif,
	desaSetara,
	W_MIN_DESA,
	LABEL_FORMASI
} from '../src/lib/engine.ts';
import { parseWaktuTempuh } from '../src/lib/waktu-tempuh.ts';

const csvText = await Bun.file('static/data/csv/kecamatan_1026.csv').text();
const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true });
const pusDesaText = await Bun.file('static/data/csv/pus_desa_kecamatan.csv').text();
const pusDesaMap = new Map(
	Papa.parse(pusDesaText, { header: true, skipEmptyLines: true }).data.map((r) => [
		r.kode,
		String(r.pus_desa ?? '').split(';').filter((x) => x !== '').map(Number)
	])
);
const luasAksesText = await Bun.file('static/data/csv/luas_akses_kecamatan.csv').text();
const luasAksesMap = new Map(
	Papa.parse(luasAksesText, { header: true, skipEmptyLines: true }).data.map((r) => [
		r.kode,
		{
			luas: String(r.luas_desa ?? '').split(';').filter((x) => x !== '').map(Number),
			akses: String(r.akses_menit ?? '').split(';').filter((x) => x !== '').map(Number),
			indeks: Number(r.indeks_akses) || 0
		}
	])
);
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
	lat: num(r.lat),
	pus_desa: pusDesaMap.get(r.kode) ?? [],
	luas_desa: luasAksesMap.get(r.kode)?.luas ?? [],
	akses_menit: luasAksesMap.get(r.kode)?.akses ?? [],
	indeks_akses: luasAksesMap.get(r.kode)?.indeks ?? 0
}));
const basis = wilayah.filter((r) => r.verifikasi === '');
const waktu = parseWaktuTempuh(await Bun.file('static/data/csv/waktu_tempuh.csv').text());
const fixture = JSON.parse(await Bun.file('tests/fixtures/referensi-simulasi.json').text());

const hitungUji = (b, pus, desa, lingkup, tahun) => hitung(b, pus, desa, lingkup, tahun, waktu);

const ringkasSatu = (d) => ringkas(d, 'semua')[0];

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
		expect(angka(22.5, 1)).toBe('22,5');
		expect(angka(NaN)).toBe('—');
		expect(persen(326, 1451)).toBe('22,5%');
		expect(persen(1, 0)).toBe('—');
	});
	test('matriks waktu tempuh jalan lengkap dan valid', () => {
		expect(waktu.n).toBe(1026);
		expect(waktu.kode.length).toBe(1026);
		expect(waktu.indeks.size).toBe(1026);
		for (const r of basis) {
			const i = waktu.indeks.get(r.kode);
			expect(i).toBeDefined();
			expect(waktu.menit[i * waktu.n + i]).toBe(0);
		}
		let nol = 0;
		for (let i = 0; i < waktu.menit.length; i++) if (waktu.menit[i] === 0) nol += 1;
		expect(nol).toBe(1026);
	});
	test('desaSetara mengalikan bobot PUS, luas, dan indeks akses', () => {
		const dasar = { pus: 1250, desa: 1, pus_desa: [1250], luas_desa: [10], indeks_akses: 0 };
		expect(desaSetara(dasar, 1250, 3)).toBeCloseTo(1, 6);
		expect(desaSetara({ ...dasar, pus_desa: [100] }, 1250, 3)).toBeCloseTo(0.5, 6);
		expect(desaSetara({ ...dasar, luas_desa: [20], indeks_akses: 1 }, 1250, 3)).toBeCloseTo(3, 6);
		expect(desaSetara({ ...dasar, luas_desa: [2], indeks_akses: 1 }, 1250, 3)).toBeCloseTo(0.75, 6);
	});
	test('mesin menolak pemanggilan tanpa matriks atau kode yang tidak dikenal', () => {
		expect(() => hitung(basis, 1250, 3, 3, 2031)).toThrow();
		expect(() => hitung([{ ...basis[0], kode: '00.00.00' }], 1250, 3, 3, 2031, waktu)).toThrow();
	});
	test('fixture referensi sesuai engine model pemindahan ASN aktif', () => {
		expect(fixture.meta?.catatan).toContain('pemindahan ASN aktif');
		expect(fixture.kasus?.length).toBeGreaterThan(0);
		for (const k of fixture.kasus) {
			const m = hitungUji(basis, k.pus, k.desa, k.lingkup, k.tahun);
			const r = ringkas(m.d, 'semua')[0];
			expect({
				asn: r.asn,
				perlu: r.perlu,
				awal: r.awal,
				pensiun: r.pensiun,
				aktif: r.aktif,
				pasca: r.pasca,
				alih: r.alih,
				masuk: r.masuk,
				sisa: r.sisa,
				lebih_pasca: r.lebih_pasca,
				lebih_akhir: r.lebih_akhir,
				kecamatan_sisa_pos: m.d.filter((x) => x.sisa > 0).length
			}).toEqual(k.ringkasan);
		}
	});
});

describe('model pemindahan ASN aktif + pensiun', () => {
	test('default 1250/3, antarprovinsi, 2031: angka utama dan invarian', () => {
		const m = hitungUji(basis, 1250, 3, 3, 2031);
		const d = m.d;
		const r = ringkasSatu(d);
		expect(r.perlu).toBe(3898);
		expect(r.awal).toBe(850);
		expect(r.pensiun).toBe(736);
		expect(r.aktif).toBe(3011);
		expect(r.pasca).toBe(1293);
		expect(r.alih).toBe(406);
		expect(r.masuk).toBe(406);
		expect(r.sisa).toBe(887);
		expect(r.lebih_pasca).toBe(406);
		expect(r.lebih_akhir).toBe(0);
		expect(d.filter((x) => x.sisa > 0).length).toBe(372);
		expect(d.filter((x) => x.pasca > 0).length).toBe(586);
		expect(d.reduce((s, x) => s + x.akhir, 0)).toBe(3011);
		for (const x of d) {
			expect(x.akhir).toBe(x.asn - x.pensiun - x.alih + x.masuk);
			expect(x.aktif).toBe(x.asn - x.pensiun);
			expect(x.pasca).toBe(Math.max(0, x.perlu - x.aktif));
			expect(x.lebih_pasca).toBe(Math.max(0, x.aktif - x.perlu));
			expect(x.sisa).toBe(Math.max(0, x.perlu - x.akhir));
			expect(x.lebih_akhir).toBe(Math.max(0, x.akhir - x.perlu));
			expect(x.alih).toBeLessThanOrEqual(x.lebih_pasca);
			expect(x.masuk).toBeLessThanOrEqual(x.pasca);
			expect(x.alih === 0 || x.masuk === 0).toBe(true);
			expect(x.perlu).toBeLessThanOrEqual(x.desa);
			expect(x.prioritas).toBe(x.butuh_pus > x.desa);
		}
		expect(colSumsKurang(m, null)).toEqual([850, 425, 554, 654, 769, 887]);
	});

	test('lingkup pemindahan: sisa, dipindahkan, kelebihan tersisa', () => {
		const models = [0, 1, 2, 3].map((i) => hitungUji(basis, 1250, 3, i, 2031));
		const rs = models.map((m) => ringkasSatu(m.d));
		expect(rs.map((r) => r.sisa)).toEqual([1293, 1083, 935, 887]);
		expect(rs.map((r) => r.alih)).toEqual([0, 210, 358, 406]);
		expect(rs.map((r) => r.lebih_akhir)).toEqual([406, 196, 48, 0]);
		expect(rs.map((r) => r.masuk)).toEqual([0, 210, 358, 406]);
		expect(models[0].arus.length).toBe(0);
		for (let i = 0; i < models.length; i++) {
			const m = models[i];
			expect(m.arus.reduce((s, a) => s + 1, 0)).toBe(rs[i].alih);
			if (i === 0) expect(rs[0].sisa).toBe(rs[0].pasca);
		}
	});

	test('skenario pembanding 1000/5, 2031', () => {
		const models = [0, 1, 2, 3].map((i) => hitungUji(basis, 1000, 5, i, 2031));
		const r = ringkasSatu(models[3].d);
		expect(r.perlu).toBe(3670);
		expect(r.awal).toBe(668);
		expect(r.pensiun).toBe(736);
		expect(r.pasca).toBe(1088);
		expect(r.alih).toBe(429);
		expect(r.sisa).toBe(659);
		expect(r.lebih_pasca).toBe(429);
		expect(r.lebih_akhir).toBe(0);
		expect(models[3].d.filter((x) => x.sisa > 0).length).toBe(293);
		expect(models.map((m) => ringkasSatu(m.d).sisa)).toEqual([1088, 899, 801, 659]);
		expect(models.map((m) => ringkasSatu(m.d).alih)).toEqual([0, 189, 287, 429]);
	});

	test('Sulawesi Barat menjadi provinsi pengirim neto pada default 2031', () => {
		const m = hitungUji(basis, 1250, 3, 3, 2031);
		const prov = ringkas(m.d, 'prov');
		const sw = prov.find((r) => r.prov === 'SULAWESI BARAT');
		expect(sw.asn).toBe(406);
		expect(sw.perlu).toBe(307);
		expect(sw.pensiun).toBe(51);
		expect(sw.aktif).toBe(355);
		expect(sw.pasca).toBe(37);
		expect(sw.alih).toBe(85);
		expect(sw.masuk).toBe(37);
		expect(sw.sisa).toBe(0);
		expect(sw.lebih_pasca).toBe(85);
		expect(sw.lebih_akhir).toBe(0);
		const pengirimNeto = prov.filter((r) => r.alih > r.masuk).map((r) => r.prov);
		expect(pengirimNeto).toEqual(['SULAWESI BARAT']);
		expect(prov.find((r) => r.prov === 'SULAWESI UTARA').masuk).toBe(4);
	});

	test('Pamboang: pensiun 2 pada 2027 masih mampu, 9 ASN dapat dipindahkan s.d. 2031', () => {
		const p = basis.find((r) => r.kec === 'PAMBOANG');
		const m27 = [0, 1, 2, 3].map((i) => hitungUji(basis, 1250, 3, i, 2027));
		const k27 = kemampuanKecamatan(p, 1250, 3, 2027, m27);
		expect(k27.asn_tercatat).toBe(15);
		expect(k27.kebutuhan_minimum).toBe(3);
		expect(k27.pensiun_tahun).toBe(2);
		expect(k27.pensiun_kumulatif).toBe(2);
		expect(k27.asn_tersisa).toBe(13);
		expect(k27.mampu).toBe(true);
		expect(k27.status).toBe('mampu');
		expect(k27.pasca).toBe(0);
		expect(k27.lebih_pasca).toBe(10);
		const m31 = [0, 1, 2, 3].map((i) => hitungUji(basis, 1250, 3, i, 2031));
		const row31 = m31[3].d.find((r) => r.kec === 'PAMBOANG');
		expect(row31.pensiun).toBe(3);
		expect(row31.aktif).toBe(12);
		expect(row31.lebih_pasca).toBe(9);
		expect(row31.alih).toBe(9);
		expect(row31.akhir).toBe(3);
		expect(row31.sisa).toBe(0);
	});

	test('Biringkanaya 2027: 2 pensiun, tidak mampu, dapat dibantu dari kecamatan lain', () => {
		const bir = basis.find((r) => r.kec === 'BIRINGKANAYA');
		const m27 = [0, 1, 2, 3].map((i) => hitungUji(basis, 1250, 3, i, 2027));
		const k = kemampuanKecamatan(bir, 1250, 3, 2027, m27);
		expect(k.asn_tercatat).toBe(10);
		expect(k.kebutuhan_minimum).toBe(11);
		expect(k.pensiun_tahun).toBe(2);
		expect(k.asn_tersisa).toBe(8);
		expect(k.mampu).toBe(false);
		expect(k.pasca).toBe(3);
		const l0 = k.lingkup[0];
		const l1 = k.lingkup[1];
		const l2 = k.lingkup[2];
		expect(l0.masuk).toBe(0);
		expect(l0.sisa).toBe(3);
		expect(l0.pendonor).toEqual([]);
		expect(l1.masuk).toBe(0);
		expect(l1.sisa).toBe(3);
		expect(l2.masuk).toBe(3);
		expect(l2.sisa).toBe(0);
		expect(l2.pendonor[0].kecamatan).toBe('Uluere');
		expect(l2.pendonor[0].jumlah).toBe(3);
	});

	test('skenario: mengubah pensiun 2027 di Pamboang menjadi 14', () => {
		const p = basis.find((r) => r.kec === 'PAMBOANG');
		const basisSk = ubahPensiunTahun(basis, p.kode, 2027, 14);
		const target = basisSk.find((r) => r.kode === p.kode);
		const models = [0, 1, 2, 3].map((i) => hitungUji(basisSk, 1250, 3, i, 2027));
		const k = kemampuanKecamatan(target, 1250, 3, 2027, models);
		expect(k.pensiun_tahun).toBe(14);
		expect(k.asn_tersisa).toBe(1);
		expect(k.mampu).toBe(false);
		expect(k.pasca).toBe(2);
		expect(k.lingkup[0].masuk).toBe(0);
		expect(k.lingkup[0].sisa).toBe(2);
		expect(k.lingkup[1].masuk).toBe(2);
		expect(k.lingkup[1].sisa).toBe(0);
	});

	test('pensiun tahunan dan kumulatif konsisten', () => {
		for (const th of [2027, 2028, 2029, 2030, 2031]) {
			const m = hitungUji(basis, 1000, 5, 3, th);
			const bup = bupTahunan(basis, th);
			const kol = colSumsKurang(m, null);
			expect(kol[kol.length - 1]).toBe(m.d.reduce((s, r) => s + r.sisa, 0));
			expect(kol[0]).toBe(m.d.reduce((s, r) => s + r.awal, 0));
			for (let i = 0; i < basis.length; i++) {
				expect(bup[i].reduce((s, v) => s + v, 0)).toBe(m.d[i].pensiun);
				expect(pensiunKumulatif(basis[i], th)).toBe(m.d[i].pensiun);
				if (i === 0) expect(bup[i][0]).toBe(basis[i].k27 + basis[i].k26);
			}
		}
		expect(pensiunTahun(basis[0], 2027)).toBe(basis[0].k26 + basis[0].k27);
	});

	test('arus tahap dan arusKab konsisten', () => {
		const m = hitungUji(basis, 1250, 3, 3, 2031);
		expect(m.arus.length).toBe(406);
		for (const a of m.arus) {
			const asal = m.d[a.asal];
			const tujuan = m.d[a.tujuan];
			expect(a.tahap).toBeGreaterThanOrEqual(1);
			expect(a.tahap).toBeLessThanOrEqual(3);
			if (a.tahap === 1) expect(asal.kab).toBe(tujuan.kab);
			if (a.tahap === 2) expect(asal.prov).toBe(tujuan.prov);
		}
		expect(m.arus.filter((a) => a.tahap === 3).length).toBe(48);
		const m1 = hitungUji(basis, 1250, 3, 1, 2031);
		expect(m1.arus.every((a) => m1.d[a.asal].kab === m1.d[a.tujuan].kab)).toBe(true);
		const m2 = hitungUji(basis, 1250, 3, 2, 2031);
		expect(m2.arus.every((a) => m2.d[a.asal].prov === m2.d[a.tujuan].prov)).toBe(true);
		const wajo = arusKab(m, { kab: 'WAJO' });
		expect(wajo.length).toBeGreaterThan(0);
		expect(wajo.every((r) => r.asn > 0)).toBe(true);
	});

	test('keputusan() memakai judul kolom baru', () => {
		const k = keputusan(ringkas(hitungUji(basis, 1250, 3, 3, 2031).d, ['prov', 'kab']));
		expect(k.length).toBe(81);
		expect(Object.keys(k[0])).toEqual([
			'Provinsi',
			'Kabupaten/kota',
			'ASN tercatat',
			'Kebutuhan minimum',
			LABEL_FORMASI.pensiun,
			LABEL_FORMASI.alih,
			LABEL_FORMASI.masuk,
			LABEL_FORMASI.awal,
			LABEL_FORMASI.pasca,
			LABEL_FORMASI.sisa
		]);
	});

	test('ambang batas bawah dan atas valid', () => {
		const min = hitungUji(basis, 700, 1, 3, 2031);
		const max = hitungUji(basis, 2000, 10, 3, 2031);
		const peta = new Map(basis.map((r) => [r.kode, r]));
		expect(min.d.every((r) => r.perlu === kebutuhanAsn(peta.get(r.kode), 700, 1).minimum)).toBe(true);
		expect(max.d.every((r) => r.perlu === kebutuhanAsn(peta.get(r.kode), 2000, 10).minimum)).toBe(true);
		expect(kebutuhanAsn(basis.find((r) => r.kec === 'BIRINGKANAYA'), 1250, 3)).toEqual({ dariPus: 22, dariDesa: 2, minimum: 11, terbatas: true });
		const talaud = basis.filter((r) => r.kab.includes('TALAUD'));
		expect(ringkasSatu(hitungUji(talaud, 1250, 3, 3, 2031).d).perlu).toBe(31);
		expect(kebutuhanAsn(basis.find((r) => r.kode === '76.03.04'), 1250, 3)).toEqual({ dariPus: 1, dariDesa: 4, minimum: 4, terbatas: false });
		expect(desaSetara(talaud[0], 1250, 3)).toBeGreaterThanOrEqual(talaud[0].desa * W_MIN_DESA * 0.5);
		expect(() => hitungUji(basis, 500, 3, 3, 2031)).toThrow();
		expect(() => hitungUji(basis, 1250, 3, 4, 2031)).toThrow();
		expect(() => hitungUji(basis, 1250, 3, 3, 2032)).toThrow();
	});
});
