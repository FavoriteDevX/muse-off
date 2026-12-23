/**
 * Assembles the bundled dataset from sources.json (published figures, refreshed
 * by tools/update-atlas-data.py). What the model needs and no source publishes
 * is estimated here and marked as such in its provenance.
 */
import { clamp, logOdds, fromLogOdds, mean, solveIncreasing, sum } from '../lib/math.ts';
import type {
  AdoptionSignal,
  BaseIndicators,
  Confidence,
  CountryNode,
  GlobalNode,
  MacroRegion,
  Method,
  SectorId,
  Sourced,
  StateNode,
} from '../types/govAnalytics.ts';
import { COUNTRY_ROWS } from './countryStructure.ts';
import { fitEstimator } from './estimator.ts';
import { SECTORS, mapSectors } from './sectors.ts';
import { SOURCES, type SourceId } from './sourceRegistry.ts';
import rawSources from './sources.json' with { type: 'json' };

type Raw<T> = [value: T, year: number] | null;
type Shares = Record<SectorId, number>;
type OptionalNumber =
  | 'employmentThousands' | 'gdpGrowth' | 'unemployment' | 'giniIndex' | 'meanYearsOfSchooling'
  | 'internetUse' | 'electricityAccess' | 'politicalStability' | 'regulatoryQuality';

type RawCountry = Record<OptionalNumber | 'gdpPerCapitaUsd' | 'aiReadiness' | 'governmentEffectiveness', Raw<number>> & {
  workforceShare: Raw<Shares>;
  aiAdoption: (number | null)[] | null;
  gdpFromImf?: boolean;
};
interface RawState {
  gdpRelative: [number, number];
  employmentThousands: [number, number];
  workforceShare: [Shares, number];
  meanYearsOfSchooling: [number, number];
  internetUse: [number, number];
  unemployment: [number, number];
}

const raw = rawSources as unknown as {
  retrieved: string;
  adoptionDates: string[];
  sectorAdoptionPercent: Shares;
  taskExposurePercent: Shares;
  occupations: Record<string, { title: string; aiExposurePercent?: number; robotExposureIndex?: number }>;
  brazilStates: Record<string, RawState>;
  countries: Record<string, RawCountry>;
};

export const DATA_RETRIEVED = raw.retrieved;
export const OCCUPATIONS = raw.occupations;
/** % of the tasks in the typical occupations of each sector (SOC groups 15, 13, 51, 29+31, 45+53) seen done with AI. */
export const TASK_EXPOSURE = raw.taskExposurePercent;

const LATEST = raw.adoptionDates.at(-1)!;
const LATEST_YEAR = Number(LATEST.slice(0, 4));
const MS_PER_YEAR = 365.25 * 24 * 3600 * 1000;

const sourced = <T>(value: T, sourceId: SourceId, year: number, method: Method, confidence: Confidence): Sourced<T> => ({
  value,
  provenance: { sourceId, year, method, confidence },
});
const estimated = <T>(value: T, sourceId: SourceId = 'atlas-estimate') => sourced(value, sourceId, LATEST_YEAR, 'estimated', 'low');

const SERIES: Record<OptionalNumber | 'aiReadiness' | 'governmentEffectiveness', [SourceId, Method, Confidence]> = {
  employmentThousands: ['ilo-employment', 'modelled', 'medium'],
  gdpGrowth: ['wb-growth', 'measured', 'high'],
  unemployment: ['wb-unemployment', 'modelled', 'medium'],
  giniIndex: ['wb-gini', 'measured', 'medium'],
  meanYearsOfSchooling: ['owid-schooling', 'modelled', 'medium'],
  internetUse: ['wb-internet', 'measured', 'high'],
  electricityAccess: ['wb-electricity', 'measured', 'high'],
  politicalStability: ['wb-stability', 'modelled', 'medium'],
  regulatoryQuality: ['wb-regulatory', 'modelled', 'medium'],
  aiReadiness: ['imf-aipi', 'modelled', 'medium'],
  governmentEffectiveness: ['wb-effectiveness', 'modelled', 'medium'],
};

// ---------- Observed adoption: latest level and growth ----------

/** Least-squares slope of log-odds over time. */
function observedGrowth(series: number[]): number {
  const years = raw.adoptionDates.map((date) => Date.parse(date) / MS_PER_YEAR);
  const levels = series.map(logOdds);
  const [meanX, meanY] = [mean(years), mean(levels)];
  return sum(years.map((x, i) => (x - meanX) * (levels[i]! - meanY))) / sum(years.map((x) => (x - meanX) ** 2));
}

