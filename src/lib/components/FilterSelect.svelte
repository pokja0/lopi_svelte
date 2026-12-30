<script>
	import { tick } from 'svelte';

	let { label, value, options, onchange, searchable = true, ariaLabel = '' } = $props();

	let terbuka = $state(false);
	let cari = $state('');
	let aktif = $state(0);
	let rataKanan = $state(false);
	let wrapEl = $state(null);
	let tombolEl = $state(null);
	let cariEl = $state(null);
	const uid = 'fs-' + Math.random().toString(36).slice(2, 9);

	const terpilih = $derived(options.find((o) => o.value === value) ?? null);
	const tersaring = $derived.by(() => {
		const q = cari.trim().toLowerCase();
		return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
	});

	async function buka() {
		terbuka = true;
		cari = '';
		const idx = options.findIndex((o) => o.value === value);
		aktif = idx >= 0 ? idx : 0;
		if (wrapEl) {
			const r = wrapEl.getBoundingClientRect();
			const lebar = Math.max(r.width, 280);
			rataKanan = window.innerWidth - r.left < lebar + 16;
		}
		if (searchable) {
			await tick();
			cariEl?.focus();
		}
	}

	function tutup() {
		terbuka = false;
		cari = '';
	}

	async function pilih(v) {
		onchange?.(v);
		terbuka = false;
		cari = '';
		await tick();
		tombolEl?.focus();
	}

	$effect(() => {
		if (!terbuka) return;
		function onDown(e) {
			if (wrapEl && !wrapEl.contains(e.target)) tutup();
		}
		function onKey(e) {
			if (e.key === 'Escape') {
				e.preventDefault();
				tutup();
				tombolEl?.focus();
			} else if (e.key === 'ArrowDown') {
				e.preventDefault();
				if (tersaring.length) aktif = (aktif + 1) % tersaring.length;
			} else if (e.key === 'ArrowUp') {
				e.preventDefault();
				if (tersaring.length) aktif = (aktif - 1 + tersaring.length) % tersaring.length;
			} else if (e.key === 'Enter') {
				if (tersaring[aktif]) {
					e.preventDefault();
					pilih(tersaring[aktif].value);
				}
			} else if (e.key === 'Tab') {
				tutup();
			}
		}
		document.addEventListener('pointerdown', onDown);
		document.addEventListener('keydown', onKey);
		return () => {
			document.removeEventListener('pointerdown', onDown);
			document.removeEventListener('keydown', onKey);
		};
	});

	$effect(() => {
		if (terbuka && aktif >= 0) {
			document.getElementById(`${uid}-opsi-${aktif}`)?.scrollIntoView({ block: 'nearest' });
		}
	});
</script>

<div class="saring-item">
	<span class="control-label" id="{uid}-label">{label}</span>
	<div class="fs-wrap {terbuka ? 'terbuka' : ''}" bind:this={wrapEl}>
		<button
			type="button"
			class="fs-trigger"
			bind:this={tombolEl}
			aria-haspopup="listbox"
			aria-expanded={terbuka}
			aria-labelledby="{uid}-label"
			aria-label={ariaLabel || label}
			onclick={() => (terbuka ? tutup() : buka())}
		>
			<span class="fs-nilai" title={terpilih?.label ?? ''}>{terpilih?.label ?? '—'}</span>
			<i class="bi bi-chevron-down fs-chevron"></i>
		</button>
		{#if terbuka}
			<div class="fs-panel {rataKanan ? 'kanan' : ''}" role="dialog" aria-label={label}>
				{#if searchable}
					<div class="fs-cari">
						<i class="bi bi-search"></i>
						<input
							bind:this={cariEl}
							type="search"
							placeholder="Cari {label.toLowerCase()}…"
							value={cari}
							oninput={(e) => {
								cari = e.currentTarget.value;
								aktif = 0;
							}}
							aria-label="Cari {label}"
							autocomplete="off"
						/>
					</div>
				{/if}
				<div class="fs-daftar" role="listbox" aria-labelledby="{uid}-label">
					{#if !tersaring.length}
						<div class="fs-kosong">Tidak ditemukan</div>
					{:else}
						{#each tersaring as o, i (o.value)}
							<button
								type="button"
								id="{uid}-opsi-{i}"
								role="option"
								aria-selected={o.value === value}
								class="fs-opsi {o.value === value ? 'terpilih' : ''} {i === aktif ? 'aktif' : ''}"
								onmouseenter={() => (aktif = i)}
								onclick={() => pilih(o.value)}
							>
								<span>{o.label}</span>
								{#if o.value === value}<i class="bi bi-check2"></i>{/if}
							</button>
						{/each}
					{/if}
				</div>
			</div>
		{/if}
	</div>
</div>
