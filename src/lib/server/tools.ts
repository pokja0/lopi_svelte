import { dataServer } from './data.server';
import {
	hitung, saring, ringkas, bupTahunan, kebutuhanAsn, desaSetara, colSumsKurang, judul,
	kemampuanKecamatan, ubahPensiunTahun, pensiunTahun, pensiunKumulatif,
	LINGKUP_NAMA, W_MIN_DESA, L_REF_KM2, W_LUAS_MIN, W_LUAS_MAKS, BETA_AKSES, type Model
} from '../engine';
import type { DataBundle } from '../data-core';

const SIM_CACHE_MAX = 24;
const simCache = new Map<string, Model[]>();

function simulasi(data: DataBundle, pus: number, desa: number, tahun: number): Model[] {
	const key = `${pus}|${desa}|${tahun}`;
	const ada = simCache.get(key);
	if (ada) {
		simCache.delete(key);
		simCache.set(key, ada);
		return ada;
	}
	const m = [0, 1, 2, 3].map((i) => hitung(data.basis, pus, desa, i, tahun, data.waktu));
	while (simCache.size >= SIM_CACHE_MAX) {
		const tertua = simCache.keys().next().value;
		if (tertua === undefined) break;
		simCache.delete(tertua);
	}
	simCache.set(key, m);
	return m;
}

const bulat = (x: number, d = 1) => (Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : null);
const jumlah = (rows: any[], key: string) => rows.reduce((s, r) => s + (Number(r[key]) || 0), 0);
const teksAtas = (x: unknown) => String(x ?? '').trim().toUpperCase();

function cekParam(args: any) {
	const pus = args.pus ?? 1250;
	const desa = args.desa ?? 3;
	const tahun = args.tahun ?? 2031;
	const lingkup = args.lingkup ?? 3;
	if (!Number.isInteger(pus) || pus < 700 || pus > 2000) throw new Error('pus harus bilangan bulat 700–2000');
	if (!Number.isInteger(desa) || desa < 1 || desa > 10) throw new Error('desa harus bilangan bulat 1–10');
	if (!Number.isInteger(tahun) || tahun < 2027 || tahun > 2031) throw new Error('tahun harus 2027–2031');
	if (!Number.isInteger(lingkup) || lingkup < 0 || lingkup > 3) throw new Error('lingkup harus 0–3');
	return { pus, desa, tahun, lingkup };
}

function normalFilter(data: DataBundle, args: any) {
	let prov = '*';
	let kab = '*';
	let kode = '*';
	const inp = {
		prov: args.prov && args.prov !== '*' ? teksAtas(args.prov) : '',
		kab: args.kab && args.kab !== '*' ? teksAtas(args.kab) : '',
		kode: args.kode && args.kode !== '*' ? String(args.kode).trim() : ''
	};
	if (inp.kode) {
		const r = data.wilayah.find((x) => x.kode === inp.kode);
		if (!r) return { error: `Kode kecamatan "${inp.kode}" tidak ditemukan. Gunakan cari_wilayah untuk menemukan kode yang benar.` };
		prov = r.prov; kab = r.kab; kode = r.kode;
	} else {
		if (inp.prov) {
			const r = data.wilayah.find((x) => x.prov === inp.prov);
			if (!r) return { error: `Provinsi "${args.prov}" tidak ditemukan. Pilihan: ${[...new Set(data.wilayah.map((x) => judul(x.prov)))].join(', ')}.` };
			prov = r.prov;
		}
		if (inp.kab) {
			const cand = data.wilayah.filter((x) => prov === '*' || x.prov === prov);
			const r = cand.find((x) => x.kab === inp.kab);
			if (!r) return { error: `Kabupaten/kota "${args.kab}"${prov !== '*' ? ` di ${judul(prov)}` : ''} tidak ditemukan. Gunakan cari_wilayah.` };
			kab = r.kab;
			if (prov === '*') prov = r.prov;
		}
	}
	const w = { prov, kab, kode };
	const lok = saring(data.wilayah, w);
	const label = kode !== '*'
		? `${judul(lok[0].kec)} (${judul(lok[0].kab)}, ${judul(lok[0].prov)})`
		: kab !== '*' ? `${judul(kab)}, ${judul(prov)}` : prov !== '*' ? judul(prov) : 'Seluruh Sulawesi (6 provinsi)';
	return { w, lok, label };
}

export function cariWilayah(args: { nama: string }) {
	const data = dataServer();
	const q = teksAtas(args.nama);
	if (!q) return { error: 'Nama wilayah wajib diisi.' };
	const cocok = (v: string) => v.toUpperCase().includes(q);
	const prov = [...new Set(data.wilayah.map((r) => r.prov))].filter(cocok).map(judul);
	const kabMap = new Map<string, string>();
	for (const r of data.wilayah) {
		if (cocok(r.kab)) kabMap.set(`${r.prov}|${r.kab}`, `${judul(r.kab)}, ${judul(r.prov)}`);
	}
	const kab = [...kabMap.values()].slice(0, 10);
	const kecMap = new Map<string, any>();
	for (const r of data.wilayah) {
		if (cocok(r.kec)) {
			kecMap.set(r.kode, {
				kode: r.kode,
				kecamatan: judul(r.kec),
				kabupaten_kota: judul(r.kab),
				provinsi: judul(r.prov),
				status: r.verifikasi === '' ? 'masuk simulasi' : `perlu verifikasi: ${r.verifikasi}`
			});
		}
	}
	return {
		permintaan: args.nama,
		provinsi: prov,
		kabupaten_kota: kab,
		kecamatan: [...kecMap.values()].slice(0, 10),
		catatan: 'Gunakan kode kecamatan untuk rincian_kecamatan; nama provinsi/kabupaten dapat dipakai langsung di tool lain.'
	};
}

