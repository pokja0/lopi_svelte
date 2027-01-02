import { hitung, saring, type Model, type Kecamatan, type HasilRow, type FilterWilayah } from './engine';
import type { DataBundle } from './data';

export type MenuKey = 'utama' | 'peta' | 'aman' | 'analisis' | 'nonasn';

export const MENU: { key: MenuKey; label: string; icon: string }[] = [
	{ key: 'utama', label: 'Ringkasan Formasi', icon: 'bi-grid' },
	{ key: 'peta', label: 'Peta dan Rincian', icon: 'bi-map' },
	{ key: 'aman', label: 'Desa dan Petugas', icon: 'bi-house-door' },
	{ key: 'analisis', label: 'Layanan dan Data', icon: 'bi-bar-chart-line' },
	{ key: 'nonasn', label: 'Non-ASN', icon: 'bi-people' }
];

export const BEBAN_AWAL = { pus: 1250, desa: 3 };

class AppState {
	data = $state<DataBundle | null>(null);
	loading = $state(true);
	error = $state<string | null>(null);
	menu = $state<MenuKey>('utama');
	prov = $state('*');
	kab = $state('*');
	kode = $state('*');
	periode = $state(2031);
	lingkup = $state(3);
	pus = $state(BEBAN_AWAL.pus);
	desa = $state(BEBAN_AWAL.desa);
	resetToken = $state(0);
	geoBatas = $state<{ kec: any; prov: any } | null>(null);
	geoLoading = $state(false);
	geoError = $state<string | null>(null);
	urlTimer: ReturnType<typeof setTimeout> | null = null;

	w = $derived.by((): FilterWilayah => {
		if (!this.data) return { prov: '*', kab: '*', kode: '*' };
		const wil = this.data.wilayah;
		let pr = this.prov;
		let kb = this.kab;
		let kd = this.kode;
		if (!wil.some((r) => r.prov === pr)) pr = '*';
		const kabValid = new Set(wil.filter((r) => pr === '*' || r.prov === pr).map((r) => r.kab));
		if (!kabValid.has(kb)) kb = '*';
		const x = wil.filter((r) => (pr === '*' || r.prov === pr) && (kb === '*' || r.kab === kb));
		const cocok = x.find((r) => r.kode === kd);
		if (cocok) {
			pr = cocok.prov;
			kb = cocok.kab;
		} else {
			kd = '*';
		}
		if (kb !== '*' && pr === '*') pr = x[0].prov;
		return { prov: pr, kab: kb, kode: kd };
	});

	semua = $derived.by((): Model[] | null => {
		if (!this.data) return null;
		const basis = this.data.basis;
		return [0, 1, 2, 3].map((i) => hitung(basis, this.pus, this.desa, i, this.periode, this.data!.waktu));
	});

	model = $derived.by((): Model | null => (this.semua ? this.semua[this.lingkup] : null));

	lok = $derived.by((): Kecamatan[] => (this.data ? saring(this.data.wilayah, this.w) : []));

	hasil = $derived.by((): HasilRow[] => (this.model ? saring(this.model.d, this.w) : []));

	pendukung = $derived(['aman', 'analisis', 'nonasn'].includes(this.menu));

	menuAktif = $derived(MENU.find((m) => m.key === this.menu) ?? MENU[0]);

	inisialisasi(data: DataBundle) {
		this.data = data;
		this.loading = false;
	}

	aturReset() {
		this.prov = '*';
		this.kab = '*';
		this.kode = '*';
		this.periode = 2031;
		this.lingkup = 3;
		this.pus = BEBAN_AWAL.pus;
		this.desa = BEBAN_AWAL.desa;
		this.resetToken += 1;
	}

	pilihLingkup(i: number) {
		if (i >= 1 && i <= 3) this.lingkup = i;
	}

	ubahProv(v: string) {
		this.prov = v;
		this.kab = '*';
		this.kode = '*';
	}
	ubahKab(v: string) {
		this.kab = v;
		this.kode = '*';
	}

	/** Terapkan parameter URL (?menu=...&prov=...&pus=...). */
	bacaUrl() {
		if (typeof window === 'undefined') return;
		const q = new URLSearchParams(window.location.search);
		const menu = q.get('menu');
		if (menu && MENU.some((m) => m.key === menu)) this.menu = menu as MenuKey;
		const prov = q.get('prov');
		if (prov) this.prov = prov;
		const kab = q.get('kab');
		if (kab) this.kab = kab;
		const kode = q.get('kode');
		if (kode) this.kode = kode;
		if (q.has('tahun')) {
			const th = Number(q.get('tahun'));
			if ([2027, 2028, 2029, 2030, 2031].includes(th)) this.periode = th;
		}
		if (q.has('lingkup')) {
			const lk = Number(q.get('lingkup'));
			if ([1, 2, 3].includes(lk)) this.lingkup = lk;
		}
		if (q.has('pus')) {
			const p = Number(q.get('pus'));
			if (p >= 700 && p <= 2000 && Number.isInteger(p)) this.pus = p;
		}
		if (q.has('desa')) {
			const d = Number(q.get('desa'));
			if (d >= 1 && d <= 10 && Number.isInteger(d)) this.desa = d;
		}
	}

	/** Susun URL dari state saat ini; dipanggil sinkron agar effect Svelte melacak semua state. */
	susunUrl() {
		const q = new URLSearchParams();
		q.set('menu', this.menu);
		if (this.prov !== '*') q.set('prov', this.prov);
		if (this.kab !== '*') q.set('kab', this.kab);
		if (this.kode !== '*') q.set('kode', this.kode);
		if (this.periode !== 2031) q.set('tahun', String(this.periode));
		if (this.lingkup !== 3) q.set('lingkup', String(this.lingkup));
		if (this.pus !== BEBAN_AWAL.pus) q.set('pus', String(this.pus));
		if (this.desa !== BEBAN_AWAL.desa) q.set('desa', String(this.desa));
		return `${window.location.pathname}?${q.toString()}${window.location.hash}`;
	}

	terapkanUrl(url: string) {
		try {
			window.history.replaceState(null, '', url);
		} catch {
			// riwayat peramban ditolak; URL tetap berfungsi tanpa sinkronisasi
		}
	}

	tulisUrl() {
		if (typeof window === 'undefined' || !this.data) return;
		const url = this.susunUrl();
		if (this.urlTimer) clearTimeout(this.urlTimer);
		this.urlTimer = setTimeout(() => {
			this.urlTimer = null;
			this.terapkanUrl(url);
		}, 120);
	}

	tulisUrlSegera() {
		if (typeof window === 'undefined' || !this.data) return;
		if (this.urlTimer) {
			clearTimeout(this.urlTimer);
			this.urlTimer = null;
		}
		this.terapkanUrl(this.susunUrl());
	}
}

export const app = new AppState();
