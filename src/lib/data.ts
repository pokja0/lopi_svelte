import Papa from 'papaparse';
import { asset } from '$app/paths';
import { judul, type Kecamatan } from './engine';

const n = (v: string | undefined) => (v === '' || v == null ? 0 : Number(v));
const s = (v: string | undefined) => v ?? '';
const bool = (v: string | undefined) => String(v).toUpperCase() === 'TRUE';

async function muatCsv(nama: string): Promise<Record<string, string>[]> {
	const res = await fetch(asset(`data/csv/${nama}` as never));
	if (!res.ok) throw new Error(`Gagal memuat data/csv/${nama} (${res.status})`);
	const teks = await res.text();
	const out = Papa.parse<Record<string, string>>(teks, { header: true, skipEmptyLines: true });
	if (out.errors.length && out.data.length === 0) throw new Error(`CSV tidak terbaca: ${nama}`);
	return out.data;
}

export interface WilayahFilterRow {
	kode: string;
	prov: string;
	kab: string;
	kec: string;
	nama_kab: string;
}

export interface DataBundle {
	wilayah: Kecamatan[];
	basis: Kecamatan[];
	wilayahUrut: WilayahFilterRow[];
	profil: any[];
	pensiun: any[];
	mutu: any[];
	sdm: any[];
	sdm_usia: any[];
	capaian_kec: any[];
	domisili: any[];
	capaian: any[];
	model: any[];
	cpns: any[];
	petaJabatan: any[];
	jenjang: string[];
	rawan: any[];
	non: any[];
	beban: any[];
}