export function hitungSimulasi(args: any = {}) {
	const data = dataServer();
	const f = normalFilter(data, args);
	if ('error' in f) return f;
	const p = cekParam(args);
	const models = simulasi(data, p.pus, p.desa, p.tahun);
	const model = models[p.lingkup];
	const hasil = saring(model.d, f.w);
	const dasar = {
		konteks: f.label,
		parameter: { pus_per_asn: p.pus, desa_per_asn: p.desa, lingkup: LINGKUP_NAMA[p.lingkup], hingga_tahun: p.tahun },
		sumber: 'Simulasi LOPI PKB atas agregat SIGA K/0 23 Desember 2026',
		batasan: 'Simulasi mengasumsikan kontrak PPPK diperpanjang sampai BUP; verifikasi status, jenjang, dan BUP melalui SIASN.',
		kerangka: 'Pensiun mengurangi ASN yang tersedia. Kebutuhan minimum memakai desa setara berbobot PUS, luas desa, dan akses: bobot PUS minimal 50%, bobot luas = luas desa ÷ 10 km² dibatasi 0,5–2, faktor akses = 1 + 0,5 × indeks akses kecamatan (0–1). ASN aktif dari kecamatan yang setelah dikurangi pensiun masih berlebih dapat dipindahkan ke kecamatan yang kekurangan sesuai lingkup. Pensiunan tidak termasuk ASN yang dapat dipindahkan; kecamatan asal tidak turun di bawah kebutuhan minimum.'
	};
	const nVerif = f.lok.filter((r) => r.verifikasi !== '').length;
	if (!hasil.length) {
		return {
			...dasar,
			ringkasan: null,
			peringatan: 'Tidak ada kecamatan dalam simulasi pada filter ini (wilayah perlu verifikasi). Lihat Peta dan Rincian.',
			jumlah_kecamatan_terpilih: f.lok.length,
			jumlah_kecamatan_verifikasi: nVerif
		};
	}
	const awal = jumlah(hasil, 'awal');
	const pasca = jumlah(hasil, 'pasca');
	const sisa = jumlah(hasil, 'sisa');
	const masuk = jumlah(hasil, 'masuk');
	const alih = jumlah(hasil, 'alih');
	const pensiun = jumlah(hasil, 'pensiun');
	const aktif = jumlah(hasil, 'aktif');
	const lebihPasca = jumlah(hasil, 'lebih_pasca');
	const lebihAkhir = jumlah(hasil, 'lebih_akhir');
	const perlu = jumlah(hasil, 'perlu');
	const asn = jumlah(hasil, 'asn');
	const sisaLingkup = models.map((m, i) => ({
		lingkup: LINGKUP_NAMA[i],
		sisa_kekurangan: jumlah(saring(m.d, f.w), 'sisa'),
		dipindahkan_ke_kecamatan_lain: jumlah(saring(m.d, f.w), 'alih'),
		diterima_dari_kecamatan_lain: jumlah(saring(m.d, f.w), 'masuk')
	}));
	const kodeSet = new Set(hasil.map((r) => r.kode));
	const kolom = colSumsKurang(model, kodeSet);
	const tahunan = kolom.map((v, i) => ({ tahun: 2026 + i, sisa_kekurangan: v }));
	const teratas = hasil
		.slice()
		.sort((a, b) => b.sisa - a.sisa || b.awal - a.awal)
		.slice(0, 5)
		.map((r) => ({
			kode: r.kode, kecamatan: judul(r.kec), kabupaten_kota: judul(r.kab), provinsi: judul(r.prov),
			sisa_kekurangan: r.sisa, kekurangan_awal: r.awal, kekurangan_setelah_pensiun: r.pasca,
			pensiun_hingga_tahun: r.pensiun, dipindahkan_ke_kecamatan_lain: r.alih, diterima_dari_kecamatan_lain: r.masuk,
			asn_tercatat: r.asn, kebutuhan_minimum: r.perlu
		}));
	return {
		...dasar,
		ringkasan: {
			asn_tercatat: asn,
			kebutuhan_minimum: perlu,
			kekurangan_awal: awal,
			pensiun_hingga_tahun: pensiun,
			asn_tersisa_setelah_pensiun: aktif,
			kekurangan_setelah_pensiun: pasca,
			dipindahkan_ke_kecamatan_lain: alih,
			diterima_dari_kecamatan_lain: masuk,
			kelebihan_setelah_pensiun: lebihPasca,
			kelebihan_setelah_pemindahan: lebihAkhir,
			sisa_kekurangan: sisa,
			kecamatan_kekurangan_awal: hasil.filter((r) => r.awal > 0).length,
			kecamatan_perlu_setelah_pensiun: hasil.filter((r) => r.pasca > 0).length,
			kecamatan_masih_kekurangan: hasil.filter((r) => r.sisa > 0).length,
			kekurangan_teratasi_persen: pasca > 0 ? bulat((100 * (pasca - sisa)) / pasca, 1) : null
		},
		sisa_menurut_lingkup: sisaLingkup,
		sisa_per_tahun: tahunan,
		kecamatan_dengan_sisa_terbesar: teratas,
		jumlah_kecamatan_terpilih: f.lok.length,
		jumlah_kecamatan_dalam_simulasi: hasil.length,
		jumlah_kecamatan_verifikasi: nVerif,
		catatan_verifikasi: nVerif > 0 ? `${nVerif} kecamatan pada wilayah ini perlu verifikasi dan dikeluarkan dari simulasi.` : 'Tidak ada kecamatan perlu verifikasi pada filter ini.'
	};
}

