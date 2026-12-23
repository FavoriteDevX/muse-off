/** Domain model. Runtime validation of the same shapes lives in src/data/schema.ts. */

export type SectorId = 'technology' | 'finance' | 'manufacturing' | 'healthcare' | 'agriculture';
/** 'overall' weights the sectors by their share of jobs. */
export type SectorFilter = 'overall' | SectorId;

// ---------- Traceability ----------

export type Method =
  /** Published by the source from surveys or records. */
  | 'measured'
  /** Published by the source, but itself the result of a model. */
  | 'modelled'
  /** Computed by the Atlas because no source publishes it. */
  | 'estimated';

export type Confidence = 'high' | 'medium' | 'low';

export interface Source {
  publisher: string;
  title: string;
  url: string;
  methodology: string;
}

export interface Provenance {
  /** Key in the dataset's `sources`. */
  sourceId: string;
  year: number;
  method: Method;
  confidence: Confidence;
}

/** A value never travels without its provenance. */
export interface Sourced<T> {
  value: T;
  provenance: Provenance;
}

// ---------- Base indicators ----------

export interface BaseIndicators {
  // The model needs these four, so they are estimated when no source has them.
  gdpPerCapitaUsd: Sourced<number>;
  /** % of all jobs. The five sectors do not cover the whole economy. */
  workforceShare: Sourced<Record<SectorId, number>>;
  /** 0-100. */
  aiReadiness: Sourced<number>;
  /** 0-100. How well the state delivers policy; scales the effect of every policy lever. */
  governmentEffectiveness: Sourced<number>;
  // Null means that no source has the figure. It is shown as "No data", never guessed.
  employmentThousands: Sourced<number> | null;
  gdpGrowth: Sourced<number> | null;
  unemployment: Sourced<number> | null;
  giniIndex: Sourced<number> | null;
  meanYearsOfSchooling: Sourced<number> | null;
  internetUse: Sourced<number> | null;
  electricityAccess: Sourced<number> | null;
  politicalStability: Sourced<number> | null;
  regulatoryQuality: Sourced<number> | null;
}

/** Where AI adoption stands at the observation date, and how fast it moves. */
export interface AdoptionSignal {
  /** % of working-age people using AI. */
  adoptionPercent: number;
  /** Observed growth in log-odds per year. */
  growthPerYear: number;
}

// ---------- Territory: global -> country -> state -> municipality, each split by sector ----------

export type TerritoryLevel = 'country' | 'state' | 'municipality';

interface TerritoryBase {
  id: string;
  name: string;
  /** True when AI adoption here is estimated instead of published. */
  isEstimated: boolean;
  indicators: BaseIndicators;
  adoption: Sourced<AdoptionSignal>;
  sectorAdoption: Sourced<Record<SectorId, AdoptionSignal>>;
}

export interface MunicipalityNode extends TerritoryBase {
  level: 'municipality';
}

export interface StateNode extends TerritoryBase {
  level: 'state';
  children: MunicipalityNode[];
}

export type MacroRegion =
  | 'North America'
  | 'Latin America & Caribbean'
  | 'Europe'
  | 'Middle East & North Africa'
  | 'Sub-Saharan Africa'
  | 'South & Central Asia'
  | 'East Asia & Pacific';

export interface CountryNode extends TerritoryBase {
  level: 'country';
  /** ISO 3166-1 numeric code: the join key to the map. */
  isoNumeric: string;
  macroRegion: MacroRegion;
  children: StateNode[];
}

export type TerritoryNode = CountryNode | StateNode | MunicipalityNode;

export interface GlobalNode {
  level: 'global';
  id: 'WORLD';
  name: string;
  sources: Record<string, Source>;
  children: CountryNode[];
}

// ---------- Simulation ----------

export interface MacroParameters {
  /** Speed of AI diffusion relative to the observed trend. 1 = trend. */
  aiVelocity: number;
  /** Cost of compute, today = 100. */
  computeCost: number;
}

/** Public policy levers, 0 (none) to 100 (maximum effort). */
export interface PolicyLevers {
  reskilling: number;
  infrastructureIncentives: number;
  laborRegulation: number;
}

export interface SimulationScenario {
  macro: MacroParameters;
  policies: PolicyLevers;
}
