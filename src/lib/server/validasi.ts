const MENU = ['utama', 'peta', 'aman', 'analisis', 'nonasn'];
const MAKS_PESAN = 16;
const MAKS_KARAKTER = 16000;

export interface KonteksUI {
	menu?: string;
	labelWilayah?: string;
	prov?: string;
	kab?: string;
	kode?: string;
	pus?: number;
	desa?: number;
	tahun?: number;
	lingkup?: number;
}

export interface HasilValidasi {
	ok: boolean;
	error?: string;
	messages?: { id: string; role: 'user' | 'assistant'; parts: { type: 'text'; text: string }[] }[];
	konteks?: KonteksUI;
}

function bersihkanTeks(v: unknown, maks: number): string | undefined {
	if (typeof v !== 'string') return undefined;
	const t = v.trim();
	if (!t) return undefined;
	return t.slice(0, maks);
}

export function validasiKonteks(konteks: unknown): KonteksUI {
	if (!konteks || typeof konteks !== 'object') return {};
	const k = konteks as Record<string, unknown>;
	const out: KonteksUI = {};
	if (typeof k.menu === 'string' && MENU.includes(k.menu)) out.menu = k.menu;
	const lw = bersihkanTeks(k.labelWilayah, 160);
	if (lw) out.labelWilayah = lw;
	for (const key of ['prov', 'kab', 'kode'] as const) {
		const v = bersihkanTeks(k[key], 80);
		if (v) out[key] = v;
	}
	const angka = (v: unknown, min: number, maks: number) => {
		const n = Number(v);
		return Number.isFinite(n) && n >= min && n <= maks ? Math.trunc(n) : undefined;
	};
	const pus = angka(k.pus, 700, 2000);
	if (pus !== undefined) out.pus = pus;
	const desa = angka(k.desa, 1, 10);
	if (desa !== undefined) out.desa = desa;
	const tahun = angka(k.tahun, 2027, 2031);
	if (tahun !== undefined) out.tahun = tahun;
	const lingkup = angka(k.lingkup, 0, 3);
	if (lingkup !== undefined) out.lingkup = lingkup;
	return out;
}

/**
 * Validasi payload /api/chat. Hanya bagian teks yang diambil dari pesan;
 * bagian tool/HTML dari klien diabaikan untuk mencegah injeksi konteks palsu.
 */
export function validasiPermintaan(body: unknown): HasilValidasi {
	if (!body || typeof body !== 'object') return { ok: false, error: 'Permintaan tidak valid.' };
	const b = body as Record<string, unknown>;
	if (!Array.isArray(b.messages)) return { ok: false, error: 'Daftar pesan tidak valid.' };
	if (b.messages.length < 1 || b.messages.length > 24) return { ok: false, error: 'Jumlah pesan di luar batas (1–24).' };

	const pesanBersih: { id: string; role: 'user' | 'assistant'; parts: { type: 'text'; text: string }[] }[] = [];
	let totalKarakter = 0;
	for (let i = 0; i < b.messages.length; i++) {
		const m = b.messages[i];
		if (!m || typeof m !== 'object') return { ok: false, error: 'Format pesan tidak valid.' };
		const mm = m as Record<string, unknown>;
		if (mm.role !== 'user' && mm.role !== 'assistant') continue;
		if (!Array.isArray(mm.parts)) continue;
		const parts: { type: 'text'; text: string }[] = [];
		for (const p of mm.parts) {
			if (!p || typeof p !== 'object') continue;
			const pp = p as Record<string, unknown>;
			if (pp.type !== 'text' || typeof pp.text !== 'string') continue;
			const teks = pp.text.trim();
			if (!teks) continue;
			parts.push({ type: 'text', text: teks });
			totalKarakter += teks.length;
		}
		if (!parts.length) continue;
		const id = typeof mm.id === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(mm.id) ? mm.id : `p${i}`;
		pesanBersih.push({ id, role: mm.role, parts });
	}
	if (!pesanBersih.length) return { ok: false, error: 'Pesan kosong.' };
	if (totalKarakter > MAKS_KARAKTER) return { ok: false, error: `Percakapan terlalu panjang (maks. ${MAKS_KARAKTER} karakter). Hapus percakapan lalu mulai lagi.` };
	const terakhir = pesanBersih[pesanBersih.length - 1];
	if (terakhir.role !== 'user') return { ok: false, error: 'Pesan terakhir harus berasal dari pengguna.' };
	const terpotong = pesanBersih.slice(-MAKS_PESAN);
	return { ok: true, messages: terpotong, konteks: validasiKonteks(b.konteks) };
}

export function sessionIdValid(header: string | null): string {
	if (header && /^[A-Za-z0-9_-]{8,64}$/.test(header)) return header;
	return crypto.randomUUID();
}