function cariSatuKecamatan(data: DataBundle, args: any) {
	let sumber = null;
	if (args.kode) sumber = data.wilayah.find((r) => r.kode === String(args.kode).trim()) ?? null;
	else if (args.nama) {
		const q = teksAtas(args.nama);
		const cocok = data.wilayah.filter((r) => r.kec.toUpperCase() === q || (q.length >= 3 && r.kec.toUpperCase().includes(q)));
		if (cocok.length > 1) {
			return {
				error: `Nama kecamatan "${args.nama}" ambigu (${cocok.length} kecamatan). Sebutkan kode atau nama kabupaten.`,
				kandidat: cocok.slice(0, 8).map((r) => ({ kode: r.kode, kecamatan: judul(r.kec), kabupaten_kota: judul(r.kab), provinsi: judul(r.prov) }))
			};
		}
		sumber = cocok[0] ?? null;
	}
	if (!sumber) return { error: 'Kecamatan tidak ditemukan. Gunakan cari_wilayah untuk mencari nama/kode.' };
	return { sumber };
}

export function rincianKecamatan(args: any = {}) {
	const data = dataServer();
	const cari = cariSatuKecamatan(data, args);
	if ('error' in cari) return cari;
	const sumber = cari.sumber;
	const p = cekParam(args);
	const bup = bupTahunan([sumber], p.tahun)[0];
	const tahunBup = [];
	for (let t = 2027; t <= p.tahun; t++) tahunBup.push({ tahun: t, pensiun: bup[t - 2027] });
	const dasar = {
		wilayah: { kode: sumber.kode, kecamatan: judul(sumber.kec), kabupaten_kota: judul(sumber.kab), provinsi: judul(sumber.prov) },
		parameter: { pus_per_asn: p.pus, desa_per_asn: p.desa, lingkup: LINGKUP_NAMA[p.lingkup], hingga_tahun: p.tahun },
		asn_tercatat: sumber.asn,
		pus: sumber.pus,
		desa_kelurahan: sumber.desa,
		pensiun_hingga_tahun: bup.reduce((s, v) => s + v, 0),
		pensiun_per_tahun: tahunBup,
		sumber: 'SIGA K/0 23 Desember 2026; simulasi LOPI PKB'
	};
	if (sumber.verifikasi !== '') {
		return {
			...dasar,
			status: 'perlu_verifikasi',
			keterangan_verifikasi: sumber.verifikasi,
			catatan: 'Kecamatan ini dikeluarkan dari simulasi sampai verifikasi selesai; angka simulasi tidak tersedia.'
		};
	}
	const models = simulasi(data, p.pus, p.desa, p.tahun);
	const model = models[p.lingkup];
	const row = model.d.find((r) => r.kode === sumber.kode);
	const kb = kebutuhanAsn(sumber, p.pus, p.desa);
	const ds = desaSetara(sumber, p.pus, p.desa);
	if (!row) return { ...dasar, status: 'tidak_ada_hasil' };
	return {
		...dasar,
		status: 'dalam_simulasi',
		perhitungan_kebutuhan_minimum: {
			dari_pus: kb.dariPus, dari_desa: kb.dariDesa, desa_setara: bulat(ds, 2),
			luas_desa_total_km2: bulat((sumber.luas_desa ?? []).reduce((s, v) => s + (Number(v) || 0), 0), 1),
			indeks_akses: bulat(sumber.indeks_akses ?? 0, 4),
			bobot_min_desa: W_MIN_DESA, luas_acuan_km2: L_REF_KM2,
			faktor_luas_min: W_LUAS_MIN, faktor_luas_maks: W_LUAS_MAKS, beta_akses: BETA_AKSES,
			minimum: kb.minimum,
			prioritas_kapasitas: kb.terbatas,
			penjelasan: `Kebutuhan minimum ${kb.minimum} ASN. Dari jumlah PUS: ${sumber.pus} ÷ ${p.pus} = ${bulat(sumber.pus / p.pus, 2)} → ${kb.dariPus} ASN. Dari jumlah desa (bobot PUS × luas × akses): ${bulat(ds, 2)} ÷ ${p.desa} = ${bulat(ds / p.desa, 2)} → ${kb.dariDesa} ASN; angka ${bulat(ds, 2)} adalah jumlah ${sumber.desa} desa/kelurahan setelah dibobot: bobot PUS minimal ${Math.round(W_MIN_DESA * 100)}% (acuan ${bulat(p.pus / p.desa, 0)} PUS per desa), bobot luas = luas desa ÷ ${L_REF_KM2} km² dibatasi ${W_LUAS_MIN}–${W_LUAS_MAKS}, faktor akses = 1 + ${BETA_AKSES} × indeks akses kecamatan ${bulat(sumber.indeks_akses ?? 0, 2)} (0 paling mudah, 1 paling sulit). Dipakai angka terbesar: ${Math.max(1, kb.dariPus, kb.dariDesa)} ASN. Dibatasi jumlah desa/kelurahan (paling banyak satu ASN per desa): ${kb.minimum} ASN.${kb.terbatas ? ` Karena kebutuhan dari PUS (${kb.dariPus} ASN) melebihi jumlah desa/kelurahan (${sumber.desa}), kebutuhan dibatasi menjadi ${kb.minimum} ASN.` : ''}`
		},
		simulasi: {
			kebutuhan_minimum: row.perlu,
			kekurangan_awal: row.awal,
			pensiun_hingga_tahun: row.pensiun,
			asn_tersisa_setelah_pensiun: row.aktif,
			kekurangan_setelah_pensiun: row.pasca,
			dipindahkan_ke_kecamatan_lain: row.alih,
			diterima_dari_kecamatan_lain: row.masuk,
			sisa_kekurangan: row.sisa,
			kelebihan_setelah_pemindahan: row.lebih_akhir,
			asn_setelah_simulasi: row.akhir,
			prioritas_pengisian: row.prioritas
		},
		kemampuan_tanpa_bantuan: {
			mampu: row.pasca === 0,
			status: row.pasca === 0 ? 'mampu' : 'perlu_bantuan',
			kekurangan: row.pasca,
			kelebihan_setelah_pensiun: row.lebih_pasca
		}
	};
}

