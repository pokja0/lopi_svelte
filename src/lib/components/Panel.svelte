<script>
	let { title, hint = '', action = null, cls = '', children } = $props();
</script>

<section class="blok card {cls}">
	<header class="card-header">
		<div class="judul-blok">
			<h2>{title}</h2>
			{#if hint}
				<button type="button" class="info" title={hint} aria-label="Dasar pertimbangan">
					<i class="bi bi-info-circle"></i>
				</button>
			{/if}
		</div>
		{#if action}
			<div class="panel-aksi">{@render action()}</div>
		{/if}
	</header>
	<div class="card-body">
		{@render children?.()}
	</div>
</section>
