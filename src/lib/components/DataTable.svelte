<script>
	import { angka } from '../engine';

	let {
		columns,
		rows,
		pageSizeDefault = 10,
		pageSizes = null,
		searchPlaceholder = 'Cari',
		searchable = true,
		rowClass = null,
		cellClass = null,
		emptyText = 'Tidak tersedia data untuk pilihan ini.',
		totalRow = null
	} = $props();

	let q = $state('');
	let sortKey = $state(null);
	let sortDir = $state(1);
	let halaman = $state(1);
	let ukuran = $state(0);
	const uk = $derived(ukuran || pageSizeDefault);

	function mentah(r, c) {
		return c.get ? c.get(r) : r[c.key];
	}

	function tampil(r, c) {
		const v = mentah(r, c);
		if (c.format) return c.format(v, r);
		if (typeof v === 'number') return angka(v);
		return v === null || v === undefined || v === '' ? '—' : String(v);
	}

	const tersaring = $derived.by(() => {
		const cari = q.trim().toLowerCase();
		let out = rows;
		if (cari) {
			out = out.filter((r) => columns.some((c) => tampil(r, c).toLowerCase().includes(cari)));
		}
		if (sortKey !== null) {
			const c = columns.find((x) => x.key === sortKey);
			if (c) {
				out = out.slice().sort((a, b) => {
					const va = mentah(a, c);
					const vb = mentah(b, c);
					const aNa = va === null || va === undefined || va === '' || (typeof va === 'number' && Number.isNaN(va));
					const bNa = vb === null || vb === undefined || vb === '' || (typeof vb === 'number' && Number.isNaN(vb));
					if (aNa && bNa) return 0;
					if (aNa) return 1;
					if (bNa) return -1;
					if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * sortDir;
					return String(va).localeCompare(String(vb), 'id') * sortDir;
				});
			}
		}
		return out;
	});

	const total = $derived(tersaring.length);
	const maksHal = $derived(Math.max(1, Math.ceil(total / uk)));
	const hal = $derived(Math.min(halaman, maksHal));
	const mulai = $derived((hal - 1) * uk);
	const potongan = $derived(tersaring.slice(mulai, mulai + uk));
	const pilihanUkuran = $derived.by(() => {
		const n = total;
		const dasar = pageSizes ?? [10, 25, 50, 100];
		const set = new Set([...dasar, n].filter((v) => v > 0 && v <= Math.max(n, pageSizeDefault)));
		if (!set.size) set.add(pageSizeDefault);
		return [...set].sort((a, b) => a - b);
	});

	function urut(key) {
		if (sortKey === key) {
			if (sortDir === 1) sortDir = -1;
			else {
				sortKey = null;
				sortDir = 1;
			}
		} else {
			sortKey = key;
			sortDir = 1;
		}
	}
</script>

<div class="tabel-wilayah">
	{#if searchable}
		<div class="dt-atas">
			<label class="dt-cari">
				<i class="bi bi-search"></i>
				<input type="search" placeholder={searchPlaceholder} bind:value={q} oninput={() => (halaman = 1)} aria-label={searchPlaceholder} />
			</label>
			{#if pilihanUkuran.length > 1}
				<label class="dt-ukuran">
					Tampilkan
					<select value={uk} onchange={(e) => { ukuran = Number(e.currentTarget.value); halaman = 1; }} aria-label="Jumlah baris per halaman">
						{#each pilihanUkuran as u}
							<option value={u}>{u}</option>
						{/each}
					</select>
				</label>
			{/if}
		</div>
	{/if}
	<div class="dt-grid">
		<table class="dt-table">
			<thead>
				<tr>
					{#each columns as c}
						<th class={c.align === 'right' ? 'num' : ''} style={c.width ? `min-width:${c.width}` : ''}>
							<button type="button" class="dt-urut" onclick={() => urut(c.key)} title="Klik untuk mengurutkan">
								<span>{c.label}</span>
								<span class="dt-panah">{sortKey === c.key ? (sortDir === 1 ? '▲' : '▼') : ''}</span>
							</button>
						</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#if !potongan.length}
					<tr><td colspan={columns.length} class="kosong-sel">{emptyText}</td></tr>
				{:else}
					{#each potongan as r}
						<tr class={rowClass ? rowClass(r) : ''}>
							{#each columns as c}
								<td class="{c.align === 'right' ? 'num' : ''} {cellClass ? cellClass(r, c) : ''}">{tampil(r, c)}</td>
							{/each}
						</tr>
					{/each}
				{/if}
			</tbody>
			{#if totalRow}
				<tfoot>
					<tr class="baris-total">
						{#each columns as c}
							<td class={c.align === 'right' ? 'num' : ''}>{tampil(totalRow, c)}</td>
						{/each}
					</tr>
				</tfoot>
			{/if}
		</table>
	</div>
	<div class="cetak-saja">
		<table class="gt_table">
			<thead>
				<tr>
					{#each columns as c}
						<th class={c.align === 'right' ? 'num' : ''}>{c.label}</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#if !tersaring.length}
					<tr><td colspan={columns.length} class="kosong-sel">{emptyText}</td></tr>
				{:else}
					{#each tersaring as r}
						<tr class={rowClass ? rowClass(r) : ''}>
							{#each columns as c}
								<td class="{c.align === 'right' ? 'num' : ''} {cellClass ? cellClass(r, c) : ''}">{tampil(r, c)}</td>
							{/each}
						</tr>
					{/each}
				{/if}
			</tbody>
			{#if totalRow}
				<tfoot>
					<tr class="baris-total">
						{#each columns as c}
							<td class={c.align === 'right' ? 'num' : ''}>{tampil(totalRow, c)}</td>
						{/each}
					</tr>
				</tfoot>
			{/if}
		</table>
	</div>
	<div class="dt-bawah">
		<span>{total} baris</span>
		<div class="dt-nav">
			<button type="button" class="btn-ikon" disabled={hal <= 1} onclick={() => (halaman = hal - 1)} aria-label="Sebelumnya">
				<i class="bi bi-chevron-left"></i>
			</button>
			<span>{hal} / {maksHal}</span>
			<button type="button" class="btn-ikon" disabled={hal >= maksHal} onclick={() => (halaman = hal + 1)} aria-label="Berikutnya">
				<i class="bi bi-chevron-right"></i>
			</button>
		</div>
	</div>
</div>