export function cekKemampuanKecamatan(args: any = {}) {
	const data = dataServer();
	const cari = cariSatuKecamatan(data, args);
	if ('error' in cari) return cari;
	const sumber = cari.sumber;
	const p = cekParam(args);
	let skenario: number | null = null;
	if (args.pensiun_tahun !== undefined && args.pensiun_tahun !== null) {
		const n = Number(args.pensiun_tahun);
		if (!Number.isInteger(n) || n < 0 || n > 100) return { error: 'pensiun_tahun harus bilangan bulat 0–100.' };
		skenario = n;
	}
	const pensiunAktualTahun = pensiunTahun(sumber, p.tahun);
	const pensiunAktualKumulatif = pensiunKumulatif(sumber, p.tahun);
	const dasar = {
		wilayah: { kode: sumber.kode, kecamatan: judul(sumber.kec), kabupaten_kota: judul(sumber.kab), provinsi: judul(sumber.prov) },
		parameter: {
			pus_per_asn: p.pus, desa_per_asn: p.desa, tahun: p.tahun, lingkup: LINGKUP_NAMA[p.lingkup],
			skenario_pensiun: skenario !== null,
			pensiun_tahun_data_k0: pensiunAktualTahun,
			pensiun_tahun_dipakai: skenario ?? pensiunAktualTahun
		},
		sumber: 'SIGA K/0 23 Desember 2026; simulasi LOPI PKB',
		catatan: 'Tahun 2027 memasukkan tunggakan BUP hingga 2026. Jika pensiun_tahun diisi, angka itu menggantikan jumlah pensiun tahun terpilih; tahun lain memakai data K/0.'
	};
	if (sumber.verifikasi !== '') {
		return {
			...dasar,
			status: 'perlu_verifikasi',
			keterangan_verifikasi: sumber.verifikasi,
			catatan: 'Kecamatan ini dikeluarkan dari simulasi sampai verifikasi selesai; angka simulasi tidak tersedia.'
		};
	}
	let target = sumber;
	let basis = data.basis;
	if (skenario !== null) {
		basis = ubahPensiunTahun(data.basis, sumber.kode, p.tahun, skenario);
		target = basis.find((r) => r.kode === sumber.kode) ?? sumber;
	}
	const models = skenario === null
		? simulasi(data, p.pus, p.desa, p.tahun)
		: [0, 1, 2, 3].map((i) => hitung(basis, p.pus, p.desa, i, p.tahun, data.waktu));
	const k = kemampuanKecamatan(target, p.pus, p.desa, p.tahun, models);
	const ringkasLingkup = (l: (typeof k.lingkup)[number]) => ({
		lingkup: l.lingkup,
		nama: l.nama,
		diterima_dari_kecamatan_lain: l.masuk,
		dipindahkan_ke_kecamatan_lain: l.alih,
		sisa_kekurangan: l.sisa,
		kelebihan_setelah_pemindahan: l.lebih_akhir,
		asn_setelah_simulasi: l.asn_akhir,
		pendonor: l.pendonor,
		tujuan_pemindahan: l.tujuan
	});
	return {
		...dasar,
		status: 'dalam_simulasi',
		asn_tercatat: k.asn_tercatat,
		kebutuhan_minimum: k.kebutuhan_minimum,
		pensiun_tahun: k.pensiun_tahun,
		pensiun_kumulatif: k.pensiun_kumulatif,
		asn_tersisa_setelah_pensiun: k.asn_tersisa,
		mampu_tanpa_bantuan: k.mampu,
		status_kemampuan: k.status,
		kekurangan_tanpa_bantuan: k.pasca,
		kelebihan_setelah_pensiun: k.lebih_pasca,
		ringkasan_kemampuan: k.mampu
			? `ASN tersisa ${k.asn_tersisa} masih memenuhi kebutuhan minimum ${k.kebutuhan_minimum}; kelebihan ${k.lebih_pasca} ASN.`
			: `ASN tersisa ${k.asn_tersisa} kurang ${k.pasca} ASN dari kebutuhan minimum ${k.kebutuhan_minimum}.`,
		menurut_lingkup: k.lingkup.map(ringkasLingkup),
		lingkup_terpilih: ringkasLingkup(k.lingkup[p.lingkup]),
		catatan_tambahan: skenario === null
			? `Data K/0: pensiun tahun ${p.tahun} = ${pensiunAktualTahun}; kumulatif = ${pensiunAktualKumulatif}.`
			: `Skenario: pensiun tahun ${p.tahun} = ${skenario} (data K/0: ${pensiunAktualTahun}); kumulatif = ${k.pensiun_kumulatif}.`
	};
}

