/** Builds the exported technical note: every figure of the current view, one record each, with its provenance. */
import { INDICATORS } from '../data/indicators.ts';
import { SECTORS, filterLabel } from '../data/sectors.ts';
import {
  COEFFICIENTS,
  SIMULATION_PROVENANCE,
  TAKEOVER_THRESHOLD,
  adoptionAt,
  impactAt,
  takeoverDate,
  transitionDate,
  type Simulation,
} from '../engine/govSimulation.ts';
import type { Provenance, SectorFilter, SimulationScenario, Source, TerritoryNode } from '../types/govAnalytics.ts';
import { toCsv } from './csv.ts';

export interface NoteInput {
  scope: string;
  filter: SectorFilter;
  year: number;
  scenarioLabel: string;
  /** Scenario of the scope; other places can have their own policies, listed per record. */
  places: { id: string; name: string; level: string; group: Simulation[]; scenario: SimulationScenario; node?: TerritoryNode }[];
  sources: Record<string, Source>;
  dataRetrieved: string;
  generatedAt: Date;
}

interface NoteRecord {
  placeId: string;
  place: string;
  level: string;
  kind: 'simulation' | 'indicator';
  metric: string;
  sector: string;
  unit: string;
  value: number | null;
  provenance: Provenance;
}

const round = (value: number | null) => value && Number(value.toFixed(3));

function recordsOf({ places, filter, year }: NoteInput): (NoteRecord & { scenario: SimulationScenario })[] {
  return places.flatMap(({ id, name, level, group, node, scenario }) => {
    const base = { placeId: id, place: name, level, scenario };
    const impact = impactAt(group, filter, year);
    const results: [metric: string, unit: string, value: number | null][] = [
      ['AI adoption', '%', adoptionAt(group, filter, year)],
      [`Date of AI takeover (${TAKEOVER_THRESHOLD}% adoption)`, 'decimal year', takeoverDate(group, filter)],
      ['End of workforce transition', 'decimal year', transitionDate(group, filter)],
      ['Jobs affected', 'thousand full-time equivalents', impact.affectedJobs],
      ['Jobs reskilled', 'thousand full-time equivalents', impact.reskilledJobs],
      ['Jobs displaced', 'thousand full-time equivalents', impact.displacedJobs],
      ['Productivity gain', '%', impact.productivityGain],
    ];
    const simulated = results.map(([metric, unit, value]) => ({
      ...base, kind: 'simulation' as const, metric, unit, value: round(value),
      sector: filterLabel(filter), provenance: { ...SIMULATION_PROVENANCE, year },
    }));
    if (!node) return simulated;
    const { workforceShare } = node.indicators;
    return [
      ...simulated,
      { ...base, kind: 'indicator' as const, metric: 'AI adoption, observed', unit: '%', sector: 'All sectors', value: node.adoption.value.adoptionPercent, provenance: node.adoption.provenance },
      { ...base, kind: 'indicator' as const, metric: 'AI adoption growth, observed', unit: 'log-odds per year', sector: 'All sectors', value: node.adoption.value.growthPerYear, provenance: node.adoption.provenance },
      ...SECTORS.map((sector) => ({
        ...base, kind: 'indicator' as const, metric: 'Share of jobs', unit: '%', sector: `${sector.label} (ISIC/CNAE ${sector.isic})`,
        value: workforceShare.value[sector.id], provenance: workforceShare.provenance,
      })),
      ...INDICATORS.flatMap(({ id: key, label, unit }) => {
        const datum = node.indicators[key];
        return datum
          ? [{ ...base, kind: 'indicator' as const, metric: label, unit, sector: '', value: datum.value, provenance: datum.provenance }]
          : [];
      }),
    ];
  });
}

export function buildJsonNote(input: NoteInput): string {
  const records = recordsOf(input).map(({ scenario: _, ...record }) => record);
  const used = new Set(records.map(({ provenance }) => provenance.sourceId));
  return JSON.stringify(
    {
      title: 'AI Global Impact Atlas: technical note',
      generatedAt: input.generatedAt.toISOString(),
      dataRetrieved: input.dataRetrieved,
      notice: 'Projections extend an observed trend under stated assumptions. They are not official statistics or a forecast.',
      filters: { scope: input.scope, sector: filterLabel(input.filter), year: input.year },
      scenario: { label: input.scenarioLabel, byPlace: Object.fromEntries(input.places.map(({ id, scenario }) => [id, scenario])) },
      assumptions: COEFFICIENTS,
      records,
      sources: Object.fromEntries(Object.entries(input.sources).filter(([id]) => used.has(id))),
    },
    null,
    2,
  );
}

export function buildCsvNote(input: NoteInput): string {
  const header = [
    'place_id', 'place', 'level', 'kind', 'metric', 'sector', 'unit', 'value',
    'source_publisher', 'source_title', 'source_url', 'reference_year', 'method', 'confidence', 'methodology',
    'scenario', 'ai_velocity', 'compute_cost', 'reskilling', 'infrastructure_incentives', 'labor_regulation',
  ];
  const rows = recordsOf(input).map(({ provenance, scenario: { macro, policies }, ...record }) => {
    const source = input.sources[provenance.sourceId]!;
    const scenario =
      record.kind === 'simulation'
        ? [input.scenarioLabel, macro.aiVelocity, macro.computeCost, policies.reskilling, policies.infrastructureIncentives, policies.laborRegulation]
        : ['', '', '', '', '', ''];
    return [
      record.placeId, record.place, record.level, record.kind, record.metric, record.sector, record.unit, record.value,
      source.publisher, source.title, source.url, provenance.year, provenance.method, provenance.confidence, source.methodology,
      ...scenario,
    ];
  });
  // The byte order mark makes Excel read the accents correctly.
  return '\uFEFF' + toCsv([header, ...rows]);
}
