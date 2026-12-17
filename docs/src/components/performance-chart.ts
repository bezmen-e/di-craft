export interface Row {
	subject: string;
	medianNs: number;
	madNs: number;
	medianText: string;
	madText: string;
	relativeText: string;
	craft: boolean;
}

export interface Scenario {
	id: string;
	name: string;
	rows: Row[];
	maxY: number;
	ticks: number[];
}

export const chart = {
	width: 760,
	height: 300,
	left: 56,
	right: 18,
	top: 22,
	bottom: 48,
};

export const plotW = chart.width - chart.left - chart.right;
export const plotH = chart.height - chart.top - chart.bottom;

export const formatTick = (value: number) =>
	value >= 1000
		? `${Number((value / 1000).toFixed(1))}k`
		: Number.isInteger(value)
			? String(value)
			: value.toFixed(1);

export const format = (value: number) =>
	value >= 1000
		? value.toFixed(1)
		: value >= 100
			? value.toFixed(2)
			: value.toFixed(3);

export const scenarioSlug = (index: number, id: string) =>
	`perf-scenario-${index + 1}-${id}`;