export async function muatData(): Promise<DataBundle> {
	const [kecR, rawanR, nonR, profilR, pensiunR, mutuR, sdmR, usiaR, capaianKecR, domisiliR, capaianR, modelR, cpnsR, petaR, jenjangR, bebanR] =
		await Promise.all([
			muatCsv('kecamatan_1026.csv'),
			muatCsv('rawan_desa.csv'),
			muatCsv('desa_non_asn.csv'),
			muatCsv('profil_petugas.csv'),
			muatCsv('pensiun_jenjang.csv'),
			muatCsv('mutu_desa.csv'),
			muatCsv('sdm.csv'),
			muatCsv('sdm_usia.csv'),
			muatCsv('capaian_kecamatan.csv'),
			muatCsv('domisili.csv'),
			muatCsv('capaian_domisili.csv'),
			muatCsv('model_domisili.csv'),
			muatCsv('cpns_2026.csv'),
			muatCsv('peta_jabatan_provinsi.csv'),
			muatCsv('jenjang_jabatan.csv'),
			muatCsv('beban_kb.csv')
		]);

	const wilayah: Kecamatan[] = kecR.map((r) => ({
		prov: s(r.prov),
		kab: s(r.kab),
		kec: s(r.kec),
		desa: n(r.desa),
		pus: n(r.pus),
		asn: n(r.asn),
		non: n(r.non),
		k26: n(r.k26),
		k27: n(r.k27),
		k28: n(r.k28),
		k29: n(r.k29),
		k30: n(r.k30),
		k31: n(r.k31),
		faskes: n(r.faskes),
		rs: n(r.rs),
		baru: n(r.baru),
		kbpp: n(r.kbpp),
		modern: n(r.modern),
		unmet: n(r.unmet),
		verifikasi: s(r.verifikasi),
		kode: s(r.kode),
		lon: n(r.lon),
		lat: n(r.lat)
	}));
	const basis = wilayah.filter((r) => r.verifikasi === '');

	const wilayahUrut: WilayahFilterRow[] = wilayah
		.slice()
		.sort((a, b) => {
			if (a.kec !== b.kec) return a.kec < b.kec ? -1 : 1;
			if (a.kab !== b.kab) return a.kab < b.kab ? -1 : 1;
			return 0;
		})
		.map((r) => ({ kode: r.kode, prov: r.prov, kab: r.kab, kec: judul(r.kec), nama_kab: judul(r.kab) }));

	const rawan = rawanR.map((r) => ({ kode: s(r.kode), tahun: n(r.tahun), rawan: n(r.rawan), pus: n(r.pus), prov: s(r.prov), kab: s(r.kab) }));
	const non = nonR.map((r) => ({ prov: s(r.prov), kab: s(r.kab), kec: s(r.kec), desa_non: n(r.desa_non), mandiri: n(r.mandiri), kode: s(r.kode) }));
	const profil = profilR.map((r) => ({
		prov: s(r.prov),
		kab: s(r.kab),
		kode: s(r.kode),
		total: n(r.total),
		non: n(r.non),
		tanpa_kip: n(r.tanpa_kip),
		kosong: n(r.kosong),
		motor_non: n(r.motor_non),
		android_non: n(r.android_non),
		motor: n(r.motor),
		android: n(r.android),
		lintas: n(r.lintas),
		periksa: n(r.periksa)
	}));
	const pensiun = pensiunR.map((r) => ({ prov: s(r.prov), kab: s(r.kab), kode: s(r.kode), awal: n(r.awal), lanjut: n(r.lanjut), jabatan: s(r.jabatan) }));
	const mutu = mutuR.map((r) => ({ kode: s(r.kode), tersambung: n(r.tersambung), belum: n(r.belum), parsial: bool(r.parsial) }));
	const kolSdm = [
		'n', 'usia_valid', 'usia_anomali', 'didik_sma', 'didik_d3', 'didik_s1', 'prodi_kes', 'prodi_soskom',
		'kip', 'kie', 'advokasi', 'pelfung', 'ldu', 'penjenjangan', 'motor', 'android', 'plkbkit', 'kiekit',
		'nbina_total', 'nbina_n'
	];
	const sdm = sdmR.map((r) => {
		const o: Record<string, any> = { prov: s(r.prov), kab: s(r.kab), kode: s(r.kode), status: s(r.status) };
		for (const k of kolSdm) o[k] = n(r[k]);
		return o;
	});
	const sdm_usia = usiaR.map((r) => ({ prov: s(r.prov), kab: s(r.kab), kode: s(r.kode), status: s(r.status), usia: n(r.usia), n: n(r.n) }));
	const capaian_kec = capaianKecR.map((r) => ({
		prov: s(r.prov), kab: s(r.kab), kec: s(r.kec), pus: n(r.pus), pa: n(r.pa), pa_modern: n(r.pa_modern),
		kbpp: n(r.kbpp), kb_baru: n(r.kb_baru), unmet: n(r.unmet), mkjp: n(r.mkjp), fte_asn: n(r.fte_asn), fte_nonpns: n(r.fte_nonpns), kode: s(r.kode)
	}));
	const domisili = domisiliR.map((r) => ({ prov: s(r.prov), kab: s(r.kab), kec: s(r.kec), kelas: s(r.kelas), n: n(r.n), kode: s(r.kode) }));
	const capaian = capaianR.map((r) => ({
		prov: s(r.prov), kab: s(r.kab), kec: s(r.kec), asn: n(r.asn), local_asn: n(r.local_asn), pus: n(r.pus),
		kb: n(r.kb), mc: n(r.mc), un: n(r.un), ppn: n(r.ppn), kode: s(r.kode)
	}));
	const model = modelR.map((r) => ({
		model: s(r.model), hasil: s(r.hasil), n: n(r.n), kluster: n(r.kluster), variabel: s(r.variabel),
		beta: n(r.beta), lo: n(r.lo), hi: n(r.hi), p: n(r.p), efek_10pp: n(r.efek_10pp), lo_10pp: n(r.lo_10pp), hi_10pp: n(r.hi_10pp)
	}));
	const cpns = cpnsR.map((r) => ({ prov: s(r.prov), kelompok: s(r.kelompok), kategori: s(r.kategori), jumlah: n(r.jumlah) }));
	const petaJabatan = petaR.map((r) => ({
		prov: s(r.prov), cpns_pkbplkb: n(r.cpns_pkbplkb), peta_B: n(r.peta_B), peta_K: n(r.peta_K), peta_selisih: n(r.peta_selisih)
	}));
	const jenjang = jenjangR.map((r) => s(r.jabatan));
	const beban = bebanR.map((r) => ({
		prov: s(r.prov), kab: s(r.kab), kec: s(r.kec), kode: s(r.kode), pus: n(r.pus), baru: n(r.baru),
		kelompok_desa: n(r.kelompok_desa), kelompok_pus: n(r.kelompok_pus)
	}));

	return {
		wilayah, basis, wilayahUrut, rawan, non, profil, pensiun, mutu, sdm, sdm_usia,
		capaian_kec, domisili, capaian, model, cpns, petaJabatan, jenjang, beban
	};
}

let geoCache: Promise<{ kec: any; prov: any }> | null = null;

export function muatGeo() {
	if (!geoCache) {
		geoCache = Promise.all([
			fetch(asset('data/geojson/batas_kecamatan.geojson')).then((r) => {
				if (!r.ok) throw new Error(`Gagal memuat batas kecamatan (${r.status})`);
				return r.json();
			}),
			fetch(asset('data/geojson/batas_provinsi.geojson')).then((r) => {
				if (!r.ok) throw new Error(`Gagal memuat batas provinsi (${r.status})`);
				return r.json();
			})
		]).then(([kec, prov]) => ({ kec, prov }));
	}
	return geoCache;
}
