/**
 * Projection engine: pure functions, no data loading, no UI.
 *
 *   territory + scenario -> simulate() -> readings for any year and sector
 *
 * Adoption follows an S-curve that starts at the observed level and keeps the
 * observed pace. Every reading takes a list of simulations, so the same code
 * serves a municipality, a country or the whole world, weighted by jobs.
 */
import { SECTORS, mapSectors } from '../data/sectors.ts';
import { clamp, fromLogOdds, logOdds, solveIncreasing, sum } from '../lib/math.ts';
import type {
  Provenance,
  SectorFilter,
  SectorId,
  SimulationScenario,
  TerritoryNode,
} from '../types/govAnalytics.ts';

export const START_YEAR = 2026;
export const END_YEAR = 2040;
export const YEARS = Array.from({ length: END_YEAR - START_YEAR + 1 }, (_, i) => START_YEAR + i);
/** Adoption data is from the end of March 2026, so each year means its end of March. */
const YEAR_OFFSET = 0.25;
/** Adoption (%) from which AI is considered dominant. */
export const TAKEOVER_THRESHOLD = 80;
/** Dates further away than this are reported as unknown. */
const HORIZON_YEARS = 100;

/**
 * Size of each effect. ASSUMPTIONS, except where a source is named: change them
 * here, nowhere else. Policy effects are scaled by government effectiveness.
 */
export const COEFFICIENTS = {
  /** Diffusion speeds up by (100 / compute cost) to this power. */
  computeCostElasticity: 0.3,
  /** Speed gained with maximum incentives in a country with zero AI readiness. */
  infrastructureSpeedup: 0.6,
  /** Speed lost with maximum labor regulation. */
  regulationSlowdown: 0.35,
  /** Affected jobs protected by maximum labor regulation. */
  regulationProtection: 0.25,
  /** Affected workers placed in new work by maximum reskilling. */
  reskillingPlacement: 0.6,
  /** Extra productivity from maximum reskilling. */
  reskillingProductivity: 0.15,
  /** Years workers need to settle in new jobs after the takeover threshold, without reskilling. */
  adjustmentYears: 4,
  /** Average labor cost saving on tasks done with AI: Acemoglu (2024), The Simple Macroeconomics of AI. */
  laborCostSaving: 0.27,
};

/** % of each sector's typical tasks seen being done with AI (source: aei-exposure). */
export type TaskExposure = Record<SectorId, number>;

export interface Simulation {
  node: TerritoryNode;
  /** Log-odds of adoption at the observation date, and their growth per year. */
  curves: Record<SectorId, { start: number; growth: number }>;
  /** Share of the five sectors' jobs, adding up to 1. */
  sectorWeights: Record<SectorId, number>;
  /** Jobs in the five sectors, in thousands. Null when no source has employment data. */
  jobs: number | null;
  exposure: TaskExposure;
  protection: number;
  placement: number;
  productivityBoost: number;
  adjustmentYears: number;
}

export interface Impact {
  /** Full-time equivalents, in thousands, of tasks that AI takes over. Null without employment data. */
  affectedJobs: number | null;
  /** The part of them placed in new work through reskilling. */
  reskilledJobs: number | null;
  /** What remains: affected minus reskilled. */
  displacedJobs: number | null;
  /** % gain in the filtered sectors. */
  productivityGain: number;
}

export const SIMULATION_PROVENANCE: Provenance = {
  sourceId: 'atlas-simulation',
  year: START_YEAR,
  method: 'estimated',
  confidence: 'low',
};

