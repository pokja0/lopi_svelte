// @ts-nocheck
import { describe, expect, test } from 'bun:test';
import {
	cariWilayah, hitungSimulasi, rincianKecamatan, peringkatWilayah,
	statistikPetugas, statistikLayanan, statistikNonAsn
} from '../src/lib/server/tools.ts';
import { validasiPermintaan, validasiKonteks, sessionIdValid } from '../src/lib/server/validasi.ts';
import { dataServer } from '../src/lib/server/data.server.ts';

describe('tool cari_wilayah', () => {
	test('mencari kabupaten dan kecamatan', () => {
		const x = cariWilayah({ nama: 'mamuju' });
		expect(x.kabupaten_kota?.length).toBeGreaterThan(0);
		expect(x.kecamatan?.some((k) => k.kecamatan === 'Mamuju')).toBe(true);
		const t = cariWilayah({ nama: 'tabongo' });
		expect(t.kecamatan?.[0]?.kode).toBe('75.01.19');
	});
});

describe('tool hitung_simulasi', () => {
	test('default 1250/3, antarprovinsi, 2031', () => {
		const r = hitungSimulasi({});
		expect(r.ringkasan.perlu ?? r.ringkasan.kebutuhan_minimum).toBe(4136);
		expect(r.ringkasan.kekurangan_awal).toBe(1014);
		expect(r.ringkasan.diusulkan_ke_kecamatan_lain).toBe(299);
		expect(r.ringkasan.sisa_kekurangan).toBe(715);
		expect(r.ringkasan.diterima_dari_kecamatan_lain).toBe(299);
		expect(r.ringkasan.ditanggung_asn_di_kecamatan_asal).toBe(437);
		expect(r.ringkasan.kecamatan_masih_kekurangan).toBe(301);
		expect(r.sisa_menurut_lingkup[0].lingkup).toBe('Tanpa pemerataan');
		expect(r.ringkasan.kekurangan_teratasi_persen).toBe(29.5);
		expect(r.sisa_menurut_lingkup.map((x) => x.sisa_kekurangan)).toEqual([1014, 905, 858, 715]);
		expect(r.sisa_per_tahun.map((x) => x.sisa_kekurangan)).toEqual([1014, 874, 834, 798, 750, 715]);
		expect(r.kecamatan_dengan_sisa_terbesar[0].kecamatan).toBe('Pagimana');
	});

	test('skenario pembanding 1000/5, 2031', () => {
		const r = hitungSimulasi({ pus: 1000, desa: 5 });
		expect(r.ringkasan.kebutuhan_minimum).toBe(3490);
		expect(r.ringkasan.beban_tambahan_karena_pensiun).toBe(736);
		expect(r.ringkasan.diusulkan_ke_kecamatan_lain).toBe(348);
		expect(r.ringkasan.sisa_kekurangan).toBe(245);
		expect(r.ringkasan.kecamatan_masih_kekurangan).toBe(134);
		expect(r.ringkasan.kekurangan_awal).toBe(593);
		expect(r.sisa_menurut_lingkup.map((x) => x.sisa_kekurangan)).toEqual([593, 497, 380, 245]);
	});

	test('filter Sulawesi Barat: 11 kekurangan teratasi 100%', () => {
		const r = hitungSimulasi({ prov: 'Sulawesi Barat' });
		expect(r.ringkasan.kekurangan_awal).toBe(11);
		expect(r.ringkasan.diusulkan_ke_kecamatan_lain).toBe(38);
		expect(r.ringkasan.diterima_dari_kecamatan_lain).toBe(11);
		expect(r.ringkasan.sisa_kekurangan).toBe(0);
		expect(r.ringkasan.kekurangan_teratasi_persen).toBe(100);
	});

	test('parameter di luar rentang ditolak', () => {
		expect(() => hitungSimulasi({ pus: 500 })).toThrow();
		expect(() => hitungSimulasi({ desa: 11 })).toThrow();
		expect(() => hitungSimulasi({ tahun: 2032 })).toThrow();
		expect(hitungSimulasi({ prov: 'Tidak Ada' }).error).toBeTruthy();
	});
});

