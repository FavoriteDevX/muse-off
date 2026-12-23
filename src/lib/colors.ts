import { scaleLinear } from 'd3-scale';

/** Dark cyan (low) -> amber -> neon red (high). Used by the map, legend and swatches. */
export const riskColor = scaleLinear<string>()
  .domain([0, 25, 50, 80])
  .range(['#0b3b47', '#0e8aa5', '#f5a30b', '#ff2d55'])
  .clamp(true);

export const RISK_BANDS = [
  { from: 0, to: 20, label: 'Low Risk' },
  { from: 20, to: 40, label: 'Moderate Risk' },
  { from: 40, to: 60, label: 'Elevated Risk' },
  { from: 60, to: 80, label: 'High Risk' },
  { from: 80, to: 100, label: 'Critical Dominance' },
];

/** Rounds first, so the label always agrees with the whole percentage shown next to it. */
export const riskBand = (risk: number) => RISK_BANDS.findLast(({ from }) => Math.round(risk) >= from)!.label;

export const NO_DATA_COLOR = '#1f1f23';

/** Chart series colors; checked for color-vision deficiency on #121215. */
export const SERIES = { current: '#0891b2', horizon: '#d97706', reference: '#8b8b94' };