export function peringkatWilayah(args: any = {}) {
	const data = dataServer();
	const f = normalFilter(data, args);
	if ('error' in f) return f;
	const p = cekParam(args);
	const tingkat = ['prov', 'kab', 'kec'].includes(args.tingkat) ? args.tingkat : 'kec';
	const ukuran = ['sisa', 'awal', 'pasca', 'alih', 'masuk', 'pensiun'].includes(args.ukuran) ? args.ukuran : 'sisa';
	const batas = Math.min(10, Math.max(1, Number.isInteger(args.batas) ? args.batas : 5));
	const model = simulasi(data, p.pus, p.desa, p.tahun)[p.lingkup];
	const hasil = saring(model.d, f.w);
	if (!hasil.length) return { konteks: f.label, peringatan: 'Tidak ada kecamatan dalam simulasi pada filter ini.' };
	const kol = tingkat === 'prov' ? ['prov'] : tingkat === 'kab' ? ['prov', 'kab'] : ['prov', 'kab', 'kec', 'kode'];
	const r = ringkas(hasil, kol)
		.slice()
		.sort((a, b) => (b[ukuran] - a[ukuran]) || (b.sisa - a.sisa) || String(a.kec ?? a.kab ?? a.prov).localeCompare(String(b.kec ?? b.kab ?? b.prov), 'id'))
		.slice(0, batas)
		.map((x) => ({
			...(tingkat === 'prov' ? { provinsi: judul(x.prov), wilayah: judul(x.prov) }
				: tingkat === 'kab' ? { kabupaten_kota: judul(x.kab), provinsi: judul(x.prov), wilayah: `${judul(x.kab)}, ${judul(x.prov)}` }
				: { kode: x.kode, kecamatan: judul(x.kec), kabupaten_kota: judul(x.kab), provinsi: judul(x.prov), wilayah: `${judul(x.kec)}, ${judul(x.kab)}` }),
			[ukuran]: x[ukuran],
			kekurangan_awal: x.awal, kekurangan_setelah_pensiun: x.pasca, sisa_kekurangan: x.sisa,
			pensiun_hingga_tahun: x.pensiun, dipindahkan_ke_kecamatan_lain: x.alih,
			diterima_dari_kecamatan_lain: x.masuk, asn_tercatat: x.asn, kebutuhan_minimum: x.perlu
		}));
	return {
		konteks: f.label,
		tingkat, urut_menurut: ukuran, batas,
		parameter: { pus_per_asn: p.pus, desa_per_asn: p.desa, lingkup: LINGKUP_NAMA[p.lingkup], hingga_tahun: p.tahun },
		daftar: r,
		catatan: 'Diurutkan dari nilai terbesar. ASN yang dapat dipindahkan ke kecamatan lain dihitung di kecamatan asal; yang dapat diterima dari kecamatan lain dihitung di kecamatan tujuan.'
	};
}

function bagian(data: DataBundle, rows: any[], w: any) {
	let x = rows;
	if (w.kode === '*') x = x.filter((r) => r.kode === '*');
	return saring(x, w);
}

export function statistikPetugas(args: any = {}) {
	const data = dataServer();
	const f = normalFilter(data, args);
	if ('error' in f) return f;
	const w = f.w;
	const profilRows = bagian(data, data.profil, w);
	const kol = ['total', 'non', 'tanpa_kip', 'kosong', 'motor_non', 'android_non', 'motor', 'android', 'lintas', 'periksa'];
	const p: Record<string, number> = {};
	for (const k of kol) p[k] = jumlah(profilRows, k);
	const kodeSet = new Set(f.lok.map((r) => r.kode));
	const mutu = data.mutu.filter((r) => kodeSet.has(r.kode));
	const pensiunRows = bagian(data, data.pensiun, w);
	const pensiunMap = new Map<string, { awal: number; lanjut: number }>();
	for (const r of pensiunRows) {
		const o = pensiunMap.get(r.jabatan) ?? { awal: 0, lanjut: 0 };
		o.awal += r.awal; o.lanjut += r.lanjut;
		pensiunMap.set(r.jabatan, o);
	}
	const pensiunJenjang = data.jenjang.map((jabatan) => ({
		jabatan, bup_hingga_2026: pensiunMap.get(jabatan)?.awal ?? 0, bup_2027_2031: pensiunMap.get(jabatan)?.lanjut ?? 0
	}));
	const totalPensiun = pensiunJenjang.reduce((s, r) => s + r.bup_hingga_2026 + r.bup_2027_2031, 0);
	const rawanMap = new Map<number, { tahun: number; desa: number; pus: number }>();
	for (const r of saring(data.rawan, w)) {
		const o = rawanMap.get(r.tahun) ?? { tahun: r.tahun, desa: 0, pus: 0 };
		o.desa += r.rawan; o.pus += r.pus;
		rawanMap.set(r.tahun, o);
	}
	const nonRows = saring(data.non, w);
	return {
		konteks: f.label,
		ringkasan: {
			desa_hanya_dibina_non_asn: nonRows.length ? jumlah(nonRows, 'desa_non') : null,
			pus_di_desa_tersebut: nonRows.length ? jumlah(nonRows, 'mandiri') : null,
			kecamatan_dengan_data_penugasan_desa: nonRows.length,
			kecamatan_terpilih: f.lok.length,
			kecamatan_perlu_verifikasi: f.lok.filter((r) => r.verifikasi !== '').length,
			petugas_tercatat_k0: p.total,
			petugas_non_asn_k0: p.non,
			pensiun_perlu_verifikasi: p.total ? p.periksa : null,
			total_pensiun_hingga_2031: totalPensiun,
			desa_tercocokkan: jumlah(mutu, 'tersambung'),
			desa_terpilih: jumlah(f.lok, 'desa'),
			desa_belum_terhubung: jumlah(mutu, 'belum'),
			kecamatan_data_desa_belum_lengkap: jumlah(mutu, 'parsial')
		},
		desa_rawan_pengganti: [...rawanMap.values()].sort((a, b) => a.tahun - b.tahun).map((r) => ({
			periode: r.tahun === 2027 ? '2027' : r.tahun === 2029 ? '2027–2029' : '2027–2031', tahun: r.tahun, desa: r.desa, pus: r.pus
		})),
		pensiun_menurut_jenjang: pensiunJenjang,
		pelatihan_dan_perlengkapan: {
			kip_konseling_belum_tercatat: p.tanpa_kip, kolom_pelatihan_kosong: p.kosong,
			sepeda_motor_non_asn: p.motor_non, android_non_asn: p.android_non,
			sepeda_motor_seluruh_petugas: p.motor, android_seluruh_petugas: p.android,
			catatan: 'KIP/Konseling yang tidak tercantum di kolom Pelatihan Teknis belum dapat dipastikan.'
		},
		catatan: 'Label PNS pada K/0 mencakup PPPK. Desa yang perlu verifikasi dan 4 pensiun perlu verifikasi tetap dipisahkan.',
		sumber: 'SIGA K/0 23 Desember 2026; TAPIS Juni 2026; PUS November 2026'
	};
}

