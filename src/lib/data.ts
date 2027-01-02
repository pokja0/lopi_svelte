import { asset } from '$app/paths';
import { parseCsv, bangunData, NAMA_CSV, type DataBundle } from './data-core';

export * from './data-core';

async function muatTeks(nama: string): Promise<string> {
	const res = await fetch(asset(`data/csv/${nama}` as never));
	if (!res.ok) throw new Error(`Gagal memuat data/csv/${nama} (${res.status})`);
	return res.text();
}

async function muatCsv(nama: string): Promise<Record<string, string>[]> {
	return parseCsv(await muatTeks(nama));
}

export async function muatData(): Promise<DataBundle> {
	const [daftar, waktuTeks] = await Promise.all([
		Promise.all(NAMA_CSV.map((nama) => muatCsv(`${nama}.csv`))),
		muatTeks('waktu_tempuh.csv')
	]);
	const raw: Record<string, Record<string, string>[]> = {};
	NAMA_CSV.forEach((nama, i) => (raw[nama] = daftar[i]));
	return bangunData(raw, waktuTeks);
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
