<script>
	import { tick, onMount } from 'svelte';
	import { asset } from '$app/paths';
	import { Chat } from '@ai-sdk/svelte';
	import { DefaultChatTransport } from 'ai';
	import { app } from '../state.svelte';
	import { judul, LINGKUP_NAMA } from '../engine';
	import ChatMarkdown from './ChatMarkdown.svelte';

	const SARAN = [
		'Berapa sisa kekurangan ASN di Sulawesi Barat?',
		'Bagaimana kemampuan ASN Pamboang pada 2027 jika ada 2 pensiun?',
		'Kecamatan prioritas dengan sisa kekurangan terbesar?',
		'Bandingkan capaian Non-ASN dan ASN'
	];

	let terbuka = $state(false);
	let input = $state('');
	let pesanEl = $state(null);
	let inputEl = $state(null);
	let detik = $state(0);
	let mulai = 0;
	let ukuran = $state(1);
	let lebar = $state(false);
	let waktuCetak = $state('');
	let konteksTerkirim = $state('');
	let idMemori = '';

	onMount(() => {
		try {
			const u = Number(localStorage.getItem('lopi-chat-ukuran'));
			if ([1, 2, 3].includes(u)) ukuran = u;
			lebar = localStorage.getItem('lopi-chat-lebar') === '1';
		} catch {
			// localStorage tidak tersedia
		}
	});

	function idAcak() {
		try {
			if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
		} catch {
			// lanjut ke fallback
		}
		return `sesi-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
	}

	function ambilSessionId() {
		try {
			let id = sessionStorage.getItem('lopi-chat-session');
			if (!id) {
				id = idAcak();
				sessionStorage.setItem('lopi-chat-session', id);
			}
			return id;
		} catch {
			if (!idMemori) idMemori = idAcak();
			return idMemori;
		}
	}

	function konteksSekarang() {
		return {
			menu: app.menu,
			labelWilayah:
				app.w.kode !== '*' ? judul(app.lok[0]?.kec ?? '')
					: app.w.kab !== '*' ? judul(app.w.kab)
					: app.w.prov !== '*' ? judul(app.w.prov) : 'Seluruh Sulawesi',
			prov: app.w.prov,
			kab: app.w.kab,
			kode: app.w.kode,
			pus: app.pus,
			desa: app.desa,
			tahun: app.periode,
			lingkup: app.lingkup
		};
	}

	function buatChat() {
		return new Chat({
			transport: new DefaultChatTransport({
				api: '/api/chat',
				headers: () => ({ 'x-chat-session': ambilSessionId() }),
				body: () => ({ konteks: konteksSekarang() })
			})
		});
	}

	let chat = $state.raw(buatChat());

	const proses = $derived(chat.status === 'submitted' || chat.status === 'streaming');
	const konteksLabel = $derived.by(() => {
		if (!app.data) return '';
		const w = app.w;
		const tempat = w.kode !== '*' ? judul(app.lok[0]?.kec ?? '') : w.kab !== '*' ? judul(w.kab) : w.prov !== '*' ? judul(w.prov) : '6 provinsi';
		if (app.pendukung) return `${app.menuAktif.label} · ${tempat} · ${app.lok.length} kecamatan`;
		return `${app.menuAktif.label} · ${tempat} · ${app.pus} PUS/${app.desa} desa · ${LINGKUP_NAMA[app.lingkup]} · hingga ${app.periode}`;
	});

	const pantau = $derived(
		`${chat.status}|${chat.messages.map((m) => `${m.id}:${(m.parts ?? []).map((p) => p.text ?? p.state ?? '').join('')}`).join('|')}`
	);

	function teksDari(m) {
		return (m.parts ?? [])
			.filter((p) => p.type === 'text')
			.map((p) => p.text ?? '')
			.join('')
			.trim();
	}

	const LABEL_TOOL = {
		hitung_simulasi: 'Menghitung simulasi',
		cari_wilayah: 'Mencari wilayah',
		rincian_kecamatan: 'Membaca rincian kecamatan',
		cek_kemampuan_kecamatan: 'Memeriksa kemampuan kecamatan',
		peringkat_wilayah: 'Menyusun peringkat wilayah',
		statistik_petugas: 'Membaca data desa dan petugas',
		statistik_layanan: 'Membaca layanan dan data',
		statistik_nonasn: 'Membaca data Non-ASN'
	};

	const konteksBerubah = $derived(
		chat.messages.length > 0 && konteksTerkirim !== '' && konteksLabel !== konteksTerkirim
	);

	function toolsAktif(m) {
		const out = [];
		for (const p of m.parts ?? []) {
			const t = String(p.type ?? '');
			const isTool = t.startsWith('tool-') || t === 'dynamic-tool';
			if (!isTool) continue;
			const state = p.state;
			if (state === 'input-streaming' || state === 'input-available') {
				const nama = p.toolName || (t.startsWith('tool-') ? t.slice(5) : 'tool');
				out.push(LABEL_TOOL[nama] ?? 'Mengakses data');
			}
		}
		return [...new Set(out)];
	}

	const labelBerpikir = $derived.by(() => {
		const last = chat.messages[chat.messages.length - 1];
		if (last && last.role === 'assistant') {
			const alat = toolsAktif(last);
			if (alat.length) return alat[0];
		}
		return 'Sedang berpikir';
	});

	const tampilBerpikir = $derived.by(() => {
		if (!proses) return false;
		const last = chat.messages[chat.messages.length - 1];
		if (!last || last.role !== 'assistant') return true;
		return teksDari(last).length === 0;
	});

	const jawabanKosong = $derived.by(() => {
		if (proses || chat.error) return false;
		const last = chat.messages[chat.messages.length - 1];
		return Boolean(last && last.role === 'assistant' && teksDari(last).length === 0);
	});

	async function ulangi() {
		if (proses) return;
		try {
			await chat.regenerate();
		} catch {
			// error ditampilkan oleh chat.error
		}
	}

	$effect(() => {
		if (proses) {
			if (!mulai) mulai = Date.now();
			detik = 0;
			const id = setInterval(() => {
				detik = Math.floor((Date.now() - mulai) / 1000);
			}, 1000);
			return () => clearInterval(id);
		}
		mulai = 0;
		detik = 0;
	});

	function pesanError(err) {
		const mentah = err?.message ?? String(err ?? '');
		try {
			const j = JSON.parse(mentah);
			if (j && typeof j.error === 'string') return j.error;
		} catch {
			// bukan JSON
		}
		return mentah || 'Terjadi kesalahan saat menghubungi asisten.';
	}

	async function buka() {
		terbuka = true;
		await tick();
		inputEl?.focus();
	}

	function kirimTeks(teks) {
		const t = String(teks ?? input).trim();
		if (!t || proses) return;
		input = '';
		konteksTerkirim = konteksLabel;
		chat.sendMessage({ text: t.slice(0, 2000) }).catch(() => {});
	}

	function onSubmit(e) {
		e.preventDefault();
		kirimTeks(input);
	}

	function onKeydown(e) {
		if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
			e.preventDefault();
			kirimTeks(input);
		}
	}

	async function hentikan() {
		try {
			await chat.stop();
		} catch {
			// abaikan
		}
	}

	async function hapus() {
		await hentikan();
		chat = buatChat();
		input = '';
		konteksTerkirim = '';
		await tick();
		inputEl?.focus();
	}

	function ubahUkuran(delta) {
		const baru = Math.min(3, Math.max(1, ukuran + delta));
		if (baru === ukuran) return;
		ukuran = baru;
		try {
			localStorage.setItem('lopi-chat-ukuran', String(baru));
		} catch {
			// abaikan
		}
	}

	function toggleLebar() {
		lebar = !lebar;
		try {
			localStorage.setItem('lopi-chat-lebar', lebar ? '1' : '0');
		} catch {
			// abaikan
		}
	}

	function simpanPdf() {
		if (!chat.messages.length || proses) return;
		waktuCetak = new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
		document.body.classList.add('cetak-chat');
		const bersih = () => {
			document.body.classList.remove('cetak-chat');
			window.removeEventListener('afterprint', bersih);
		};
		window.addEventListener('afterprint', bersih);
		setTimeout(() => {
			window.print();
			setTimeout(bersih, 2000);
		}, 80);
	}

	const namaUkuran = $derived(ukuran === 1 ? 'normal' : ukuran === 2 ? 'besar' : 'sangat besar');

	$effect(() => {
		if (!terbuka) return;
		function onKey(e) {
			if (e.key === 'Escape') terbuka = false;
		}
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});

	$effect(() => {
		pantau;
		if (terbuka) {
			tick().then(() => {
				if (pesanEl) pesanEl.scrollTop = pesanEl.scrollHeight;
			});
		}
	});
</script>

<button type="button" class="tanya-fab {terbuka ? 'sembunyi' : ''}" onclick={buka} aria-label="Buka Tanya Data">
	<i class="bi bi-stars"></i>
	<span>Tanya Data</span>
</button>

{#if terbuka}
	<div class="tanya-panel ukuran-{ukuran} {lebar ? 'lebar' : ''}" role="dialog" aria-modal="false" aria-label="Tanya Data LOPI PKB">
		<div class="cetak-kepala">
			<div class="cetak-merek">
				<img src={asset('logo/lopi.svg')} alt="" width="46" height="46" />
				<div>
					<h1>LOPI PKB — Percakapan Tanya Data</h1>
					<p>{konteksLabel}</p>
					<p>Disimpan: {waktuCetak}</p>
				</div>
			</div>
		</div>
		<header class="tanya-kepala">
			<div class="tanya-judul">
				<span class="tanya-ikon"><img src={asset('logo/lopi.svg')} alt="" width="32" height="32" /></span>
				<div>
					<h2>Tanya Data</h2>
					<span>Asisten analisis LOPI PKB · data agregat Non-PII</span>
				</div>
			</div>
			<div class="tanya-aksi">
				<button
					type="button"
					class="btn-ikon"
					onclick={simpanPdf}
					title={proses ? 'Tunggu jawaban selesai sebelum menyimpan PDF' : 'Simpan percakapan sebagai PDF'}
					aria-label="Simpan percakapan sebagai PDF"
					disabled={!chat.messages.length || proses}
				>
					<i class="bi bi-file-earmark-pdf"></i>
				</button>
				<button type="button" class="btn-ikon" onclick={hapus} title="Hapus percakapan" aria-label="Hapus percakapan" disabled={!chat.messages.length && !proses}>
					<i class="bi bi-trash3"></i>
				</button>
				<button type="button" class="btn-ikon" onclick={() => (terbuka = false)} title="Tutup" aria-label="Tutup Tanya Data">
					<i class="bi bi-x-lg"></i>
				</button>
			</div>
		</header>
		<div class="tanya-konteks">
			<div class="tanya-konteks-teks" title="Konteks filter yang dikirim ke asisten">
				<i class="bi bi-sliders2"></i><span>{konteksLabel}</span>
			</div>
			<div class="tanya-alat" role="group" aria-label="Pengaturan tampilan percakapan">
				<button type="button" class="btn-teks" onclick={() => ubahUkuran(-1)} disabled={ukuran <= 1} title="Perkecil teks" aria-label="Perkecil teks">A−</button>
				<button type="button" class="btn-teks" onclick={() => ubahUkuran(1)} disabled={ukuran >= 3} title="Perbesar teks (sekarang: {namaUkuran})" aria-label="Perbesar teks">A+</button>
				<button
					type="button"
					class="btn-teks"
					onclick={toggleLebar}
					title={lebar ? 'Kembalikan ukuran panel' : 'Perbesar panel untuk membaca lebih lega'}
					aria-label={lebar ? 'Kembalikan ukuran panel' : 'Perbesar panel'}
				>
					<i class="bi {lebar ? 'bi-arrows-angle-contract' : 'bi-arrows-angle-expand'}"></i>
				</button>
			</div>
		</div>
		{#if konteksBerubah}
			<div class="tanya-berubah" role="status">
				<i class="bi bi-arrow-repeat"></i> Filter berubah — pertanyaan berikutnya memakai konteks terbaru.
			</div>
		{/if}

		<div class="tanya-pesan" bind:this={pesanEl} aria-live="polite">
			{#if !chat.messages.length}
				<div class="tanya-kosong">
					<span class="tanya-kosong-ikon"><i class="bi bi-chat-square-text"></i></span>
					<h3>Tanya data dan rekomendasi LOPI PKB</h3>
					<p>Jawaban disusun dari data agregat Non-PII dan mesin simulasi yang sama dengan dasbor. Verifikasi angka utama di dasbor sebelum digunakan dalam rekomendasi resmi.</p>
					<div class="tanya-saran">
						{#each SARAN as s}
							<button type="button" onclick={() => kirimTeks(s)}>{s}</button>
						{/each}
					</div>
				</div>
			{/if}

			{#each chat.messages as m (m.id)}
				{#if m.role === 'user'}
					<div class="chat-baris pengguna">
						<div class="chat-bubble pengguna">{teksDari(m)}</div>
					</div>
				{:else if teksDari(m)}
					<div class="chat-baris asisten">
						<div class="chat-bubble asisten">
							<ChatMarkdown teks={teksDari(m)} />
						</div>
					</div>
				{/if}
			{/each}

			{#if tampilBerpikir}
				<div class="chat-baris asisten">
					<div class="chat-bubble asisten chat-berpikir" role="status" aria-live="polite">
						<span class="spinner kecil"></span>
						<span class="chat-berpikir-teks">{labelBerpikir}<span class="titik-tiga" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></span>
						{#if detik >= 1}<em>{detik} dtk</em>{/if}
					</div>
				</div>
			{/if}

			{#if jawabanKosong}
				<div class="chat-kosong-jawaban" role="alert">
					<span><i class="bi bi-arrow-repeat"></i> Jawaban belum terbentuk (mungkin proses terlalu panjang). Silakan coba lagi atau persingkat pertanyaan.</span>
					<button type="button" onclick={ulangi}><i class="bi bi-arrow-clockwise"></i> Coba lagi</button>
				</div>
			{/if}

			{#if chat.error}
				<div class="chat-galat" role="alert">
					<i class="bi bi-exclamation-triangle"></i>
					<span>{pesanError(chat.error)}</span>
				</div>
			{/if}
		</div>

		<form class="tanya-input" onsubmit={onSubmit}>
			<textarea
				bind:this={inputEl}
				bind:value={input}
				rows="1"
				maxlength="2000"
				placeholder="Tanyakan rekomendasi penataan ASN, wilayah, atau Non-ASN…"
				aria-label="Pertanyaan untuk Tanya Data"
				onkeydown={onKeydown}
				disabled={false}
			></textarea>
			{#if proses}
				<button type="button" class="tanya-kirim stop" onclick={hentikan} title="Hentikan" aria-label="Hentikan jawaban">
					<i class="bi bi-stop-fill"></i>
				</button>
			{:else}
				<button type="submit" class="tanya-kirim" disabled={!input.trim()} title="Kirim" aria-label="Kirim pertanyaan">
					<i class="bi bi-send"></i>
				</button>
			{/if}
		</form>
		<div class="tanya-kaki">Rekomendasi bersifat indikatif dan tidak mengikat; verifikasi angka di dasbor dan pertimbangkan kesediaan pegawai serta kondisi keluarga. Jangan masukkan data pribadi.</div>
		<div class="cetak-kaki">
			Dibuat dengan dasbor LOPI PKB — Tanya Data · Data agregat Non-PII · Rekomendasi bersifat indikatif dan tidak mengikat; verifikasi angka di dasbor serta pertimbangkan kesediaan pegawai dan kondisi keluarga.
		</div>
	</div>
{/if}
