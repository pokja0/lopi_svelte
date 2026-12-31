<script>
	import { fade } from 'svelte/transition';
	let { judul = '', onclose, children } = $props();
	let kotakEl = $state(null);
	let sebelumnya = null;

	function fokusable() {
		if (!kotakEl) return [];
		return [...kotakEl.querySelectorAll(
			'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
		)].filter((el) => el.offsetParent !== null);
	}

	function onKey(e) {
		if (e.key === 'Escape') {
			e.preventDefault();
			onclose?.();
			return;
		}
		if (e.key !== 'Tab' || !kotakEl) return;
		const items = fokusable();
		if (!items.length) {
			e.preventDefault();
			kotakEl.focus();
			return;
		}
		const pertama = items[0];
		const terakhir = items[items.length - 1];
		const aktif = document.activeElement;
		if (e.shiftKey) {
			if (aktif === pertama || !kotakEl.contains(aktif)) {
				e.preventDefault();
				terakhir.focus();
			}
		} else if (aktif === terakhir || !kotakEl.contains(aktif)) {
			e.preventDefault();
			pertama.focus();
		}
	}

	$effect(() => {
		sebelumnya = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		document.body.classList.add('modal-open');
		window.addEventListener('keydown', onKey);
		const items = fokusable();
		(items[0] ?? kotakEl)?.focus();
		return () => {
			document.body.classList.remove('modal-open');
			window.removeEventListener('keydown', onKey);
			if (sebelumnya?.isConnected) sebelumnya.focus();
		};
	});
</script>

<div class="modal-latar" role="presentation" transition:fade={{ duration: 180 }} onclick={(e) => e.target === e.currentTarget && onclose?.()}>
	<div class="modal-kotak" bind:this={kotakEl} tabindex="-1" role="dialog" aria-modal="true" aria-label={judul}>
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
