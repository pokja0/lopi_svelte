<script>
	import { app } from '../state.svelte';
	import { angka, persen, judul, saring } from '../engine';
	import { WARNA, LABEL_DESA_NON, LABEL_TANPA_CATATAN, formatId } from '../ui';
	import Panel from '../components/Panel.svelte';
	import Kpi from '../components/Kpi.svelte';
	import EChart from '../components/EChart.svelte';
	import PlainTable from '../components/PlainTable.svelte';

	const teksChart = { fontFamily: 'Rubik, Arial', color: WARNA.redup, fontSize: 13 };
	const tooltipDasar = {
		trigger: 'axis', confine: true, backgroundColor: WARNA.tinta, borderWidth: 0,
		textStyle: { color: '#fff', fontSize: 13.5, fontFamily: 'Rubik, sans-serif' },
		valueFormatter: (v) => formatId(Number(v)),
		axisPointer: { type: 'line', lineStyle: { color: WARNA.abu, type: 'dashed' } }
	};
	const sumbu = {
		type: 'value', min: 0, minInterval: 1, splitNumber: 4,
		axisLabel: { color: WARNA.redup, margin: 12, formatter: (v) => formatId(v) },
		splitLine: { lineStyle: { color: WARNA.garis, type: 'dashed' } }
	};
	function kategori(nama) {
		return {
			type: 'category', data: nama, axisLabel: { color: WARNA.tinta, interval: 0, margin: 12 },
			axisTick: { show: false }, axisLine: { show: false }
		};
	}
	const jumlah = (rows, key) => rows.reduce((s, r) => s + (Number(r[key]) || 0), 0);

	function area() {
		const w = app.w;
		if (w.kode !== '*') return `Kecamatan ${judul(app.lok[0]?.kec ?? '')}`;
		if (w.kab !== '*') return w.kab.startsWith('KOTA ') ? judul(w.kab) : `Kabupaten ${judul(w.kab)}`;
		if (w.prov !== '*') return `Provinsi ${judul(w.prov)}`;
		return 'Sulawesi';
	}

	function bagian(x) {
		let z = x;
		if (app.w.kode === '*') z = z.filter((r) => r.kode === '*');
		return saring(z, app.w);
	}

	const profil = $derived.by(() => {
		const x = bagian(app.data?.profil ?? []);
		const kol = ['total', 'non', 'tanpa_kip', 'kosong', 'motor_non', 'android_non', 'motor', 'android', 'lintas', 'periksa'];
		const o = {};
		for (const k of kol) o[k] = jumlah(x, k);
		return o;
	});
	const mutu = $derived.by(() => {
		const set = new Set(app.lok.map((r) => r.kode));
		return (app.data?.mutu ?? []).filter((r) => set.has(r.kode));
	});
	const pensiun = $derived.by(() => {
		const x = bagian(app.data?.pensiun ?? []);
		const map = new Map();
		for (const r of x) {
			const o = map.get(r.jabatan) ?? { awal: 0, lanjut: 0 };
			o.awal += r.awal;
			o.lanjut += r.lanjut;
			map.set(r.jabatan, o);
		}
		return (app.data?.jenjang ?? []).map((jabatan) => ({
			jabatan, awal: map.get(jabatan)?.awal ?? 0, lanjut: map.get(jabatan)?.lanjut ?? 0
		}));
	});
	const risiko = $derived.by(() => {
		const x = saring(app.data?.rawan ?? [], app.w);
		const map = new Map();
		for (const r of x) {
			const o = map.get(r.tahun) ?? { tahun: r.tahun, rawan: 0, pus: 0 };
			o.rawan += r.rawan;
			o.pus += r.pus;
			map.set(r.tahun, o);
		}
		return [...map.values()].sort((a, b) => a.tahun - b.tahun);
	});
	const xNon = $derived(saring(app.data?.non ?? [], app.w));
	const lok = $derived(app.lok);
	const totalPensiun = $derived(pensiun.reduce((s, r) => s + r.awal + r.lanjut, 0));

	const labelRawan = (tahun) => (tahun === 2027 ? '2027' : tahun === 2029 ? '2027–2029' : tahun === 2031 ? '2027–2031' : String(tahun));
	const opsiRawan = $derived({
		animation: true, animationDuration: 520, animationDurationUpdate: 360, animationEasing: 'cubicOut', animationEasingUpdate: 'cubicOut',
		textStyle: teksChart,
		aria: { enabled: true },
		tooltip: tooltipDasar,
		grid: { left: 108, right: 55, top: 6, bottom: 12 },
		yAxis: { ...kategori(risiko.map((r) => labelRawan(r.tahun))), inverse: true },
		xAxis: { type: 'value', show: false, min: 0 },
		series: [
			{
				name: 'Desa yang memerlukan petugas pengganti',
				type: 'bar',
				barMaxWidth: 22,
				data: risiko.map((r) => ({ value: r.rawan, itemStyle: { color: WARNA.biru, borderRadius: [0, 5, 5, 0] } })),
				label: { show: true, position: 'right', distance: 8, color: WARNA.tinta, fontWeight: 500, formatter: (p) => formatId(p.value) }
			}
		]
	});

	const opsiJenjang = $derived({
		animation: true, animationDuration: 520, animationDurationUpdate: 360, animationEasing: 'cubicOut', animationEasingUpdate: 'cubicOut',
		textStyle: teksChart,
		aria: { enabled: true },
		tooltip: tooltipDasar,
		legend: { show: false },
		grid: { left: 132, right: 14, top: 3, bottom: 27 },
		yAxis: { ...kategori(pensiun.map((r) => r.jabatan)), inverse: true },
		xAxis: sumbu,
		series: [
			{ name: 'Hingga 2026', type: 'bar', stack: 'jumlah', barMaxWidth: 24, data: pensiun.map((r) => r.awal), itemStyle: { color: WARNA.abu } },
			{ name: '2027–2031', type: 'bar', stack: 'jumlah', barMaxWidth: 24, data: pensiun.map((r) => r.lanjut), itemStyle: { color: WARNA.biru } }
		]
	});

	const kolomRisiko = [
		{ key: 'tahun', label: 'Hingga', format: (v) => labelRawan(v) },
		{ key: 'rawan', label: 'Desa', align: 'right' },
		{ key: 'pus', label: 'PUS', align: 'right' }
	];
	const kolomJenjang = [
		{ key: 'jabatan', label: 'Jenjang jabatan' },
		{ key: 'awal', label: 'Hingga 2026', align: 'right' },
		{ key: 'lanjut', label: '2027–2031', align: 'right' },
		{ key: 'total', label: 'Total', align: 'right' }
	];
	const barisJenjang = $derived(pensiun.map((r) => ({ ...r, total: r.awal + r.lanjut })));

	const alatRows = $derived.by(() => {
		const p = profil;
		const items = [
			['KIP/Konseling belum tercatat', p.tanpa_kip, p.total],
			['Kolom pelatihan kosong', p.kosong, p.total],
			['Sepeda motor · Non-ASN', p.motor_non, p.non],
			['Android · Non-ASN', p.android_non, p.non],
			['Sepeda motor · seluruh petugas', p.motor, p.total],
			['Android · seluruh petugas', p.android, p.total]
		];
		return items.map(([indikator, jumlahN, total]) => ({
			indikator, jumlah: jumlahN, total, persentase: persen(jumlahN, total)
		}));
	});
	const kolomAlat = [
		{ key: 'indikator', label: 'Indikator' },
		{ key: 'jumlah', label: 'Jumlah', align: 'right' },
		{ key: 'total', label: 'Total petugas', align: 'right' },
		{ key: 'persentase', label: 'Persentase', align: 'right' }
	];

	const cekRows = $derived([
		{ temuan: 'BUP hingga 2026', jumlah: profil.total ? pensiun.reduce((s, r) => s + r.awal, 0) : null, satuan: 'ASN' },
		{ temuan: 'Penugasan lintas kecamatan', jumlah: profil.lintas, satuan: 'petugas' },
		{ temuan: LABEL_TANPA_CATATAN, jumlah: lok.filter((r) => r.verifikasi === 'Belum ada catatan petugas di K/0').length, satuan: 'kecamatan' },
		{ temuan: 'Desa yang belum terhubung ke catatan pembinaan', jumlah: jumlah(mutu, 'belum'), satuan: 'desa' },
		{ temuan: 'Data penugasan desa belum lengkap', jumlah: jumlah(mutu, 'parsial'), satuan: 'kecamatan' }
	]);
	const kolomCek = [
		{ key: 'temuan', label: 'Temuan' },
		{ key: 'jumlah', label: 'Jumlah', align: 'right' },
		{ key: 'satuan', label: 'Satuan' }
	];
