<script>
	let { teks = '' } = $props();

	function esc(s) {
		return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
	}

	function inline(s) {
		// s sudah di-escape; hanya menghasilkan tag aman buatan sendiri.
		return s
			.replace(/`([^`]+)`/g, '<code>$1</code>')
			.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
			.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
	}

	function render(teks) {
		const baris = esc(String(teks ?? '')).split('\n');
		const out = [];
		let paragraf = [];
		let daftar = null;
		let kode = null;
		const tutupParagraf = () => {
			if (paragraf.length) {
				out.push(`<p>${inline(paragraf.join('<br>'))}</p>`);
				paragraf = [];
			}
		};
		const tutupDaftar = () => {
			if (daftar) {
				out.push(`<${daftar.tag}>${daftar.items.map((x) => `<li>${inline(x)}</li>`).join('')}</${daftar.tag}>`);
				daftar = null;
			}
		};
		for (const b of baris) {
			if (b.trim().startsWith('```')) {
				if (kode !== null) {
					out.push(`<pre><code>${kode.join('\n')}</code></pre>`);
					kode = null;
				} else {
					tutupParagraf(); tutupDaftar();
					kode = [];
				}
				continue;
			}
			if (kode !== null) { kode.push(b); continue; }
			const t = b.trim();
			if (!t) { tutupParagraf(); tutupDaftar(); continue; }
			const h = t.match(/^(#{1,4})\s+(.*)$/);
			if (h) {
				tutupParagraf(); tutupDaftar();
				out.push(`<h4>${inline(h[2])}</h4>`);
				continue;
			}
			const ul = b.match(/^\s*[-•*]\s+(.*)$/);
			const ol = b.match(/^\s*\d+[.)]\s+(.*)$/);
			if (ul || ol) {
				tutupParagraf();
				const tag = ul ? 'ul' : 'ol';
				if (!daftar || daftar.tag !== tag) { tutupDaftar(); daftar = { tag, items: [] }; }
				daftar.items.push((ul ? ul[1] : ol[1]));
				continue;
			}
			tutupDaftar();
			paragraf.push(b);
		}
		if (kode !== null) out.push(`<pre><code>${kode.join('\n')}</code></pre>`);
		tutupParagraf(); tutupDaftar();
		return out.join('');
	}

	const html = $derived(render(teks));
</script>

<div class="chat-md">{@html html}</div>
