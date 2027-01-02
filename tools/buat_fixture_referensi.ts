// @ts-nocheck
// Membangun ulang tests/fixtures/referensi-simulasi.json dari engine Svelte saat ini.
// Jalankan dari akar lopi_svelte: bun tools/buat_fixture_referensi.ts
import Papa from 'papaparse';
import { hitung, judul, ringkas, type Kecamatan } from '../src/lib/engine';
import { parseWaktuTempuh } from '../src/lib/waktu-tempuh';

const teksWaktu = await Bun.file('static/data/csv/waktu_tempuh.csv').text();
const waktu = parseWaktuTempuh(teksWaktu);

const teks = await Bun.file('static/data/csv/kecamatan_1026.csv').text();
const parsed = Papa.parse<Record<string, string>>(teks, { header: true, skipEmptyLines: true });
if (parsed.errors.length) throw new Error(`CSV tidak valid: ${parsed.errors[0].message}`);
const teksPusDesa = await Bun.file('static/data/csv/pus_desa_kecamatan.csv').text();
const pusDesaMap = new Map(
	Papa.parse<Record<string, string>>(teksPusDesa, { header: true, skipEmptyLines: true }).data.map((r) => [
		r.kode,
		String(r.pus_desa ?? '').split(';').filter((x) => x !== '').map(Number)
	])
);
const teksLuasAkses = await Bun.file('static/data/csv/luas_akses_kecamatan.csv').text();
const luasAksesMap = new Map(
	Papa.parse<Record<string, string>>(teksLuasAkses, { header: true, skipEmptyLines: true }).data.map((r) => [
		r.kode,
		{
			luas: String(r.luas_desa ?? '').split(';').filter((x) => x !== '').map(Number),
			akses: String(r.akses_menit ?? '').split(';').filter((x) => x !== '').map(Number),
			indeks: Number(r.indeks_akses) || 0
		}
	])
);
const num = (v: string | undefined) => (v === '' || v == null ? 0 : Number(v));
const wilayah: Kecamatan[] = parsed.data.map((r) => ({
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

const KASUS = [
	{ id: 'default-1250-3-s3-2031', pus: 1250, desa: 3, lingkup: 3, tahun: 2031 },
	{ id: '1250-3-s0-2031', pus: 1250, desa: 3, lingkup: 0, tahun: 2031 },
	{ id: '1250-3-s1-2031', pus: 1250, desa: 3, lingkup: 1, tahun: 2031 },
	{ id: '1250-3-s2-2031', pus: 1250, desa: 3, lingkup: 2, tahun: 2031 },
	{ id: '1000-5-s0-2031', pus: 1000, desa: 5, lingkup: 0, tahun: 2031 },
	{ id: '1000-5-s3-2031', pus: 1000, desa: 5, lingkup: 3, tahun: 2031 },
	{ id: '1000-5-s3-2027', pus: 1000, desa: 5, lingkup: 3, tahun: 2027 },
	{ id: '800-5-s3-2031', pus: 800, desa: 5, lingkup: 3, tahun: 2031 }
];

const kasus = KASUS.map((k) => {
	const m = hitung(basis, k.pus, k.desa, k.lingkup, k.tahun, waktu);
	const r = ringkas(m.d, 'semua')[0];
	return {
		...k,
		ringkasan: {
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
		}
	};
});

const namaJudul = [...new Set(wilayah.flatMap((r) => [r.prov, r.kab, r.kec]))].sort();
const judulMap: Record<string, string> = {};
for (const nama of namaJudul) judulMap[nama] = judul(nama);

const acuan = hitung(basis, 1250, 3, 3, 2031, waktu);
const fixture = {
	meta: {
		sumber: 'tools/buat_fixture_referensi.ts (src/lib/engine.ts)',
		catatan: 'Fixture agregat Non-PII untuk uji paritas engine Svelte model pemindahan ASN aktif + pensiun.'
	},
	info: {
		n_wilayah: wilayah.length,
		n_basis: basis.length,
		n_verifikasi: wilayah.filter((r) => r.verifikasi !== '').length,
		n_kab: new Set(basis.map((r) => r.kab)).size,
		sum_asn: basis.reduce((s, r) => s + r.asn, 0),
		sum_perlu_1250_3: acuan.d.reduce((s, r) => s + r.perlu, 0)
	},
	judul: judulMap,
	kasus
};

await Bun.write('tests/fixtures/referensi-simulasi.json', JSON.stringify(fixture, null, 2) + '\n');
console.log(`Fixture ditulis: ${kasus.length} kasus, ${Object.keys(judulMap).length} judul`);
