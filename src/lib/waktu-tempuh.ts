// Matriks perkiraan waktu tempuh jalan antarkecamatan (menit, bilangan bulat).
// Berkas static/data/csv/waktu_tempuh.csv dihasilkan oleh
// tools/siapkan_waktu_tempuh.py dari routing OSRM/OpenStreetMap.

export interface MatriksWaktu {
	kode: string[];
	indeks: Map<string, number>;
	menit: Uint16Array;
	n: number;
}

/** Baca teks matriks: baris pertama "kode;<tujuan...>", baris berikut "<asal>;<nilai...>". */
export function parseWaktuTempuh(teks: string): MatriksWaktu {
	const baris = teks.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
	if (baris.length < 2) throw new Error('Matriks waktu tempuh kosong');
	const kolom = baris[0].split(';');
	if (kolom[0] !== 'kode') throw new Error('Header matriks waktu tempuh harus diawali "kode"');
	const kode = kolom.slice(1);
	const n = kode.length;
	if (n < 1000) throw new Error(`Jumlah kecamatan matriks waktu tempuh tidak wajar: ${n}`);
	const indeks = new Map<string, number>();
	for (let i = 0; i < n; i++) {
		if (indeks.has(kode[i])) throw new Error(`Kode ganda pada matriks waktu tempuh: ${kode[i]}`);
		indeks.set(kode[i], i);
	}
	const menit = new Uint16Array(n * n);
	const terisi = new Uint8Array(n);
	let jumlahBaris = 0;
	for (let r = 1; r < baris.length; r++) {
		const line = baris[r];
		if (!line.trim()) continue;
		const bagian = line.split(';');
		if (bagian.length !== n + 1) {
			throw new Error(`Jumlah kolom matriks waktu tempuh tidak sesuai pada baris ${r + 1}: ${bagian.length} vs ${n + 1}`);
		}
		const i = indeks.get(bagian[0]);
		if (i === undefined) throw new Error(`Kode asal matriks waktu tempuh tidak dikenal: ${bagian[0]}`);
		if (terisi[i]) throw new Error(`Baris ganda matriks waktu tempuh: ${bagian[0]}`);
		for (let j = 0; j < n; j++) {
			const v = Number(bagian[j + 1]);
			if (!Number.isInteger(v) || v < 0 || v > 65535) {
				throw new Error(`Nilai waktu tempuh tidak valid (${bagian[0]} → ${kode[j]}): ${bagian[j + 1]}`);
			}
			menit[i * n + j] = v;
		}
		terisi[i] = 1;
		jumlahBaris += 1;
	}
	if (jumlahBaris !== n) throw new Error(`Jumlah baris matriks waktu tempuh tidak lengkap: ${jumlahBaris} vs ${n}`);
	return { kode, indeks, menit, n };
}

/** Waktu tempuh (menit) dari indeks asal ke indeks tujuan pada matriks. */
export function waktuTempuh(m: MatriksWaktu, asal: number, tujuan: number): number {
	return m.menit[asal * m.n + tujuan];
}
