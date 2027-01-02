export { LABEL_LAYANAN } from './engine';

export const WARNA = {
	biru: '#155AE8',
	tua: '#0B1A3A',
	tinta: '#0B1A3A',
	redup: '#526480',
	jingga: '#BE4925',
	emas: '#B8892B',
	hijau: '#08796F',
	abu: '#AABEDC',
	garis: '#E1E8F2',
	latar: '#F1F5FB'
};

export const WARNA_PETA = ['#C9DDF0', '#FED8A3', '#F7A85D', '#DA682C', '#923617', '#ADB6BE'];
export const WARNA_ZONA: Record<string, string> = { Optimal: '#059669', Jenuh: '#64748B', Kritis: '#DC2626' };

export const TINGKAT: Record<string, string> = { prov: 'Provinsi', kab: 'Kabupaten/kota', kec: 'Kecamatan' };
export const PILIHAN_TINGKAT = [
	{ value: 'prov', label: 'Provinsi' },
	{ value: 'kab', label: 'Kabupaten/kota' },
	{ value: 'kec', label: 'Kecamatan' }
];
export const MODE_SIMULASI = [
	{ value: 'awal', label: 'Sebelum' },
	{ value: 'sisa', label: 'Sesudah' }
];

export const PESAN_VERIFIKASI = 'Data wilayah memerlukan verifikasi. Buka menu Peta dan Rincian untuk meninjau.';
export const PESAN_TANPA_USULAN = 'Tidak terdapat rekomendasi penempatan ASN dari atau ke wilayah terpilih.';
export const LABEL_TERATASI = 'Kekurangan yang teratasi';
export const LABEL_TANPA_CATATAN = 'Belum tersedia catatan petugas pada K/0';
export const LABEL_TANPA_NONASN = 'Belum tersedia catatan petugas Non-ASN pada K/0';
export const LABEL_VERIFIKASI = 'Perlu verifikasi';
export const LABEL_DESA_NON = 'Desa yang hanya dibina Non-ASN';

export const JENJANG_BANDS = ['<25', '25–34', '35–44', '45–54', '55+'];
export const KATEGORI_DOMISILI = ['Desa binaan', 'Beda desa', 'Beda kecamatan', 'Beda kabupaten/kota', 'Beda provinsi'];

export const KATEGORI_CPNS = ['Umum', 'Disabilitas', 'Lulusan terbaik', 'Papua'];
export const JABATAN_CPNS = ['PKB Ahli Pertama', 'PLKB Terampil', 'Jabatan lain (non-PKB/PLKB)'];

export const KATEGORI_BEBAN = [
	{ label: 'Belum ada catatan petugas di K/0', rentang: 'Belum ada catatan petugas di K/0', zona: 'Kritis' },
	{ label: '≤1 desa', rentang: 'Sampai dengan 1 desa/kelurahan per FTE', zona: 'Jenuh' },
	{ label: '1–2 desa', rentang: 'Lebih dari 1 sampai dengan 2 desa/kelurahan per FTE', zona: 'Optimal' },
	{ label: '2–3 desa', rentang: 'Lebih dari 2 sampai dengan 3 desa/kelurahan per FTE', zona: 'Optimal' },
	{ label: '3–4 desa', rentang: 'Lebih dari 3 sampai dengan 4 desa/kelurahan per FTE', zona: 'Kritis' },
	{ label: '4–6 desa', rentang: 'Lebih dari 4 sampai dengan 6 desa/kelurahan per FTE', zona: 'Kritis' },
	{ label: '>6 desa', rentang: 'Lebih dari 6 desa/kelurahan per FTE', zona: 'Kritis' }
];

export function formatId(x: number, des = 0): string {
	return Number(x).toLocaleString('id-ID', { minimumFractionDigits: des, maximumFractionDigits: des });
}

export function escCsv(v: unknown): string {
	if (v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v))) return '—';
	const s = String(v);
	if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
	return s;
}

export function unduhCsv(nama: string, kolom: { key: string; label: string }[], rows: Record<string, any>[]) {
	const baris = [kolom.map((k) => escCsv(k.label)).join(',')];
	for (const r of rows) baris.push(kolom.map((k) => escCsv(r[k.key])).join(','));
	const blob = new Blob(['\ufeff' + baris.join('\r\n')], { type: 'text/csv;charset=utf-8' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = nama;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
