/**
 * Strict runtime schema for datasets, matching src/types/govAnalytics.ts:
 *
 *   Global -> Country -> State -> Municipality, each split by sector
 *
 * Only importDataset.ts and the tests load this file, so zod stays out of the
 * bundle until the app offers an import feature.
 */
import { z } from 'zod';
import type { BaseIndicators, CountryNode, GlobalNode, MunicipalityNode, StateNode } from '../types/govAnalytics.ts';

const perSector = <T extends z.ZodType>(value: T) =>
  z.strictObject({ technology: value, finance: value, manufacturing: value, healthcare: value, agriculture: value });

export const provenanceSchema = z.strictObject({
  sourceId: z.string().min(1),
  year: z.number().int().min(1950).max(2100),
  method: z.enum(['measured', 'modelled', 'estimated']),
  confidence: z.enum(['high', 'medium', 'low']),
});
const sourced = <T extends z.ZodType>(value: T) => z.strictObject({ value, provenance: provenanceSchema });

const percent = z.number().min(0).max(100);
const signal = z.strictObject({
  // The engine works with log-odds, which do not exist at 0 and 100.
  adoptionPercent: z.number().gt(0).lt(100),
  growthPerYear: z.number().positive().max(5),
});

export const indicatorsSchema = z.strictObject({
  gdpPerCapitaUsd: sourced(z.number().positive()),
  workforceShare: sourced(
    perSector(percent).refine(
      (shares) => {
        const total = Object.values(shares).reduce((sum, share) => sum + share, 0);
        return total > 0 && total <= 100;
      },
      { error: 'Workforce shares must add up to more than 0 and at most 100' },
    ),
  ),
  aiReadiness: sourced(percent),
  governmentEffectiveness: sourced(percent),
  employmentThousands: sourced(z.number().positive()).nullable(),
  gdpGrowth: sourced(z.number()).nullable(),
  unemployment: sourced(percent).nullable(),
  giniIndex: sourced(percent).nullable(),
  meanYearsOfSchooling: sourced(z.number().min(0).max(25)).nullable(),
  internetUse: sourced(percent).nullable(),
  electricityAccess: sourced(percent).nullable(),
  politicalStability: sourced(percent).nullable(),
  regulatoryQuality: sourced(percent).nullable(),
}) satisfies z.ZodType<BaseIndicators>;

const base = {
  name: z.string().trim().min(1).max(80),
  isEstimated: z.boolean(),
  indicators: indicatorsSchema,
  adoption: sourced(signal),
  sectorAdoption: sourced(perSector(signal)),
};

const municipalitySchema = z.strictObject({
  level: z.literal('municipality'),
  id: z.string().regex(/^[A-Z]{2}-[A-Z0-9]{1,3}-[A-Z0-9]{1,10}$/, 'Expected a state code plus a local code, such as BR-SP-3550308'),
  ...base,
}) satisfies z.ZodType<MunicipalityNode>;

const stateSchema = z.strictObject({
  level: z.literal('state'),
  id: z.string().regex(/^[A-Z]{2}-[A-Z0-9]{1,3}$/, 'Expected an ISO 3166-2 code such as BR-SP'),
  ...base,
  children: z.array(municipalitySchema),
}) satisfies z.ZodType<StateNode>;

const countrySchema = z.strictObject({
  level: z.literal('country'),
  id: z.string().regex(/^[A-Z]{3}$/, 'Expected an ISO 3166-1 alpha-3 code such as BRA'),
  isoNumeric: z.string().regex(/^\d{3}$/, 'Expected a 3-digit ISO 3166-1 numeric code such as 076'),
  macroRegion: z.enum([
    'North America',
    'Latin America & Caribbean',
    'Europe',
    'Middle East & North Africa',
    'Sub-Saharan Africa',
    'South & Central Asia',
    'East Asia & Pacific',
  ]),
  ...base,
  children: z.array(stateSchema),
}) satisfies z.ZodType<CountryNode>;

type Path = (string | number)[];

export const globalSchema = z
  .strictObject({
    level: z.literal('global'),
    id: z.literal('WORLD'),
    name: z.string().trim().min(1).max(80),
    sources: z.record(
      z.string(),
      z.strictObject({
        publisher: z.string().min(1),
        title: z.string().min(1),
        url: z.url({ protocol: /^https$/ }),
        methodology: z.string().min(1),
      }),
    ),
    children: z.array(countrySchema).min(1),
  })
  .superRefine((world, context) => {
    const issue = (path: Path, message: string) => context.addIssue({ code: 'custom', path, message });
    const seen = new Set<string>();
    const unique = (key: string, path: Path) => {
      if (seen.has(key)) issue(path, `Duplicate code ${key}`);
      seen.add(key);
    };
    const visit = (node: CountryNode | StateNode | MunicipalityNode, path: Path) => {
      unique(node.id, [...path, 'id']);
      if (node.isEstimated !== (node.adoption.provenance.method === 'estimated')) {
        issue([...path, 'isEstimated'], 'isEstimated must match the method of adoption');
      }
      const data = { ...node.indicators, adoption: node.adoption, sectorAdoption: node.sectorAdoption };
      for (const [name, datum] of Object.entries(data)) {
        if (datum && !Object.hasOwn(world.sources, datum.provenance.sourceId)) {
          const parent = name in node.indicators ? ['indicators', name] : [name];
          issue([...path, ...parent, 'provenance', 'sourceId'], `Unknown source ${datum.provenance.sourceId}`);
        }
      }
      if (node.level === 'municipality') return;
      node.children.forEach((child, i) => {
        if (node.level === 'state' && !child.id.startsWith(`${node.id}-`)) {
          issue([...path, 'children', i, 'id'], `${child.id} is not inside ${node.id}`);
        }
        visit(child, [...path, 'children', i]);
      });
    };
    world.children.forEach((country, i) => {
      unique(country.isoNumeric, ['children', i, 'isoNumeric']);
      visit(country, ['children', i]);
    });
  }) satisfies z.ZodType<GlobalNode>;
