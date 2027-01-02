import Papa from 'papaparse';
import { judul, type Kecamatan } from './engine';
import { parseWaktuTempuh, type MatriksWaktu } from './waktu-tempuh';

export const n = (v: string | undefined) => (v === '' || v == null ? 0 : Number(v));
export const s = (v: string | undefined) => v ?? '';
export const bool = (v: string | undefined) => String(v).toUpperCase() === 'TRUE';

export function parseCsv(teks: string): Record<string, string>[] {
	const out = Papa.parse<Record<string, string>>(teks, { header: true, skipEmptyLines: true });
	const galat = out.errors.find((e) => e.code !== 'UndetectableDelimiter');
	if (galat) {
		const baris = typeof galat.row === 'number' ? ` baris ${galat.row + 1}` : '';
		throw new Error(`CSV tidak valid${baris}: ${galat.message}`);
	}
	if (!out.data.length) throw new Error('CSV kosong atau tidak terbaca');
	return out.data;
}

function pastikanKolom(nama: string, rows: Record<string, string>[], kolom: string[]) {
	if (!rows?.length) throw new Error(`Tabel ${nama} kosong`);
	const ada = rows[0] && typeof rows[0] === 'object' ? Object.keys(rows[0]) : [];
	const hilang = kolom.filter((k) => !ada.includes(k));
	if (hilang.length) throw new Error(`Kolom wajib tidak ditemukan pada ${nama}: ${hilang.join(', ')}`);
}