export function simulate(node: TerritoryNode, { macro, policies }: SimulationScenario, exposure: TaskExposure): Simulation {
  const { aiReadiness, governmentEffectiveness, workforceShare, employmentThousands } = node.indicators;
  const delivery = governmentEffectiveness.value / 100;
  const reskilling = (policies.reskilling / 100) * delivery;
  const incentives = (policies.infrastructureIncentives / 100) * delivery;
  const regulation = (policies.laborRegulation / 100) * delivery;

  const speed =
    macro.aiVelocity *
    (100 / macro.computeCost) ** COEFFICIENTS.computeCostElasticity *
    (1 + COEFFICIENTS.infrastructureSpeedup * incentives * (1 - aiReadiness.value / 100)) *
    (1 - COEFFICIENTS.regulationSlowdown * regulation);

  const covered = sum(Object.values(workforceShare.value));
  return {
    node,
    curves: mapSectors((id) => {
      const { adoptionPercent, growthPerYear } = node.sectorAdoption.value[id];
      return { start: logOdds(adoptionPercent), growth: growthPerYear * speed };
    }),
    sectorWeights: mapSectors((id) => workforceShare.value[id] / covered),
    jobs: employmentThousands && (employmentThousands.value * covered) / 100,
    exposure,
    protection: COEFFICIENTS.regulationProtection * regulation,
    placement: COEFFICIENTS.reskillingPlacement * reskilling,
    productivityBoost: COEFFICIENTS.reskillingProductivity * reskilling,
    adjustmentYears: COEFFICIENTS.adjustmentYears * (1 - COEFFICIENTS.reskillingPlacement * reskilling),
  };
}

const sectorIds = (filter: SectorFilter): SectorId[] => (filter === 'overall' ? SECTORS.map(({ id }) => id) : [filter]);

const sectorAdoption = ({ curves }: Simulation, sector: SectorId, year: number) =>
  fromLogOdds(curves[sector].start + curves[sector].growth * (year - START_YEAR));

/** Job-weighted average over places and sectors. Places without employment data only count on their own. */
function average(group: Simulation[], filter: SectorFilter, read: (item: Simulation, sector: SectorId) => number): number {
  let total = 0;
  let weights = 0;
  for (const item of group) {
    const jobs = item.jobs ?? (group.length === 1 ? 1 : 0);
    // Within a country the overall figure weights sectors by jobs; across countries, all jobs count alike.
    for (const sector of sectorIds(filter)) {
      const weight = jobs * item.sectorWeights[sector];
      total += weight * read(item, sector);
      weights += weight;
    }
  }
  return weights ? total / weights : 0;
}

/** Projected AI adoption, 0-100%. */
export const adoptionAt = (group: Simulation[], filter: SectorFilter, year: number) =>
  average(group, filter, (item, sector) => sectorAdoption(item, sector, year));

export function impactAt(group: Simulation[], filter: SectorFilter, year: number): Impact {
  const taskShare = (item: Simulation, sector: SectorId) =>
    (sectorAdoption(item, sector, year) / 100) * (item.exposure[sector] / 100);
  const known = group.filter(({ jobs }) => jobs !== null);
  const jobs = (read: (item: Simulation) => number) =>
    known.length
      ? sum(known.map((item) => sum(sectorIds(filter).map((id) => item.jobs! * item.sectorWeights[id] * taskShare(item, id))) * read(item)))
      : null;
  const affectedJobs = jobs(({ protection }) => 1 - protection);
  const reskilledJobs = jobs(({ protection, placement }) => (1 - protection) * placement);
  return {
    affectedJobs,
    reskilledJobs,
    displacedJobs: affectedJobs === null || reskilledJobs === null ? null : affectedJobs - reskilledJobs,
    productivityGain:
      100 * COEFFICIENTS.laborCostSaving * average(group, filter, (item, id) => taskShare(item, id) * (1 + item.productivityBoost)),
  };
}

/** Calendar date, as a decimal year, when adoption reaches a level. Null when too far away. */
export function dateReaching(group: Simulation[], filter: SectorFilter, percent: number): number | null {
  const year = solveIncreasing((y) => adoptionAt(group, filter, y), percent, START_YEAR - 50, START_YEAR + HORIZON_YEARS);
  return year === null ? null : year + YEAR_OFFSET;
}

export const takeoverDate = (group: Simulation[], filter: SectorFilter) => dateReaching(group, filter, TAKEOVER_THRESHOLD);

/** When displaced workers have settled: the takeover date plus the time they need to adjust. */
export function transitionDate(group: Simulation[], filter: SectorFilter): number | null {
  const takeover = takeoverDate(group, filter);
  return takeover && takeover + average(group, filter, (item) => item.adjustmentYears);
}

/** Today as a decimal year. */
export function decimalYear(date: Date): number {
  const year = date.getFullYear();
  const start = Date.UTC(year, 0, 1);
  return year + clamp((date.getTime() - start) / (Date.UTC(year + 1, 0, 1) - start), 0, 1);
}
