/**
 * Predicts a missing figure from income and region: a least-squares line on
 * log(GDP per capita) over every country with data, plus the average gap of the
 * same region, shrunk when few of its countries have data. No random variation
 * is added, because that would only fake precision.
 */
import { clamp, mean, sum } from '../lib/math.ts';
import type { MacroRegion } from '../types/govAnalytics.ts';

export interface Reference {
  macroRegion: MacroRegion;
  gdpPerCapitaUsd: number;
  value: number;
}

/** How many countries a region needs before half of its own gap counts. */
const SHRINKAGE = 2;

export interface Estimator {
  (region: MacroRegion, gdpPerCapitaUsd: number): number;
  /** Change in the figure per unit of log(GDP per capita). */
  slope: number;
}

export function fitEstimator(references: Reference[]): Estimator {
  const incomes = references.map(({ gdpPerCapitaUsd }) => gdpPerCapitaUsd);
  const [poorest, richest] = [Math.min(...incomes), Math.max(...incomes)];
  // Outside the observed range the line is held at its edge.
  const level = (gdp: number) => Math.log(clamp(gdp, poorest, richest));

  const points = references.map(({ macroRegion, gdpPerCapitaUsd, value }) => ({ macroRegion, x: level(gdpPerCapitaUsd), y: value }));
  const meanX = mean(points.map(({ x }) => x));
  const meanY = mean(points.map(({ y }) => y));
  const slope = sum(points.map(({ x, y }) => (x - meanX) * (y - meanY))) / sum(points.map(({ x }) => (x - meanX) ** 2));
  const line = (x: number) => meanY + slope * (x - meanX);

  const estimate = (region: MacroRegion, gdp: number) => {
    const gaps = points.filter((point) => point.macroRegion === region).map(({ x, y }) => y - line(x));
    return line(level(gdp)) + sum(gaps) / (gaps.length + SHRINKAGE);
  };
  return Object.assign(estimate, { slope });
}