</script>

<div class="menu-pane">
	<div class="kumpulan">
		<Kpi
			label={LABEL_DESA_NON}
			value={xNon.length ? angka(jumlah(xNon, 'desa_non')) : '—'}
			sub={xNon.length ? `${angka(jumlah(xNon, 'mandiri'))} PUS · Juni 2026 · ${xNon.length} kecamatan` : 'Di luar cakupan 821 kecamatan'}
			icon="bi-houses"
			tone="emas"
			hint="Desa dengan seluruh petugas tercatat berstatus Non-ASN; menjadi dasar prioritas pembinaan dan usulan PPPK. Cakupan data penugasan desa 821 kecamatan per Juni 2026."
		/>
		<Kpi
			label="Kecamatan dengan data penugasan desa"
			value={angka(xNon.length)}
			sub="dari {angka(app.lok.length)} kecamatan terpilih"
			icon="bi-bounding-box"
			tone="biru"
		/>
		<Kpi
			label="Kecamatan yang perlu verifikasi"
			value={angka(lok.filter((r) => r.verifikasi !== '').length)}
			sub="Dikecualikan dari simulasi · K/0"
			icon="bi-clipboard-check"
			tone={lok.some((r) => r.verifikasi !== '') ? 'jingga' : 'hijau'}
		/>
		<Kpi
			label="Pensiun yang perlu verifikasi"
			value={profil.total ? angka(profil.periksa) : '—'}
			sub={!profil.total ? LABEL_TANPA_CATATAN : totalPensiun === 0 ? 'Tidak ada pensiun tercatat hingga 2031' : `dari ${angka(totalPensiun)} pensiun hingga 2031`}
			icon="bi-file-earmark-check"
			hint="Catatan pensiun pada kecamatan yang memerlukan verifikasi; dikecualikan dari simulasi sampai data SIASN terkonfirmasi."
			tone={profil.total && profil.periksa > 0 ? 'jingga' : 'netral'}
		/>
	</div>

	<div class="pasang setara">
		<Panel
			title="Desa yang memerlukan petugas pengganti"
			hint="Desa dengan seluruh petugas tercatat mencapai BUP pada periode terpilih; menjadi dasar prioritas penempatan petugas pengganti. PUS November 2026 dihitung sekali per desa."
		>
			{#snippet action()}<span class="tanda">TAPIS</span>{/snippet}
			{#if !risiko.length}
				<div class="chart-kosong" style="height:215px">Data penugasan desa belum tersedia untuk cakupan ini</div>
			{:else}
				<EChart option={opsiRawan} height={215} ariaLabel="Desa yang memerlukan petugas pengganti" />
			{/if}
			{#if risiko.length}
				<PlainTable columns={kolomRisiko} rows={risiko} />
			{/if}
		</Panel>

		<Panel title="Pensiun menurut jenjang jabatan" hint="Proyeksi pensiun hingga 2031 termasuk catatan yang memerlukan verifikasi. Kesesuaian jenjang jabatan perlu dipastikan dengan formasi yang tersedia.">
			{#if !profil.total}
				<div class="kosong"><i class="bi bi-info-circle"></i><span>{LABEL_TANPA_CATATAN}</span></div>
			{:else}
				<EChart option={opsiJenjang} height={345} ariaLabel="Pensiun menurut jenjang jabatan" />
				<div class="legenda">
					<span><i style="background:{WARNA.abu}"></i>Hingga 2026 · {angka(pensiun.reduce((s, r) => s + r.awal, 0))}</span>
					<span><i style="background:{WARNA.biru}"></i>2027–2031 · {angka(pensiun.reduce((s, r) => s + r.lanjut, 0))}</span>
				</div>
				<details class="rincian-lipat">
					<summary>Lihat tabel pensiun menurut jenjang</summary>
					<PlainTable columns={kolomJenjang} rows={barisJenjang} />
				</details>
			{/if}
		</Panel>
	</div>

	<div class="pasang setara">
		<Panel title="Pelatihan dan perlengkapan petugas" hint="KIP/Konseling yang tidak tercantum pada kolom Pelatihan Teknis belum dapat dipastikan; gunakan sebagai dasar pemetaan kebutuhan pengembangan kapasitas.">
			{#if !profil.total}
				<div class="kosong"><i class="bi bi-info-circle"></i><span>{LABEL_TANPA_CATATAN}</span></div>
			{:else}
				<PlainTable columns={kolomAlat} rows={alatRows} />
				{#if !profil.non}
					<div class="keterangan">Belum tersedia catatan petugas Non-ASN pada K/0.</div>
				{/if}
			{/if}
		</Panel>

		<Panel title="Data yang perlu verifikasi" hint="Satu catatan dapat masuk ke beberapa kategori dan tidak dijumlahkan antarbaris; selesaikan verifikasi sebelum menetapkan rekomendasi.">
			<PlainTable columns={kolomCek} rows={cekRows} />
		</Panel>
	</div>
</div>
