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

	onMount(() => {
		chart = echarts.init(el, null, { renderer: 'svg' });
		chart.setOption(option);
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
			ro.disconnect();
			chart?.dispose();
			chart = null;
		};
	});

	$effect(() => {
		if (chart && option) chart.setOption(option, { notMerge: true });
	});

	export function instance() {
		return chart;
	}
</script>

<div class="echart {cls}" bind:this={el} style="height:{typeof height === 'number' ? height + 'px' : height}" role="img" aria-label={ariaLabel}></div>
