/** Safe import of external datasets. Nothing is accepted unless the whole file matches the schema. */
import { readCsv } from '../lib/csv.ts';
import type { GlobalNode, Source } from '../types/govAnalytics.ts';
import { globalSchema, indicatorsSchema } from './schema.ts';
import { SECTORS } from './sectors.ts';

export type ImportResult = { ok: true; data: GlobalNode } | { ok: false; errors: string[] };

const MAX_CHARACTERS = 20_000_000;
const MAX_ERRORS = 20;

/**
 * One row per value, so each carries its own provenance. `indicator` is a
 * BaseIndicators field, or `adoption` / `sectorAdoption` with `field` set to
 * adoptionPercent or growthPerYear. `sector` is only for values split by sector.
 */
export const CSV_COLUMNS = [
  'level', 'id', 'parentId', 'isoNumeric', 'macroRegion', 'name',
  'indicator', 'field', 'sector', 'value',
  'sourceId', 'year', 'method', 'confidence',
] as const;
type Column = (typeof CSV_COLUMNS)[number];

const INDICATORS = Object.keys(indicatorsSchema.shape);
const PARENT_LEVEL: Record<string, string | null> = { country: null, state: 'country', municipality: 'state' };

const fail = (errors: string[]): ImportResult => ({ ok: false, errors: errors.slice(0, MAX_ERRORS) });

function validate(input: unknown): ImportResult {
  const result = globalSchema.safeParse(input);
  if (result.success) return { ok: true, data: result.data };
  return fail(
    result.error.issues.map(({ path, message }) => {
      // Name the innermost place instead of its position in the tree.
      let place = input as Record<PropertyKey, any>;
      let rest: PropertyKey[] = path;
      while (rest[0] === 'children' && place['children']?.[rest[1]!]) {
        place = place['children'][rest[1]!];
        rest = rest.slice(2);
      }
      return `${place['id'] ?? 'dataset'}: ${rest.join('.') || 'dataset'}: ${message}`;
    }),
  );
}

export function parseJsonDataset(text: string): ImportResult {
  if (text.length > MAX_CHARACTERS) return fail(['File is too large']);
  try {
    return validate(JSON.parse(text));
  } catch (error) {
    return fail([`Invalid JSON: ${(error as Error).message}`]);
  }
}

/** `sources` describes every sourceId used in the file. */
export function parseCsvDataset(text: string, sources: Record<string, Source>): ImportResult {
  if (text.length > MAX_CHARACTERS) return fail(['File is too large']);
  const table = readCsv(text);
  if (!table) return fail(['Invalid CSV: misplaced or unclosed quote']);
  const [header = [], ...rows] = table;
  const known: readonly string[] = CSV_COLUMNS;
  const headerErrors = [
    ...known.filter((column) => !header.includes(column)).map((column) => `Missing column "${column}"`),
    ...header.filter((column) => !known.includes(column)).map((column) => `Unknown column "${column}"`),
    ...header.filter((column, i) => header.indexOf(column) !== i).map((column) => `Repeated column "${column}"`),
  ];
  if (headerErrors.length) return fail(headerErrors);

  const errors: string[] = [];
  const places = new Map<string, { identity: string; parentId: string; node: Record<string, any> }>();
  const filled = new Set<string>();

  rows.forEach((cells, i) => {
    const report = (message: string) => errors.push(`Row ${i + 2}: ${message}`);
    if (cells.length !== header.length) return report(`expected ${header.length} cells, found ${cells.length}`);
    const cell = (column: Column) => cells[header.indexOf(column)]!.trim();
    // An empty cell must fail validation, not turn into 0.
    const number = (column: Column) => (cell(column) === '' ? NaN : Number(cell(column)));

    const [level, id, parentId, indicator, field, sector] =
      (['level', 'id', 'parentId', 'indicator', 'field', 'sector'] as const).map(cell) as [string, string, string, string, string, string];
    if (!Object.hasOwn(PARENT_LEVEL, level)) return report('level must be country, state or municipality');

    const identity = JSON.stringify([level, parentId, cell('isoNumeric'), cell('macroRegion'), cell('name')]);
    let place = places.get(id);
    if (!place) {
      const country = level === 'country' && { isoNumeric: cell('isoNumeric'), macroRegion: cell('macroRegion') };
      const node = {
        level, id, name: cell('name'), ...country,
        indicators: Object.fromEntries(INDICATORS.map((name) => [name, null])),
        ...(level !== 'municipality' && { children: [] }),
      };
      place = { identity, parentId, node };
      places.set(id, place);
    } else if (place.identity !== identity) {
      return report(`${id} is described differently in an earlier row`);
    }

    const isAdoption = indicator === 'adoption' || indicator === 'sectorAdoption';
    const bySector = indicator === 'workforceShare' || indicator === 'sectorAdoption';
    if (!isAdoption && !INDICATORS.includes(indicator)) return report(`unknown indicator "${indicator}"`);
    if (isAdoption ? !['adoptionPercent', 'growthPerYear'].includes(field) : field !== '') return report(`invalid field "${field}"`);
    if (bySector ? !SECTORS.some((item) => item.id === sector) : sector !== '') return report(`invalid sector "${sector}"`);
    const value = number('value');
    if (!Number.isFinite(value)) return report(`value "${cell('value')}" is not a number`);

    const key = [id, indicator, sector, field].join('|');
    if (filled.has(key)) return report('this value was already given in an earlier row');
    filled.add(key);

    const provenance = {
      sourceId: cell('sourceId'), year: number('year'), method: cell('method'), confidence: cell('confidence'),
    };
    const holder = isAdoption ? place.node : place.node['indicators'];
    const datum = (holder[indicator] ??= { value: bySector || isAdoption ? {} : value, provenance });
    if (JSON.stringify(datum.provenance) !== JSON.stringify(provenance)) {
      return report(`${indicator} has a different source, year, method or confidence in an earlier row`);
    }
    if (indicator === 'workforceShare') datum.value[sector] = value;
    else if (indicator === 'adoption') datum.value[field] = value;
    else if (indicator === 'sectorAdoption') (datum.value[sector] ??= {})[field] = value;
  });

  const countries: unknown[] = [];
  for (const { parentId, node } of places.values()) {
    node['isEstimated'] = node['adoption']?.provenance.method === 'estimated';
    const parentLevel = PARENT_LEVEL[node['level']];
    if (parentLevel === null) {
      if (parentId) errors.push(`${node['id']}: a country cannot have a parentId`);
      countries.push(node);
      continue;
    }
    const parent = places.get(parentId)?.node;
    if (parent && parent['level'] === parentLevel) parent['children'].push(node);
    else errors.push(`${node['id']}: no ${parentLevel} with id "${parentId}"`);
  }
  if (errors.length) return fail(errors);
  return validate({ level: 'global', id: 'WORLD', name: 'World', sources, children: countries });
}