export function validasiMentah(raw: Record<string, Record<string, string>[]>) {
	pastikanKolom('kecamatan_1026', raw.kecamatan_1026, [
		'prov', 'kab', 'kec', 'kode', 'desa', 'pus', 'asn', 'non',
		'k26', 'k27', 'k28', 'k29', 'k30', 'k31', 'verifikasi', 'lon', 'lat'
	]);
	pastikanKolom('rawan_desa', raw.rawan_desa, ['kode', 'tahun', 'rawan', 'pus', 'prov', 'kab']);
	pastikanKolom('desa_non_asn', raw.desa_non_asn, ['prov', 'kab', 'kec', 'desa_non', 'mandiri', 'kode']);
	pastikanKolom('profil_petugas', raw.profil_petugas, ['prov', 'kab', 'kode', 'total', 'non', 'tanpa_kip', 'periksa']);
	pastikanKolom('pensiun_jenjang', raw.pensiun_jenjang, ['prov', 'kab', 'kode', 'awal', 'lanjut', 'jabatan']);
	pastikanKolom('mutu_desa', raw.mutu_desa, ['kode', 'tersambung', 'belum', 'parsial']);
	pastikanKolom('sdm', raw.sdm, ['prov', 'kab', 'kode', 'status', 'n', 'didik_d3', 'didik_s1', 'kip', 'pelfung', 'kie']);
	pastikanKolom('sdm_usia', raw.sdm_usia, ['prov', 'kab', 'kode', 'status', 'usia', 'n']);
	pastikanKolom('capaian_kecamatan', raw.capaian_kecamatan, ['prov', 'kab', 'kec', 'pus', 'pa_modern', 'kbpp', 'kb_baru', 'unmet', 'mkjp', 'fte_asn', 'fte_nonpns', 'kode']);
	pastikanKolom('domisili', raw.domisili, ['prov', 'kab', 'kec', 'kelas', 'n', 'kode']);
	pastikanKolom('capaian_domisili', raw.capaian_domisili, ['prov', 'kab', 'kec', 'asn', 'local_asn', 'pus', 'kb', 'mc', 'un', 'ppn', 'kode']);
	pastikanKolom('model_domisili', raw.model_domisili, ['model', 'hasil', 'n', 'kluster', 'efek_10pp', 'lo_10pp', 'hi_10pp']);
	pastikanKolom('cpns_2026', raw.cpns_2026, ['prov', 'kelompok', 'kategori', 'jumlah']);
	pastikanKolom('peta_jabatan_provinsi', raw.peta_jabatan_provinsi, ['prov', 'cpns_pkbplkb', 'peta_B', 'peta_K', 'peta_selisih']);
	pastikanKolom('jenjang_jabatan', raw.jenjang_jabatan, ['jabatan']);
	pastikanKolom('beban_kb', raw.beban_kb, ['prov', 'kab', 'kec', 'kode', 'pus', 'baru', 'kelompok_desa', 'kelompok_pus']);
	pastikanKolom('pus_desa_kecamatan', raw.pus_desa_kecamatan, ['kode', 'pus_desa']);
	pastikanKolom('luas_akses_kecamatan', raw.luas_akses_kecamatan, ['kode', 'luas_desa', 'akses_menit', 'indeks_akses']);
	if (raw.kecamatan_1026.length < 1000) {
		throw new Error(`Jumlah kecamatan tidak wajar: ${raw.kecamatan_1026.length} baris`);
	}
	if (raw.pus_desa_kecamatan.length !== raw.kecamatan_1026.length) {
		throw new Error(`Jumlah baris pus_desa_kecamatan tidak sama dengan kecamatan_1026: ${raw.pus_desa_kecamatan.length} vs ${raw.kecamatan_1026.length}`);
	}
	if (raw.luas_akses_kecamatan.length !== raw.kecamatan_1026.length) {
		throw new Error(`Jumlah baris luas_akses_kecamatan tidak sama dengan kecamatan_1026: ${raw.luas_akses_kecamatan.length} vs ${raw.kecamatan_1026.length}`);
	}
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
	waktu: MatriksWaktu;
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

export const NAMA_CSV = [
	'kecamatan_1026', 'rawan_desa', 'desa_non_asn', 'profil_petugas', 'pensiun_jenjang',
	'mutu_desa', 'sdm', 'sdm_usia', 'capaian_kecamatan', 'domisili', 'capaian_domisili',
	'model_domisili', 'cpns_2026', 'peta_jabatan_provinsi', 'jenjang_jabatan', 'beban_kb',
	'pus_desa_kecamatan', 'luas_akses_kecamatan'
] as const;

/** Membangun seluruh DataBundle dari baris CSV mentah (dipakai klien dan server). */
export function bangunData(raw: Record<string, Record<string, string>[]>, waktuTeks: string): DataBundle {
	validasiMentah(raw);
	const waktu = parseWaktuTempuh(waktuTeks);
	const kodeAda = new Set(waktu.kode);
	const kodeHilang = raw.kecamatan_1026.map((r) => s(r.kode)).filter((k) => !kodeAda.has(k));
	if (kodeHilang.length) {
		throw new Error(`Matriks waktu tempuh tidak memuat ${kodeHilang.length} kecamatan: ${kodeHilang.slice(0, 5).join(', ')}`);
	}
	const {
		kecamatan_1026: kecR, rawan_desa: rawanR, desa_non_asn: nonR, profil_petugas: profilR,
		pensiun_jenjang: pensiunR, mutu_desa: mutuR, sdm: sdmR, sdm_usia: usiaR,
		capaian_kecamatan: capaianKecR, domisili: domisiliR, capaian_domisili: capaianR,
		model_domisili: modelR, cpns_2026: cpnsR, peta_jabatan_provinsi: petaR,
		jenjang_jabatan: jenjangR, beban_kb: bebanR, pus_desa_kecamatan: pusDesaR,
		luas_akses_kecamatan: luasAksesR
	} = raw;

	const petaPusDesa = new Map<string, number[]>();
	for (const r of pusDesaR) {
		const daftar = s(r.pus_desa)
			.split(';')
			.filter((x) => x !== '')
			.map((x) => Number(x) || 0);
		petaPusDesa.set(s(r.kode), daftar);
	}

	const petaLuasAkses = new Map<string, { luas: number[]; akses: number[]; indeks: number }>();
	for (const r of luasAksesR) {
		const kode = s(r.kode);
		const luas = s(r.luas_desa)
			.split(';')
			.filter((x) => x !== '')
			.map((x) => Number(x) || 0);
		const akses = s(r.akses_menit)
			.split(';')
			.filter((x) => x !== '')
			.map((x) => Number(x) || 0);
		const daftarPus = petaPusDesa.get(kode) ?? [];
		if (luas.length !== daftarPus.length || akses.length !== daftarPus.length) {
			throw new Error(`Jumlah luas/akses desa tidak sama dengan PUS pada ${kode}: ${luas.length}/${akses.length} vs ${daftarPus.length}`);
		}
		petaLuasAkses.set(kode, { luas, akses, indeks: n(r.indeks_akses) });
	}

	const wilayah: Kecamatan[] = kecR.map((r) => ({
		prov: s(r.prov), kab: s(r.kab), kec: s(r.kec), desa: n(r.desa), pus: n(r.pus), asn: n(r.asn),
		non: n(r.non), k26: n(r.k26), k27: n(r.k27), k28: n(r.k28), k29: n(r.k29), k30: n(r.k30),
		k31: n(r.k31), faskes: n(r.faskes), rs: n(r.rs), baru: n(r.baru), kbpp: n(r.kbpp),
		modern: n(r.modern), unmet: n(r.unmet), verifikasi: s(r.verifikasi), kode: s(r.kode),
		lon: n(r.lon), lat: n(r.lat), pus_desa: petaPusDesa.get(s(r.kode)) ?? [],
		luas_desa: petaLuasAkses.get(s(r.kode))?.luas ?? [],
		akses_menit: petaLuasAkses.get(s(r.kode))?.akses ?? [],
		indeks_akses: petaLuasAkses.get(s(r.kode))?.indeks ?? 0
	}));
	const basis = wilayah.filter((r) => r.verifikasi === '');

	const wilayahUrut: WilayahFilterRow[] = wilayah
		.slice()
		.sort((a, b) => (a.kec !== b.kec ? (a.kec < b.kec ? -1 : 1) : a.kab !== b.kab ? (a.kab < b.kab ? -1 : 1) : 0))
		.map((r) => ({ kode: r.kode, prov: r.prov, kab: r.kab, kec: judul(r.kec), nama_kab: judul(r.kab) }));

	const rawan = rawanR.map((r) => ({ kode: s(r.kode), tahun: n(r.tahun), rawan: n(r.rawan), pus: n(r.pus), prov: s(r.prov), kab: s(r.kab) }));
	const non = nonR.map((r) => ({ prov: s(r.prov), kab: s(r.kab), kec: s(r.kec), desa_non: n(r.desa_non), mandiri: n(r.mandiri), kode: s(r.kode) }));
	const profil = profilR.map((r) => ({
		prov: s(r.prov), kab: s(r.kab), kode: s(r.kode), total: n(r.total), non: n(r.non),
		tanpa_kip: n(r.tanpa_kip), kosong: n(r.kosong), motor_non: n(r.motor_non),
		android_non: n(r.android_non), motor: n(r.motor), android: n(r.android),
		lintas: n(r.lintas), periksa: n(r.periksa)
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
		kbpp: n(r.kbpp), kb_baru: n(r.kb_baru), unmet: n(r.unmet), mkjp: n(r.mkjp),
		fte_asn: n(r.fte_asn), fte_nonpns: n(r.fte_nonpns), kode: s(r.kode)
	}));
	const domisili = domisiliR.map((r) => ({ prov: s(r.prov), kab: s(r.kab), kec: s(r.kec), kelas: s(r.kelas), n: n(r.n), kode: s(r.kode) }));
	const capaian = capaianR.map((r) => ({
		prov: s(r.prov), kab: s(r.kab), kec: s(r.kec), asn: n(r.asn), local_asn: n(r.local_asn),
		pus: n(r.pus), kb: n(r.kb), mc: n(r.mc), un: n(r.un), ppn: n(r.ppn), kode: s(r.kode)
	}));
	const model = modelR.map((r) => ({
		model: s(r.model), hasil: s(r.hasil), n: n(r.n), kluster: n(r.kluster), variabel: s(r.variabel),
		beta: n(r.beta), lo: n(r.lo), hi: n(r.hi), p: n(r.p), efek_10pp: n(r.efek_10pp),
		lo_10pp: n(r.lo_10pp), hi_10pp: n(r.hi_10pp)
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
		wilayah, basis, waktu, wilayahUrut, rawan, non, profil, pensiun, mutu, sdm, sdm_usia,
		capaian_kec, domisili, capaian, model, cpns, petaJabatan, jenjang, beban
	};
}
