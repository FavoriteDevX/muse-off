/**
 * What-if scenarios by dimension. The parameter values are ASSUMPTIONS chosen to
 * explore a direction, not estimates of how likely or strong each case is.
 */
import type { SimulationScenario } from '../types/govAnalytics.ts';

export interface ScenarioPreset extends SimulationScenario {
  id: string;
  dimension: string;
  label: string;
  description: string;
}

const preset = (
  id: string, dimension: string, label: string, description: string,
  [aiVelocity, computeCost]: [number, number],
  [reskilling, infrastructureIncentives, laborRegulation]: [number, number, number],
): ScenarioPreset => ({
  id, dimension, label, description,
  macro: { aiVelocity, computeCost },
  policies: { reskilling, infrastructureIncentives, laborRegulation },
});

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  preset('trend', 'Reference', 'Observed trend', 'Adoption keeps the pace measured in 2025-2026, with no new policy.', [1, 100], [0, 0, 0]),
  preset('regulation', 'Political', 'Strict AI regulation', 'Governments tighten labor and AI rules.', [0.9, 100], [20, 0, 90]),
  preset('industrial', 'Political', 'State-led AI push', 'Governments race to build national AI capacity.', [1.2, 80], [20, 90, 0]),
  preset('downturn', 'Economic', 'Global downturn', 'Investment falls and compute gets more expensive.', [0.75, 140], [0, 0, 0]),
  preset('boom', 'Economic', 'Compute boom', 'Compute costs collapse and adoption accelerates.', [1.35, 40], [0, 30, 0]),
  preset('skills', 'Socioeconomic', 'Skills and inclusion pact', 'Large reskilling programs reach displaced workers.', [1, 100], [90, 40, 20]),
  preset('inequality', 'Socioeconomic', 'Widening inequality', 'AI spreads fast while workers get no support.', [1.3, 80], [0, 0, 0]),
  preset('fragmentation', 'Sociopolitical', 'Geopolitical fragmentation', 'Trade barriers split chip and model markets.', [0.8, 180], [10, 40, 30]),
  preset('backlash', 'Sociopolitical', 'Social backlash', 'Public opposition slows adoption at work.', [0.6, 100], [30, 0, 70]),
];
