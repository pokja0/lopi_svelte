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

	function selTabel(baris) {
		let s = baris.trim();
		if (s.startsWith('|')) s = s.slice(1);
		if (s.endsWith('|')) s = s.slice(0, -1);
		return s.split('|').map((x) => x.trim());
	}

	function barisPemisah(baris) {
		if (!baris || !baris.includes('-')) return false;
		const sel = selTabel(baris);
		return sel.length > 0 && sel.every((c) => /^:?-{3,}:?$/.test(c));
	}

	function angkaSaja(sel) {
		return sel.length > 0 && sel.every((c) => c !== '' && /^[+\-–—]?[\d.,%]+$/.test(c.replace(/\*\*/g, '').trim()));
	}

	function render(teks) {
		const baris = esc(String(teks ?? '')).split('\n');
		const out = [];
		let paragraf = [];
		let daftar = null;
		let kutipan = [];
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
		const tutupKutipan = () => {
			if (kutipan.length) {
				out.push(`<blockquote>${inline(kutipan.join('<br>'))}</blockquote>`);
				kutipan = [];
			}
		};

		let i = 0;
		while (i < baris.length) {
			const b = baris[i];
			const t = b.trim();

			if (t.startsWith('```')) {
				tutupParagraf(); tutupDaftar(); tutupKutipan();
				if (kode !== null) {
					out.push(`<pre><code>${kode.join('\n')}</code></pre>`);
					kode = null;
				} else {
					kode = [];
				}
				i++;
				continue;
			}
			if (kode !== null) {
				kode.push(b);
				i++;
				continue;
			}

			// Tabel Markdown GFM
			if (t.includes('|') && i + 1 < baris.length && barisPemisah(baris[i + 1])) {
				tutupParagraf(); tutupDaftar(); tutupKutipan();
				const kepala = selTabel(b);
				const pemisah = selTabel(baris[i + 1]);
				const rata = kepala.map((_, j) => {
					const p = pemisah[j] ?? '';
					if (/^:\-+:$/.test(p)) return 'center';
					if (/^\-+:$/.test(p)) return 'right';
					return '';
				});
				const isi = [];
				let j = i + 2;
				while (j < baris.length) {
					const r = baris[j].trim();
					if (!r || !r.includes('|')) break;
					if (r.startsWith('```')) break;
					const sel = selTabel(baris[j]);
					while (sel.length < kepala.length) sel.push('');
					isi.push(sel.slice(0, kepala.length));
					j++;
				}
				const kelasKolom = kepala.map((_, c) => {
					const kolom = isi.map((r) => r[c]);
					if (rata[c] === 'right' || (rata[c] === '' && angkaSaja(kolom))) return 'num';
					if (rata[c] === 'center') return 'tengah';
					return '';
				});
				const htmlKepala = kepala.map((c, k) => `<th class="${kelasKolom[k]}">${inline(c)}</th>`).join('');
				const htmlIsi = isi
					.map((r) => `<tr>${r.map((c, k) => `<td class="${kelasKolom[k]}">${inline(c) || '—'}</td>`).join('')}</tr>`)
					.join('');
				out.push(`<div class="chat-tabel"><table><thead><tr>${htmlKepala}</tr></thead><tbody>${htmlIsi}</tbody></table></div>`);
				i = j;
				continue;
			}

			if (!t) {
				tutupParagraf(); tutupDaftar(); tutupKutipan();
				i++;
				continue;
			}
			if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) {
				tutupParagraf(); tutupDaftar(); tutupKutipan();
				out.push('<hr>');
				i++;
				continue;
			}
			if (/^>\s?/.test(t)) {
				tutupParagraf(); tutupDaftar();
				kutipan.push(t.replace(/^>\s?/, ''));
				i++;
				continue;
			}
			const h = t.match(/^(#{1,4})\s+(.*)$/);
			if (h) {
				tutupParagraf(); tutupDaftar(); tutupKutipan();
				out.push(`<h4>${inline(h[2])}</h4>`);
				i++;
				continue;
			}
			const ul = b.match(/^\s*[-•*]\s+(.*)$/);
			const ol = b.match(/^\s*\d+[.)]\s+(.*)$/);
			if (ul || ol) {
				tutupParagraf(); tutupKutipan();
				const tag = ul ? 'ul' : 'ol';
				if (!daftar || daftar.tag !== tag) {
					tutupDaftar();
					daftar = { tag, items: [] };
				}
				daftar.items.push(ul ? ul[1] : ol[1]);
				i++;
				continue;
			}
			tutupDaftar(); tutupKutipan();
			paragraf.push(b);
			i++;
		}
		if (kode !== null) out.push(`<pre><code>${kode.join('\n')}</code></pre>`);
		tutupParagraf(); tutupDaftar(); tutupKutipan();
		return out.join('');
	}

	const html = $derived(render(teks));
</script>

<div class="chat-md">{@html html}</div>
