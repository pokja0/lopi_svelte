<script>
	let { label, value, sub = '', icon = 'bi-people', tone = 'netral', hint = '' } = $props();
</script>

<div class="indikator tone-{tone}">
	<div class="k-label">
		<span>{label}</span>
		{#if hint}
			<button type="button" class="info" title={hint} aria-label="Dasar pertimbangan">
				<i class="bi bi-info-circle"></i>
			</button>
		{/if}
		<span class="k-ico"><i class="bi {icon}"></i></span>
	</div>
	<div class="k-nilai">{value}</div>
	<div class="k-sub">{sub}</div>
</div>
