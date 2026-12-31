<script>
	import { fade } from 'svelte/transition';
	let { judul = '', onclose, children } = $props();

	function onKey(e) {
		if (e.key === 'Escape') onclose?.();
	}

	$effect(() => {
		document.body.classList.add('modal-open');
		window.addEventListener('keydown', onKey);
		return () => {
			document.body.classList.remove('modal-open');
			window.removeEventListener('keydown', onKey);
		};
	});
</script>

<div class="modal-latar" role="presentation" transition:fade={{ duration: 180 }} onclick={(e) => e.target === e.currentTarget && onclose?.()}>
	<div class="modal-kotak" role="dialog" aria-modal="true" aria-label={judul}>
		<header class="modal-header">
			<h2>{judul}</h2>
			<button type="button" class="btn-ikon" onclick={() => onclose?.()} aria-label="Tutup">
				<i class="bi bi-x-lg"></i>
			</button>
		</header>
		<div class="modal-body bacaan">{@render children?.()}</div>
		<footer class="modal-footer">
			<button type="button" class="btn-atur" onclick={() => onclose?.()}>Tutup</button>
		</footer>
	</div>
</div>
