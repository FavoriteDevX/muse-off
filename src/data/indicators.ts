import type { BaseIndicators, Sourced } from '../types/govAnalytics.ts';

type NumericIndicator = {
  [K in keyof BaseIndicators]: NonNullable<BaseIndicators[K]> extends Sourced<number> ? K : never;
}[keyof BaseIndicators];

export interface IndicatorInfo {
  id: NumericIndicator;
  dimension: 'Economic' | 'Socioeconomic' | 'Political and sociopolitical' | 'Digital and energy infrastructure';
  label: string;
  unit: string;
  format: (value: number) => string;
}

const score = (value: number) => `${value.toFixed(0)} / 100`;
const share = (value: number) => `${value.toFixed(1)}%`;

/** Everything shown as context, by dimension. */
export const INDICATORS: IndicatorInfo[] = [
  { id: 'gdpPerCapitaUsd', dimension: 'Economic', label: 'GDP per capita', unit: 'US$', format: (value) => `$${Math.round(value).toLocaleString('en-US')}` },
  { id: 'gdpGrowth', dimension: 'Economic', label: 'GDP growth', unit: '% per year', format: share },
  { id: 'employmentThousands', dimension: 'Economic', label: 'Employed people', unit: 'thousands', format: (value) => (value >= 1000 ? `${(value / 1000).toFixed(1)}M` : `${value.toFixed(0)}K`) },
  { id: 'unemployment', dimension: 'Economic', label: 'Unemployment', unit: '%', format: share },
  { id: 'giniIndex', dimension: 'Socioeconomic', label: 'Inequality (Gini)', unit: 'index, 0-100', format: (value) => value.toFixed(1) },
  { id: 'meanYearsOfSchooling', dimension: 'Socioeconomic', label: 'Years of schooling', unit: 'years', format: (value) => value.toFixed(1) },
  { id: 'governmentEffectiveness', dimension: 'Political and sociopolitical', label: 'Government effectiveness', unit: 'index, 0-100', format: score },
  { id: 'regulatoryQuality', dimension: 'Political and sociopolitical', label: 'Regulatory quality', unit: 'index, 0-100', format: score },
  { id: 'politicalStability', dimension: 'Political and sociopolitical', label: 'Political stability', unit: 'index, 0-100', format: score },
  { id: 'aiReadiness', dimension: 'Digital and energy infrastructure', label: 'AI preparedness', unit: 'index, 0-100', format: score },
  { id: 'internetUse', dimension: 'Digital and energy infrastructure', label: 'Internet use', unit: '%', format: share },
  { id: 'electricityAccess', dimension: 'Digital and energy infrastructure', label: 'Access to electricity', unit: '%', format: share },
];
