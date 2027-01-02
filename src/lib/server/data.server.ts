import { bangunData, parseCsv, type DataBundle } from '../data-core';

import kecamatan from '../../../static/data/csv/kecamatan_1026.csv?raw';
import rawan from '../../../static/data/csv/rawan_desa.csv?raw';
import non from '../../../static/data/csv/desa_non_asn.csv?raw';
import profil from '../../../static/data/csv/profil_petugas.csv?raw';
import pensiun from '../../../static/data/csv/pensiun_jenjang.csv?raw';
import mutu from '../../../static/data/csv/mutu_desa.csv?raw';
import sdm from '../../../static/data/csv/sdm.csv?raw';
import sdmUsia from '../../../static/data/csv/sdm_usia.csv?raw';
import capaianKec from '../../../static/data/csv/capaian_kecamatan.csv?raw';
import domisili from '../../../static/data/csv/domisili.csv?raw';
import capaian from '../../../static/data/csv/capaian_domisili.csv?raw';
import model from '../../../static/data/csv/model_domisili.csv?raw';
import cpns from '../../../static/data/csv/cpns_2026.csv?raw';
import petaJabatan from '../../../static/data/csv/peta_jabatan_provinsi.csv?raw';
import jenjang from '../../../static/data/csv/jenjang_jabatan.csv?raw';
import beban from '../../../static/data/csv/beban_kb.csv?raw';
import pusDesa from '../../../static/data/csv/pus_desa_kecamatan.csv?raw';
import luasAkses from '../../../static/data/csv/luas_akses_kecamatan.csv?raw';
import waktuTempuh from '../../../static/data/csv/waktu_tempuh.csv?raw';

let cache: DataBundle | null = null;

/** Data agregat Non-PII dibundel ke fungsi server (tanpa fetch ke CDN/klien). */
export function dataServer(): DataBundle {
	if (!cache) {
		cache = bangunData({
			kecamatan_1026: parseCsv(kecamatan),
			rawan_desa: parseCsv(rawan),
			desa_non_asn: parseCsv(non),
			profil_petugas: parseCsv(profil),
			pensiun_jenjang: parseCsv(pensiun),
			mutu_desa: parseCsv(mutu),
			sdm: parseCsv(sdm),
			sdm_usia: parseCsv(sdmUsia),
			capaian_kecamatan: parseCsv(capaianKec),
			domisili: parseCsv(domisili),
			capaian_domisili: parseCsv(capaian),
			model_domisili: parseCsv(model),
			cpns_2026: parseCsv(cpns),
			peta_jabatan_provinsi: parseCsv(petaJabatan),
			jenjang_jabatan: parseCsv(jenjang),
			beban_kb: parseCsv(beban),
			pus_desa_kecamatan: parseCsv(pusDesa),
			luas_akses_kecamatan: parseCsv(luasAkses)
		}, waktuTempuh);
	}
	return cache;
}