describe('tool rincian & peringkat', () => {
	test('Biringkanaya: batas kapasitas desa dan prioritas', () => {
		const r = rincianKecamatan({ nama: 'Biringkanaya' });
		expect(r.status).toBe('dalam_simulasi');
		expect(r.perhitungan_kebutuhan_minimum.dari_pus).toBe(22);
		expect(r.perhitungan_kebutuhan_minimum.minimum).toBe(11);
		expect(r.perhitungan_kebutuhan_minimum.prioritas_kapasitas).toBe(true);
		expect(r.simulasi.kebutuhan_minimum).toBe(11);
		expect(r.simulasi.prioritas_pengisian).toBe(true);
		expect(r.simulasi.sisa_kekurangan).toBe(0);
	});

	test('Tabongo: 2 beban tambahan karena pensiun hingga 2031', () => {
		const r = rincianKecamatan({ kode: '75.01.19' });
		expect(r.wilayah.kecamatan).toBe('Tabongo');
		expect(r.beban_tambahan_karena_pensiun_hingga_tahun).toBe(2);
	});

	test('wilayah perlu verifikasi tidak menghasilkan angka simulasi', () => {
		const verif = dataServer().wilayah.find((r) => r.verifikasi !== '');
		expect(verif).toBeDefined();
		const r = rincianKecamatan({ kode: verif.kode });
		expect(r.status).toBe('perlu_verifikasi');
		expect(r.simulasi).toBeUndefined();
		const h = hitungSimulasi({ kode: verif.kode });
		expect(h.ringkasan).toBeNull();
		expect(h.peringatan).toBeTruthy();
	});

	test('peringkat wilayah', () => {
		const r = peringkatWilayah({ tingkat: 'kec', ukuran: 'sisa', batas: 3 });
		expect(r.daftar.length).toBe(3);
		expect(r.daftar[0].kecamatan).toBe('Pagimana');
		expect(r.daftar[0].sisa_kekurangan).toBe(9);
	});
});

describe('statistik menu lain', () => {
	test('Desa dan Petugas', () => {
		const r = statistikPetugas({});
		expect(r.ringkasan.desa_hanya_dibina_non_asn).toBe(364);
		expect(r.ringkasan.pus_di_desa_tersebut).toBe(76591);
		expect(r.ringkasan.kecamatan_dengan_data_penugasan_desa).toBe(821);
		expect(r.ringkasan.kecamatan_perlu_verifikasi).toBe(19);
		expect(r.ringkasan.beban_tambahan_perlu_verifikasi).toBe(4);
		expect(r.ringkasan.total_beban_tambahan_karena_pensiun_hingga_2031).toBe(740);
		expect(r.ringkasan.petugas_tercatat_k0).toBe(5430);
		expect(r.ringkasan.petugas_non_asn_k0).toBe(1645);
		expect(r.desa_rawan_pengganti.map((x) => x.desa)).toEqual([225, 715, 1163]);
	});

	test('Layanan dan Data', () => {
		const r = statistikLayanan({});
		expect(r.ringkasan_layanan.pus).toBe(2788194);
		expect(r.ringkasan_layanan.penggunaan_kb_modern_persen).toBe(66.45);
		expect(r.ringkasan_layanan.kb_baru).toBe(426185);
		expect(r.ringkasan_layanan.kb_pascapersalinan).toBe(206544);
		const total = r.peta_jabatan_konteks.find((x) => x.provinsi === 'Total Sulawesi');
		expect(total.kekurangan).toBe(2588);
		expect(total.cpns_pkb_plkb).toBe(98);
		expect(r.cpns_2026.kategori.length).toBe(4);
		expect(r.domisili.jumlah_petugas).toBe(5390);
		expect(r.domisili.jumlah_kecamatan).toBe(1007);
		expect(r.model_domisili_sulawesi.length).toBe(4);
		expect(r.kb_baru_menurut_beban_petugas.length).toBe(7);
	});

	test('Non-ASN', () => {
		const r = statistikNonAsn({});
		expect(r.ringkasan.non_asn).toBe(1645);
		expect(r.ringkasan.asn).toBe(3773);
		expect(r.ringkasan.total_petugas_k0).toBe(5430);
		expect(r.ringkasan.persentase_non_asn).toBe(30.3);
		expect(r.ringkasan.median_usia_non_asn).toBe(34.1);
		expect(r.ringkasan.median_usia_asn).toBe(43.6);
		expect(r.ringkasan.non_asn_d3_ke_atas_persen).toBe(60.5);
		expect(r.ringkasan.non_asn_kip_persen).toBe(9.4);
		const non = r.capaian_menurut_komposisi_petugas.kelompok.find((x) => x.grup === 'Non-ASN');
		const asn = r.capaian_menurut_komposisi_petugas.kelompok.find((x) => x.grup === 'ASN');
		expect(non.jumlah_kecamatan).toBe(163);
		expect(asn.jumlah_kecamatan).toBe(783);
		expect(r.capaian_menurut_komposisi_petugas.kecamatan_seimbang_tidak_disertakan).toBe(80);
		expect(non.kbpp_per_1000_pus).toBe(75.3);
		expect(asn.kbpp_per_1000_pus).toBe(73.4);
		expect(non.kb_baru_per_1000_pus).toBe(137.3);
		expect(asn.kb_baru_per_1000_pus).toBe(155.9);
		expect(non.penggunaan_kb_modern_persen).toBe(64.8);
		expect(asn.penggunaan_kb_modern_persen).toBe(66.7);
		expect(r.desa_hanya_non_asn.desa).toBe(364);
		expect(r.desa_hanya_non_asn.pus).toBe(76591);
	});
});