const complete = (series: (number | null)[] | null): series is number[] => !!series && series.every((value) => value !== null);
const observed = new Map(
  Object.entries(raw.countries).flatMap(([id, { aiAdoption }]) =>
    complete(aiAdoption) ? [[id, { level: aiAdoption.at(-1)!, growth: observedGrowth(aiAdoption) }] as const] : [],
  ),
);
const medianGrowth = [...observed.values()].map(({ growth }) => growth).sort((a, b) => a - b)[Math.floor(observed.size / 2)]!;

// ---------- Estimators for the gaps ----------

const identities = (Object.keys(COUNTRY_ROWS) as MacroRegion[]).flatMap((macroRegion) =>
  COUNTRY_ROWS[macroRegion].map(([id, isoNumeric, name]) => ({ id, isoNumeric, name, macroRegion, data: raw.countries[id]! })),
);

const estimatorFor = (read: (id: string, data: RawCountry) => number | undefined) =>
  fitEstimator(
    identities.flatMap(({ id, macroRegion, data }) => {
      const value = read(id, data);
      return data.gdpPerCapitaUsd && value !== undefined
        ? [{ macroRegion, gdpPerCapitaUsd: data.gdpPerCapitaUsd[0], value }]
        : [];
    }),
  );

const estimate = {
  adoption: estimatorFor((id) => observed.has(id) ? logOdds(observed.get(id)!.level) : undefined),
  aiReadiness: estimatorFor((_, data) => data.aiReadiness?.[0]),
  governmentEffectiveness: estimatorFor((_, data) => data.governmentEffectiveness?.[0]),
  workforceShare: mapSectors((sector) => estimatorFor((_, data) => data.workforceShare?.[0][sector])),
};

/** Median GDP per capita of the region, for the two places that publish none. */
function regionalGdp(region: MacroRegion): number {
  const values = identities.flatMap(({ macroRegion, data }) =>
    macroRegion === region && data.gdpPerCapitaUsd ? [data.gdpPerCapitaUsd[0]] : [],
  );
  return values.sort((a, b) => a - b)[Math.floor(values.length / 2)]!;
}

// ---------- Sector split ----------

/** Applies the US gaps between sectors, shifted so that the job-weighted average equals `adoption`. */
function splitBySector(adoption: AdoptionSignal, shares: Shares): Sourced<Record<SectorId, AdoptionSignal>> {
  const total = sum(Object.values(shares));
  const at = (sector: SectorId, shift: number) => fromLogOdds(logOdds(raw.sectorAdoptionPercent[sector]) + shift);
  const average = (shift: number) => sum(SECTORS.map(({ id }) => (at(id, shift) * shares[id]) / total));
  const shift = solveIncreasing(average, adoption.adoptionPercent, -15, 15)!;
  return estimated(
    mapSectors((id) => ({ adoptionPercent: at(id, shift), growthPerYear: adoption.growthPerYear })),
    'census-btos',
  );
}

const round = (value: number, digits = 1) => Number(value.toFixed(digits));

// ---------- Countries ----------

