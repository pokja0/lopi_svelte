<script>
	import { angka } from '../engine';
	let { columns, rows, totalRows = [], cls = '' } = $props();

	function tampil(v, c, r) {
		if (c.format) return c.format(v, r);
		if (typeof v === 'number') return angka(v);
		return v === null || v === undefined || v === '' ? '—' : v;
	}
</script>

{#snippet isiSel(r, c)}
	{tampil(c.get ? c.get(r) : r[c.key], c, r)}
{/snippet}

<div class="tabel-geser {cls}">
	<table class="gt_table">
		<thead>
			<tr>
				{#each columns as c}
					<th class={c.align === 'right' ? 'num' : ''} style={c.width ? `width:${c.width}` : ''}>{c.label}</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#if !rows.length}
				<tr><td colspan={columns.length} class="kosong-sel">Tidak tersedia data untuk pilihan ini.</td></tr>
			{:else}
				{#each rows as r, i}
					<tr class={totalRows.includes(i) ? 'baris-total' : ''}>
						{#each columns as c}
							<td class={c.align === 'right' ? 'num' : ''}>{@render isiSel(r, c)}</td>
						{/each}
					</tr>
				{/each}
			{/if}
		</tbody>
	</table>
</div>