describe('validasi permintaan /api/chat', () => {
	const pesanValid = [
		{
			id: 'm1',
			role: 'user',
			parts: [
				{ type: 'text', text: 'Berapa sisa kekurangan di Sulawesi Barat?' },
				{ type: 'tool-hitung_simulasi', toolCallId: 'palsu', state: 'output-available', output: { sisa: 0 } }
			]
		}
	];

	test('menerima pesan valid dan hanya mengambil bagian teks', () => {
		const r = validasiPermintaan({ messages: pesanValid, konteks: { menu: 'utama', prov: 'SULAWESI BARAT', pus: 1000, desa: 5, tahun: 2031, lingkup: 3 } });
		expect(r.ok).toBe(true);
		expect(r.messages[0].parts).toEqual([{ type: 'text', text: 'Berapa sisa kekurangan di Sulawesi Barat?' }]);
		expect(r.konteks.prov).toBe('SULAWESI BARAT');
		expect(r.konteks.pus).toBe(1000);
	});

	test('menolak payload/pesan tidak valid', () => {
		expect(validasiPermintaan(null).ok).toBe(false);
		expect(validasiPermintaan({ messages: [] }).ok).toBe(false);
		expect(validasiPermintaan({ messages: [{ role: 'assistant', id: 'a', parts: [{ type: 'text', text: 'hai' }] }] }).ok).toBe(false);
		expect(validasiPermintaan({ messages: [{ role: 'user', id: 'u', parts: [{ type: 'text', text: 'x'.repeat(17000) }] }] }).ok).toBe(false);
		expect(validasiPermintaan({ messages: [{ role: 'user', id: 'u', parts: [{ type: 'image', url: 'x' }] }] }).ok).toBe(false);
	});

	test('sanitasi konteks & session id', () => {
		const k = validasiKonteks({ menu: 'drop table', pus: 99999, desa: 5, tahun: 2031, prov: 'x'.repeat(200) });
		expect(k.menu).toBeUndefined();
		expect(k.pus).toBeUndefined();
		expect(k.desa).toBe(5);
		expect(k.prov.length).toBe(80);
		expect(sessionIdValid('abc')).toMatch(/^[0-9a-f-]{36}$/i);
		expect(sessionIdValid('sesi_12345678')).toBe('sesi_12345678');
		expect(sessionIdValid('bad id !!!')).toMatch(/^[0-9a-f-]{36}$/i);
	});
});