export function statistikLayanan(args: any = {}) {
	const data = dataServer();
	const f = normalFilter(data, args);
	if ('error' in f) return f;
	const w = f.w;
	const lok = f.lok;
	const pus = jumlah(lok, 'pus');
	const modern = jumlah(lok, 'modern');
	const baru = jumlah(lok, 'baru');
	const kbpp = jumlah(lok, 'kbpp');
	let peta = data.petaJabatan;
	if (w.prov !== '*') peta = peta.filter((r) => r.prov.toUpperCase() === w.prov);
	const petaRows = peta.map((r) => ({
		provinsi: r.prov, terisi: r.peta_B, kebutuhan: r.peta_K, kekurangan: r.peta_selisih, cpns_pkb_plkb: r.cpns_pkbplkb
	}));
	if (peta.length > 1) {
		petaRows.push({
			provinsi: 'Total Sulawesi', terisi: jumlah(peta, 'peta_B'), kebutuhan: jumlah(peta, 'peta_K'),
			kekurangan: jumlah(peta, 'peta_selisih'), cpns_pkb_plkb: jumlah(peta, 'cpns_pkbplkb')
		});
	}
	const cpnsRows = saring(data.cpns, w);
	const kategori = ['Umum', 'Disabilitas', 'Lulusan terbaik', 'Papua'];
	const jabatan = ['PKB Ahli Pertama', 'PLKB Terampil', 'Jabatan lain (non-PKB/PLKB)'];
	const cpns = jabatan.map((j) => {
		const o: Record<string, any> = { jabatan: j };
		for (const k of kategori) o[k] = cpnsRows.filter((r) => r.kelompok === j && r.kategori === k).reduce((s, r) => s + r.jumlah, 0);
		o.total = kategori.reduce((s, k) => s + o[k], 0);
		return o;
	});
	const totalPkb = cpns[0].total + cpns[1].total;
	const domRows = saring(data.domisili, w);
	const kelas = [0, 0, 0, 0, 0];
	for (const r of domRows) {
		const k = parseInt(String(r.kelas).slice(0, 1), 10);
		if (k >= 1 && k <= 5) kelas[k - 1] += r.n;
	}
	const totalDom = kelas.reduce((s, v) => s + v, 0);
	const domisili = ['Desa binaan', 'Beda desa', 'Beda kecamatan', 'Beda kabupaten/kota', 'Beda provinsi'].map((label, i) => ({
		kelas: label, petugas: kelas[i], persen: totalDom ? bulat((100 * kelas[i]) / totalDom, 1) : null
	}));
	const capaianRows = saring(data.capaian, w);
	let domisiliCapaian = null;
	if (capaianRows.length) {
		const sumPus = jumlah(capaianRows, 'pus');
		const sumAsn = jumlah(capaianRows, 'asn');
		const wmean = (k: string) => (sumPus > 0 ? bulat(capaianRows.reduce((s, r) => s + r[k] * r.pus, 0) / sumPus, 2) : null);
		domisiliCapaian = {
			jumlah_kecamatan: capaianRows.length,
			asn_beralamat_di_kecamatan_tugas_persen: sumAsn > 0 ? bulat((100 * capaianRows.reduce((s, r) => s + r.local_asn * r.asn, 0)) / sumAsn, 2) : null,
			kb_baru_per_1000_pus: wmean('kb'), penggunaan_kb_modern_persen: wmean('mc'),
			unmet_need_persen: wmean('un'), kb_pascapersalinan_non_rs_per_1000_pus: wmean('ppn'),
			catatan: 'Ringkasan memakai kecamatan dalam analisis domisili; hubungan deskriptif, bukan sebab-akibat.'
		};
	}
	const model = Object.fromEntries(data.model.map((r) => [r.hasil, r]));
	const modelRingkas = ['kb', 'mc', 'un', 'ppn'].filter((k) => model[k]).map((k) => ({
		indikator: model[k].model, koefisien_per_10_poin_persen: bulat(model[k].efek_10pp, 2),
		interval_kepercayaan_95: [bulat(model[k].lo_10pp, 2), bulat(model[k].hi_10pp, 2)], p_value: model[k].p
	}));
	const bebanRows = saring(data.beban, w);
	const bebanMap = new Map<number, { baru: number; pus: number; kec: number }>();
	for (const r of bebanRows) {
		const o = bebanMap.get(r.kelompok_desa) ?? { baru: 0, pus: 0, kec: 0 };
		o.baru += r.baru; o.pus += r.pus; o.kec += 1;
		bebanMap.set(r.kelompok_desa, o);
	}
	const labelBeban = ['Belum ada catatan petugas di K/0', '≤1 desa', '1–2 desa', '2–3 desa', '3–4 desa', '4–6 desa', '>6 desa'];
	const zonaBeban = ['Kritis', 'Jenuh', 'Optimal', 'Optimal', 'Kritis', 'Kritis', 'Kritis'];
	const beban = [...bebanMap.entries()].sort((a, b) => a[0] - b[0]).map(([k, o]) => ({
		kelompok: labelBeban[k - 1] ?? `Kelompok ${k}`, zona: zonaBeban[k - 1] ?? 'Kritis',
		kb_baru_per_1000_pus: o.pus > 0 ? bulat((1000 * o.baru) / o.pus, 1) : null, jumlah_kecamatan: o.kec
	}));
	return {
		konteks: f.label,
		ringkasan_layanan: {
			pus: pus, penggunaan_kb_modern_persen: pus > 0 ? bulat((100 * modern) / pus, 2) : null,
			kb_baru: baru, kb_pascapersalinan: kbpp, jumlah_kecamatan: lok.length
		},
		peta_jabatan_konteks: petaRows,
		cpns_2026: { kategori, baris: cpns, total_pkb_plkb: totalPkb, total_cpns_2026: totalPkb + cpns[2].total },
		domisili: { jumlah_petugas: totalDom, jumlah_kecamatan: new Set(domRows.map((r) => r.kode)).size, kelas: domisili },
		domisili_dan_capaian: domisiliCapaian,
		model_domisili_sulawesi: modelRingkas,
		kb_baru_menurut_beban_petugas: beban,
		catatan: 'Peta Jabatan 2026 dan CPNS 2026 belum direkonsiliasi ke stok simulasi. KB baru dan KBPP mengikuti lokasi faskes. Nilai nol tidak membuktikan tidak ada layanan.',
		sumber: 'SIGA Jan–Nov 2026; SIGA K/0 23 Des 2026; SSCASN 28 Des 2026; Peta Jabatan 203/KEP/B2/2026'
	};
}

