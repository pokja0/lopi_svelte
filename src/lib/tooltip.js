// Tooltip kustom untuk tombol info (.info) — bekerja di hover, fokus, dan sentuhan.
export function pasangTooltipGlobal() {
	if (typeof document === 'undefined') return () => {};
	const tip = document.createElement('div');
	tip.className = 'info-tip';
	tip.setAttribute('role', 'tooltip');
	tip.hidden = true;
	document.body.appendChild(tip);

	let aktif = null;
	let dipaku = false;
	let timerSembunyi = null;

	function siapkan(root = document) {
		root.querySelectorAll?.('.info[title]').forEach((el) => {
			const isi = el.getAttribute('title');
			if (!isi) return;
			el.setAttribute('data-tip', isi);
			el.removeAttribute('title');
			el.setAttribute('aria-label', `Dasar pertimbangan: ${isi}`);
		});
	}

	function posisi(el) {
		const r = el.getBoundingClientRect();
		const pad = 10;
		const lebar = Math.min(300, window.innerWidth - pad * 2);
		tip.style.maxWidth = `${lebar}px`;
		tip.style.left = '0px';
		tip.style.top = '0px';
		tip.hidden = false;
		const ukuran = tip.getBoundingClientRect();
		let kiri = r.left + r.width / 2 - ukuran.width / 2;
		kiri = Math.max(pad, Math.min(kiri, window.innerWidth - ukuran.width - pad));
		let atas = r.bottom + 9;
		if (atas + ukuran.height > window.innerHeight - pad) {
			atas = Math.max(pad, r.top - ukuran.height - 9);
		}
		tip.style.left = `${Math.round(kiri)}px`;
		tip.style.top = `${Math.round(atas)}px`;
	}

	function tampil(el) {
		const isi = el.getAttribute('data-tip');
		if (!isi) return;
		clearTimeout(timerSembunyi);
		aktif = el;
		tip.textContent = isi;
		posisi(el);
		requestAnimationFrame(() => tip.classList.add('tampil'));
	}

	function sembunyi() {
		clearTimeout(timerSembunyi);
		dipaku = false;
		aktif = null;
		tip.classList.remove('tampil');
		timerSembunyi = setTimeout(() => {
			if (!aktif) tip.hidden = true;
		}, 140);
	}

	function dariTarget(e) {
		const target = e.target instanceof Element ? e.target.closest?.('.info[data-tip]') : null;
		return target;
	}

	function onEnter(e) {
		const el = dariTarget(e);
		if (el && !dipaku) tampil(el);
	}
	function onLeave(e) {
		const el = dariTarget(e);
		if (!el || dipaku) return;
		if (el === aktif) sembunyi();
	}
	function onFocus(e) {
		const el = dariTarget(e);
		if (el) tampil(el);
	}
	function onBlur(e) {
		const el = dariTarget(e);
		if (el && !dipaku) sembunyi();
	}
	function onClick(e) {
		const el = dariTarget(e);
		if (el) {
			e.preventDefault();
			if (dipaku && aktif === el) {
				sembunyi();
			} else {
				dipaku = true;
				tampil(el);
			}
		} else if (dipaku) {
			sembunyi();
		}
	}
	function onKey(e) {
		if (e.key === 'Escape' && aktif) {
			sembunyi();
			aktif?.focus?.();
		}
	}
	function onScroll() {
		if (aktif) posisi(aktif);
	}
	function onResize() {
		if (aktif) posisi(aktif);
	}

	document.addEventListener('pointerover', onEnter);
	document.addEventListener('pointerout', onLeave);
	document.addEventListener('focusin', onFocus);
	document.addEventListener('focusout', onBlur);
	document.addEventListener('click', onClick);
	document.addEventListener('keydown', onKey);
	window.addEventListener('scroll', onScroll, true);
	window.addEventListener('resize', onResize);

	siapkan();
	const observer = new MutationObserver((mut) => {
		for (const m of mut) {
			if (m.type === 'attributes') siapkan(m.target.parentElement ?? document);
			for (const n of m.addedNodes) if (n.nodeType === 1) siapkan(n);
		}
	});
	observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['title'] });

	return () => {
		observer.disconnect();
		document.removeEventListener('pointerover', onEnter);
		document.removeEventListener('pointerout', onLeave);
		document.removeEventListener('focusin', onFocus);
		document.removeEventListener('focusout', onBlur);
		document.removeEventListener('click', onClick);
		document.removeEventListener('keydown', onKey);
		window.removeEventListener('scroll', onScroll, true);
		window.removeEventListener('resize', onResize);
		tip.remove();
	};
}