function buildCountry({ id, isoNumeric, name, macroRegion, data }: (typeof identities)[number]): CountryNode {
  const gdp = data.gdpPerCapitaUsd;
  const gdpPerCapitaUsd = gdp
    ? sourced(gdp[0], data.gdpFromImf ? 'imf-weo' : 'wb-gdp', gdp[1], 'measured', 'high')
    : estimated(regionalGdp(macroRegion));
  const income = gdpPerCapitaUsd.value;

  const read = (field: keyof typeof SERIES) => {
    const value = data[field];
    const [source, method, confidence] = SERIES[field];
    return value && sourced(value[0], source, value[1], method, confidence);
  };
  const required = (field: 'aiReadiness' | 'governmentEffectiveness') =>
    read(field) ?? estimated(round(clamp(estimate[field](macroRegion, income), 0, 100)));

  const workforceShare = data.workforceShare
    ? sourced(data.workforceShare[0], 'ilo-employment', data.workforceShare[1], 'modelled', 'medium')
    : estimated(mapSectors((sector) => round(clamp(estimate.workforceShare[sector](macroRegion, income), 0.2, 60))));

  const seen = observed.get(id);
  const adoption = seen
    ? sourced(
        // Three readings make a noisy trend, so half of the weight goes to the median country.
        { adoptionPercent: seen.level, growthPerYear: round((seen.growth + medianGrowth) / 2, 3) },
        'microsoft-ai-diffusion', LATEST_YEAR, 'modelled', 'medium',
      )
    : estimated({
        // Nobody uses AI without being online, which matters most for North Korea.
        adoptionPercent: round(
          clamp(fromLogOdds(estimate.adoption(macroRegion, income)), 0.1, Math.max(0.1, data.internetUse?.[0] ?? 100)),
        ),
        growthPerYear: round(medianGrowth, 3),
      });

  return {
    level: 'country',
    id,
    isoNumeric,
    name,
    macroRegion,
    isEstimated: !seen,
    indicators: {
      gdpPerCapitaUsd,
      workforceShare,
      aiReadiness: required('aiReadiness'),
      governmentEffectiveness: required('governmentEffectiveness'),
      employmentThousands: read('employmentThousands'),
      gdpGrowth: read('gdpGrowth'),
      unemployment: read('unemployment'),
      giniIndex: read('giniIndex'),
      meanYearsOfSchooling: read('meanYearsOfSchooling'),
      internetUse: read('internetUse'),
      electricityAccess: read('electricityAccess'),
      politicalStability: read('politicalStability'),
      regulatoryQuality: read('regulatoryQuality'),
    },
    adoption,
    sectorAdoption: splitBySector(adoption.value, workforceShare.value),
    children: [],
  };
}

// ---------- Brazilian states ----------

const STATE_NAMES: Record<string, string> = {
  AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal',
  ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul',
  MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí',
  RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima',
  SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins',
};

function buildBrazilStates(brazil: CountryNode): StateNode[] {
  const states = Object.entries(raw.brazilStates);
  const jobs = sum(states.map(([, state]) => state.employmentThousands[0]));
  const incomeEffect = (state: RawState) => estimate.adoption.slope * Math.log(state.gdpRelative[0]);
  const level = (state: RawState, shift: number) => fromLogOdds(incomeEffect(state) + shift);
  const shift = solveIncreasing(
    (x) => sum(states.map(([, state]) => (level(state, x) * state.employmentThousands[0]) / jobs)),
    brazil.adoption.value.adoptionPercent, -15, 15,
  )!;
  const survey = ([value, year]: [number, number], source: SourceId) => sourced(value, source, year, 'measured', 'high');
  const national = <T>(datum: Sourced<T>) => estimated(datum.value, 'atlas-national');

  return states.map(([code, state]): StateNode => {
    const adoption = { adoptionPercent: round(level(state, shift)), growthPerYear: brazil.adoption.value.growthPerYear };
    const indicators: BaseIndicators = {
      gdpPerCapitaUsd: sourced(
        Math.round(brazil.indicators.gdpPerCapitaUsd.value * state.gdpRelative[0]),
        'ibge-gdp', state.gdpRelative[1], 'modelled', 'medium',
      ),
      workforceShare: sourced(state.workforceShare[0], 'ibge-activity', state.workforceShare[1], 'modelled', 'medium'),
      aiReadiness: national(brazil.indicators.aiReadiness),
      governmentEffectiveness: national(brazil.indicators.governmentEffectiveness),
      employmentThousands: survey(state.employmentThousands, 'ibge-jobs'),
      gdpGrowth: null,
      unemployment: survey(state.unemployment, 'ibge-unemployment'),
      giniIndex: null,
      meanYearsOfSchooling: survey(state.meanYearsOfSchooling, 'ibge-schooling'),
      internetUse: survey(state.internetUse, 'ibge-internet'),
      electricityAccess: null,
      politicalStability: null,
      regulatoryQuality: null,
    };
    return {
      level: 'state',
      id: `BR-${code}`,
      name: STATE_NAMES[code]!,
      isEstimated: true,
      indicators,
      adoption: estimated(adoption, 'atlas-national'),
      sectorAdoption: splitBySector(adoption, state.workforceShare[0]),
      children: [],
    };
  });
}

const countries = identities.map(buildCountry);
const brazil = countries.find(({ id }) => id === 'BRA')!;
brazil.children = buildBrazilStates(brazil);

export const world: GlobalNode = { level: 'global', id: 'WORLD', name: 'World', sources: SOURCES, children: countries };