export function statistikNonAsn(args: any = {}) {
	const data = dataServer();
	const f = normalFilter(data, args);
	if ('error' in f) return f;
	const w = f.w;
	const ambilRegion = (rows: any[]) => (w.kode !== '*' ? saring(rows.filter((r) => r.kode !== '*'), w) : saring(rows.filter((r) => r.kode === '*'), { prov: w.prov, kab: w.kab, kode: '*' }));
	const sdmRows = ambilRegion(data.sdm);
	const usiaRows = ambilRegion(data.sdm_usia);
	const statusMap = new Map<string, Record<string, number>>();
	for (const r of sdmRows) {
		let o = statusMap.get(r.status);
		if (!o) {
			o = {};
			for (const k of Object.keys(r)) if (!['prov', 'kab', 'kode', 'status'].includes(k)) o[k] = 0;
			statusMap.set(r.status, o);
		}
		for (const k of Object.keys(r)) if (!['prov', 'kab', 'kode', 'status'].includes(k)) o[k] += r[k];
	}
	const nilai = (st: string, kol: string) => statusMap.get(st)?.[kol] ?? 0;
	const total = [...statusMap.values()].reduce((s, o) => s + (o.n || 0), 0);
	const nNon = nilai('Non-ASN', 'n');
	const nAsn = nilai('ASN', 'n');
	const bandRet = ['<25', '25–34', '35–44', '45–54', '55+'];
	const usia: Record<string, any> = {};
	for (const st of ['Non-ASN', 'ASN']) {
		const z = usiaRows.filter((r) => r.status === st);
		const nBand = [0, 0, 0, 0, 0];
		const vals: number[] = [];
		for (const r of z) {
			const u = r.usia;
			const idx = u < 25 ? 0 : u < 35 ? 1 : u < 45 ? 2 : u < 55 ? 3 : 4;
			nBand[idx] += r.n;
			for (let i = 0; i < r.n; i++) vals.push(u);
		}
		vals.sort((a, b) => a - b);
		const N = vals.length;
		const median = N === 0 ? null : N % 2 ? vals[(N - 1) / 2] : (vals[N / 2 - 1] + vals[N / 2]) / 2;
		const totalBand = nBand.reduce((s, v) => s + v, 0);
		usia[st] = {
			n_usia_valid: N, median_usia: median === null ? null : bulat(median, 1),
			persen_kelompok_usia: bandRet.map((b, i) => ({ kelompok: b, persen: totalBand > 0 ? bulat((100 * nBand[i]) / totalBand, 1) : null })),
			persen_di_bawah_35: totalBand > 0 ? bulat((100 * (nBand[0] + nBand[1])) / totalBand, 1) : null
		};
	}
	const hitung = (st: string, kol: string | string[]) => {
		const n = nilai(st, 'n');
		if (n <= 0) return null;
		const ks = Array.isArray(kol) ? kol : [kol];
		return bulat((100 * ks.reduce((s, k) => s + nilai(st, k), 0)) / n, 1);
	};
	const keahlian = [
		{ indikator: 'Pendidikan D3 ke atas', non_asn_persen: hitung('Non-ASN', ['didik_d3', 'didik_s1']), asn_persen: hitung('ASN', ['didik_d3', 'didik_s1']) },
		{ indikator: 'Program studi kesehatan', non_asn_persen: hitung('Non-ASN', 'prodi_kes'), asn_persen: hitung('ASN', 'prodi_kes') },
		{ indikator: 'KIP/Konseling', non_asn_persen: hitung('Non-ASN', 'kip'), asn_persen: hitung('ASN', 'kip') },
		{ indikator: 'Pelatihan fungsional', non_asn_persen: hitung('Non-ASN', 'pelfung'), asn_persen: hitung('ASN', 'pelfung') },
		{ indikator: 'KIE', non_asn_persen: hitung('Non-ASN', 'kie'), asn_persen: hitung('ASN', 'kie') }
	];
	const capaianRows = saring(data.capaian_kec, w);
	const grup = (r: any) => (r.fte_nonpns > r.fte_asn ? 'Non-ASN' : r.fte_asn > r.fte_nonpns ? 'ASN' : 'Seimbang');
	const seimbang = capaianRows.filter((r) => grup(r) === 'Seimbang').length;
	const gMap = new Map<string, any>();
	for (const r of capaianRows) {
		const g = grup(r);
		if (g === 'Seimbang') continue;
		const o = gMap.get(g) ?? { grup: g, n_kec: 0, pus: 0, pa: 0, pa_modern: 0, kbpp: 0, kb_baru: 0, unmet: 0, mkjp: 0, fte_asn: 0, fte_non: 0 };
		o.n_kec++; o.pus += r.pus; o.pa += r.pa; o.pa_modern += r.pa_modern; o.kbpp += r.kbpp;
		o.kb_baru += r.kb_baru; o.unmet += r.unmet; o.mkjp += r.mkjp; o.fte_asn += r.fte_asn; o.fte_non += r.fte_nonpns;
		gMap.set(g, o);
	}
	const capaian = [...gMap.values()].map((o) => {
		const v = (x: number) => (o.pus > 0 ? bulat(x, 1) : null);
		return {
			grup: o.grup, jumlah_kecamatan: o.n_kec, kbpp_per_1000_pus: v((1000 * o.kbpp) / o.pus),
			kb_baru_per_1000_pus: v((1000 * o.kb_baru) / o.pus), peserta_kb_aktif_per_100_pus: v((100 * o.pa) / o.pus),
			penggunaan_kb_modern_persen: v((100 * o.pa_modern) / o.pus), mkjp_per_100_pus: v((100 * o.mkjp) / o.pus),
			unmet_need_persen: v((100 * o.unmet) / o.pus)
		};
	});
	const desaNon = saring(data.non, w);
	const d3Non = nilai('Non-ASN', 'didik_d3') + nilai('Non-ASN', 'didik_s1');
	return {
		konteks: f.label,
		ringkasan: {
			total_petugas_k0: total, non_asn: nNon, asn: nAsn,
			persentase_non_asn: total > 0 ? bulat((100 * nNon) / total, 1) : null,
			median_usia_non_asn: usia['Non-ASN'].median_usia, median_usia_asn: usia['ASN'].median_usia,
			non_asn_d3_ke_atas_persen: nNon > 0 ? bulat((100 * d3Non) / nNon, 1) : null,
			non_asn_d3_ke_atas_orang: nNon > 0 ? d3Non : null,
			asn_d3_ke_atas_persen: nAsn > 0 ? bulat((100 * (nilai('ASN', 'didik_d3') + nilai('ASN', 'didik_s1'))) / nAsn, 1) : null,
			non_asn_kip_persen: nNon > 0 ? bulat((100 * nilai('Non-ASN', 'kip')) / nNon, 1) : null,
			non_asn_kip_orang: nNon > 0 ? nilai('Non-ASN', 'kip') : null,
			asn_kip_persen: nAsn > 0 ? bulat((100 * nilai('ASN', 'kip')) / nAsn, 1) : null
		},
		capaian_menurut_komposisi_petugas: {
			kelompok: capaian, kecamatan_seimbang_tidak_disertakan: seimbang,
			catatan: 'Kelompok dominan dari FTE; olahan AGV memasukkan 12 PLKB tanpa status ke FTE Non-ASN. Capaian adalah agregat faskes/kecamatan, deskriptif, bukan kinerja per petugas atau sebab-akibat.'
		},
		usia,
		pendidikan_dan_pelatihan: keahlian,
		desa_hanya_non_asn: {
			desa: desaNon.length ? jumlah(desaNon, 'desa_non') : null,
			pus: desaNon.length ? jumlah(desaNon, 'mandiri') : null,
			kecamatan: desaNon.length, catatan: 'Cakupan 821 kecamatan Sulawesi Juni 2026; data di luar cakupan berarti belum tersedia.'
		},
		catatan_penting: 'Non-ASN adalah kandidat prioritas PPPK dan bukan pengurang kebutuhan formasi ASN; tidak mengubah simulasi.',
		sumber: 'SIGA K/0 23 Desember 2026; TAPIS Juni 2026; olahan AGV'
	};
}
