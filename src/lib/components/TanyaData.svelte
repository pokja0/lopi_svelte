<script>
	import { tick } from 'svelte';
	import { Chat } from '@ai-sdk/svelte';
	import { DefaultChatTransport } from 'ai';
	import { app } from '../state.svelte';
	import { judul, LINGKUP_NAMA } from '../engine';
	import ChatMarkdown from './ChatMarkdown.svelte';

	const SARAN = [
		'Berapa sisa kekurangan formasi di Sulawesi Barat?',
		'Kecamatan mana dengan sisa kekurangan terbesar?',
		'Bandingkan capaian Non-ASN dan ASN',
		'Berapa desa yang memerlukan petugas pengganti hingga 2029?'
	];

	let terbuka = $state(false);
	let input = $state('');
	let pesanEl = $state(null);
	let inputEl = $state(null);
	let detik = $state(0);
	let mulai = 0;

	function ambilSessionId() {
		let id = sessionStorage.getItem('lopi-chat-session');
		if (!id) {
			id = crypto.randomUUID();
			sessionStorage.setItem('lopi-chat-session', id);
		}
		return id;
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
		peringkat_wilayah: 'Menyusun peringkat wilayah',
		statistik_petugas: 'Membaca data desa dan petugas',
		statistik_layanan: 'Membaca layanan dan data',
		statistik_nonasn: 'Membaca data Non-ASN'
	};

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
		if (t !== input) input = '';
		else input = '';
		chat.sendMessage({ text: t.slice(0, 2000) }).catch(() => {});
	}

	function onSubmit(e) {
		e.preventDefault();
		kirimTeks(input);
	}

	function onKeydown(e) {
		if (e.key === 'Enter' && !e.shiftKey) {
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
		await tick();
		inputEl?.focus();
	}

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
	<div class="tanya-panel" role="dialog" aria-modal="false" aria-label="Tanya Data LOPI PKB">
		<header class="tanya-kepala">
			<div class="tanya-judul">
				<span class="tanya-ikon"><i class="bi bi-stars"></i></span>
				<div>
					<h2>Tanya Data</h2>
					<span>Asisten LOPI PKB · data agregat Non-PII</span>
				</div>
			</div>
			<div class="tanya-aksi">
				<button type="button" class="btn-ikon" onclick={hapus} title="Hapus percakapan" aria-label="Hapus percakapan" disabled={!chat.messages.length && !proses}>
					<i class="bi bi-trash3"></i>
				</button>
				<button type="button" class="btn-ikon" onclick={() => (terbuka = false)} title="Tutup" aria-label="Tutup Tanya Data">
					<i class="bi bi-x-lg"></i>
				</button>
			</div>
		</header>
		<div class="tanya-konteks" title="Konteks filter yang dikirim ke asisten">
			<i class="bi bi-sliders2"></i><span>{konteksLabel}</span>
		</div>

		<div class="tanya-pesan" bind:this={pesanEl} aria-live="polite">
			{#if !chat.messages.length}
				<div class="tanya-kosong">
					<span class="tanya-kosong-ikon"><i class="bi bi-chat-square-text"></i></span>
					<h3>Tanya tentang data LOPI PKB</h3>
					<p>Jawaban disusun dari data agregat Non-PII dan mesin simulasi yang sama dengan dasbor. Angka penting tetap periksa di dasbor.</p>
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
				{:else}
					<div class="chat-baris asisten">
						<div class="chat-bubble asisten">
							{#if teksDari(m)}
								<ChatMarkdown teks={teksDari(m)} />
							{/if}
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
				placeholder="Tanya tentang formasi, wilayah, Non-ASN…"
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
		<div class="tanya-kaki">Jawaban AI dapat keliru; verifikasi angka penting di dasbor. Jangan masukkan data pribadi.</div>
	</div>
{/if}
