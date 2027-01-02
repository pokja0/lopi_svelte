<script>
	import { onMount } from 'svelte';
	import * as echarts from 'echarts/core';
	import { BarChart, LineChart, SankeyChart } from 'echarts/charts';
	import { GridComponent, TooltipComponent, LegendComponent, TitleComponent, AriaComponent } from 'echarts/components';
	import { SVGRenderer } from 'echarts/renderers';

	echarts.use([BarChart, LineChart, SankeyChart, GridComponent, TooltipComponent, LegendComponent, TitleComponent, AriaComponent, SVGRenderer]);

	let { option, height = 245, cls = '', onclick = null, onZrClick = null, ariaLabel = '' } = $props();
	let el;
	let chart;
	let kurangiGerak = $state(false);

	function opsiAman(o) {
		if (!o || !kurangiGerak) return o;
		return { ...o, animation: false, animationDuration: 0, animationDurationUpdate: 0, stateAnimation: { duration: 0 } };
	}

	onMount(() => {
		const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
		const terapkanPreferensi = () => {
			kurangiGerak = Boolean(mq?.matches);
		};
		terapkanPreferensi();
		mq?.addEventListener?.('change', terapkanPreferensi);
		chart = echarts.init(el, null, { renderer: 'svg', useViewBox: true });
		chart.setOption(opsiAman(option));
		if (onclick) chart.on('click', (p) => onclick(p));
		if (onZrClick) {
			chart.getZr().on('click', (ev) => onZrClick(ev, chart));
		}
		const ro = new ResizeObserver(() => {
			if (el && el.clientWidth > 0 && el.clientHeight > 0) chart?.resize();
		});
		ro.observe(el);
		if (document.fonts?.ready) document.fonts.ready.then(() => chart?.resize());
		return () => {
			mq?.removeEventListener?.('change', terapkanPreferensi);
			ro.disconnect();
			chart?.dispose();
			chart = null;
		};
	});

	$effect(() => {
		if (chart && option) chart.setOption(opsiAman(option), { notMerge: true });
	});

	export function instance() {
		return chart;
	}
</script>

<div class="echart {cls}" bind:this={el} style="height:{typeof height === 'number' ? height + 'px' : height}" role="img" aria-label={ariaLabel}></div>
