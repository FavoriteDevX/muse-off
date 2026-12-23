// Dataset, engine, import and export checks for the AI Global Impact Atlas.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import { DATA_RETRIEVED, OCCUPATIONS, TASK_EXPOSURE, world } from '../src/data/aiImpactData.ts';
import { CSV_COLUMNS, parseCsvDataset, parseJsonDataset } from '../src/data/importDataset.ts';
import { PATHWAYS } from '../src/data/pathways.ts';
import { SCENARIO_PRESETS } from '../src/data/scenarios.ts';
import { globalSchema } from '../src/data/schema.ts';
import { SECTORS } from '../src/data/sectors.ts';
import {
  SIMULATION_PROVENANCE, YEARS, adoptionAt, impactAt, simulate, takeoverDate, transitionDate,
} from '../src/engine/govSimulation.ts';
import { readCsv, toCsv } from '../src/lib/csv.ts';
import { buildCsvNote, buildJsonNote } from '../src/lib/technicalNote.ts';

const atlas = createRequire(import.meta.url)('world-atlas/countries-50m.json');
const SECTOR_IDS = SECTORS.map(({ id }) => id);
const FILTERS = ['overall', ...SECTOR_IDS];
const TREND = SCENARIO_PRESETS.find(({ id }) => id === 'trend');
const NO_POLICY = { reskilling: 0, infrastructureIncentives: 0, laborRegulation: 0 };
const find = (id) => world.children.find((node) => node.id === id);
const brazil = find('BRA');
const everyPlace = [...world.children, ...brazil.children];
const run = (node, { macro = TREND.macro, policies = NO_POLICY } = {}) => simulate(node, { macro, policies }, TASK_EXPOSURE);
const near = (actual, expected, tolerance, label) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label ?? ''} ${actual} is not within ${tolerance} of ${expected}`);

describe('bundled dataset', () => {
  test('matches the strict schema, which also checks codes and sources', () => {
    const result = globalSchema.safeParse(world);
    assert.ok(result.success, result.error?.message);
  });

  test('covers 197 countries and the 27 states of Brazil', () => {
    assert.equal(world.children.length, 197);
    assert.equal(brazil.children.length, 27);
  });

  test('every country is on the map, except the two the atlas cannot match by code', () => {
    const onMap = new Set(atlas.objects.countries.geometries.map(({ id }) => id));
    const missing = world.children.filter(({ isoNumeric }) => !onMap.has(isoNumeric)).map(({ id }) => id);
    assert.deepEqual(missing.sort(), ['TUV', 'XKX']); // both handled in src/lib/geography.ts
  });

  test('estimates are always marked as low confidence', () => {
    for (const node of everyPlace) {
      for (const datum of [...Object.values(node.indicators), node.adoption, node.sectorAdoption]) {
        if (datum?.provenance.method === 'estimated') assert.equal(datum.provenance.confidence, 'low', node.id);
      }
    }
  });

  test('estimated adoption never exceeds internet use', () => {
    for (const node of world.children.filter(({ isEstimated }) => isEstimated)) {
      const online = node.indicators.internetUse?.value ?? 100;
      assert.ok(node.adoption.value.adoptionPercent <= Math.max(online, 0.1), node.id);
    }
  });

  test('sector splits average back to the adoption of each place', () => {
    for (const node of everyPlace) near(adoptionAt([run(node)], 'overall', 2026), node.adoption.value.adoptionPercent, 0.01, node.id);
  });

  test('the states average back to Brazil', () => {
    const states = brazil.children.map((node) => run(node));
    const jobs = (item) => item.node.indicators.employmentThousands.value;
    const total = states.reduce((sum, item) => sum + jobs(item), 0);
    const mean = states.reduce((sum, item) => sum + item.node.adoption.value.adoptionPercent * jobs(item), 0) / total;
    near(mean, brazil.adoption.value.adoptionPercent, 0.1);
  });

  test('every pathway points to an occupation with a published figure', () => {
    for (const { occupation } of Object.values(PATHWAYS).flat()) {
      const { aiExposurePercent, robotExposureIndex } = OCCUPATIONS[occupation];
      assert.ok(Number.isFinite(aiExposurePercent ?? robotExposureIndex), occupation);
    }
  });
});

describe('projection engine', () => {
  test('the world starts close to the 17.8% that Microsoft publishes', () => {
    near(adoptionAt(world.children.map((node) => run(node)), 'overall', 2026), 17.8, 1);
  });

  for (const preset of SCENARIO_PRESETS) {
    test(`${preset.id}: adoption rises every year, within 0-100, in every place and sector`, () => {
      for (const node of everyPlace) {
        for (const filter of FILTERS) {
          const curve = YEARS.map((year) => adoptionAt([run(node, preset)], filter, year));
          assert.ok(curve.every((value, i) => value >= 0 && value <= 100 && (i === 0 || value > curve[i - 1])), node.id);
        }
      }
    });
  }

  test('the takeover date is when adoption crosses 80%', () => {
    for (const node of everyPlace) {
      const date = takeoverDate([run(node)], 'overall');
      if (date !== null) near(adoptionAt([run(node)], 'overall', date - 0.25), 80, 0.01, node.id);
    }
  });

  test('each policy lever pushes in its own direction, more so with an effective government', () => {
    const effect = (node, lever, read) => read(run(node, { policies: { ...NO_POLICY, [lever]: 100 } })) - read(run(node));
    const takeover = (item) => takeoverDate([item], 'overall');
    const transition = (item) => transitionDate([item], 'overall') - takeover(item);
    const displacedShare = (item) => impactAt([item], 'overall', 2032).displacedJobs / impactAt([run(item.node)], 'overall', 2032).displacedJobs;
    assert.equal(effect(brazil, 'reskilling', takeover), 0);
    assert.ok(effect(brazil, 'reskilling', transition) < 0);
    assert.ok(effect(brazil, 'infrastructureIncentives', takeover) < 0);
    assert.ok(effect(brazil, 'laborRegulation', takeover) > 0);
    assert.ok(effect(find('SGP'), 'reskilling', displacedShare) < effect(brazil, 'reskilling', displacedShare));
    assert.ok(effect(brazil, 'reskilling', displacedShare) < 0);
  });

  test('faster AI and cheaper compute bring the takeover forward', () => {
    const date = (macro) => takeoverDate([run(brazil, { macro: { ...TREND.macro, ...macro } })], 'overall');
    assert.ok(date({ aiVelocity: 1.5 }) < date({}));
    assert.ok(date({ computeCost: 50 }) < date({}));
  });

  test('affected jobs split into reskilled and displaced, and add up over places and sectors', () => {
    const group = world.children.map((node) => run(node, { policies: { ...NO_POLICY, reskilling: 60 } }));
    const total = impactAt(group, 'overall', 2035);
    near(total.reskilledJobs + total.displacedJobs, total.affectedJobs, 0.001);
    near(SECTOR_IDS.reduce((sum, id) => sum + impactAt(group, id, 2035).affectedJobs, 0), total.affectedJobs, 0.01);
  });

  test('places without employment data report no job counts', () => {
    const node = world.children.find(({ indicators }) => !indicators.employmentThousands);
    assert.equal(impactAt([run(node)], 'overall', 2030).displacedJobs, null);
    assert.ok(impactAt([run(node)], 'overall', 2030).productivityGain > 0);
  });
});

describe('dataset import', () => {
  const state = brazil.children.find(({ id }) => id === 'BR-SP');
  const { children: _, ...city } = state;
  const municipality = { ...city, level: 'municipality', id: 'BR-SP-3550308', name: 'São Paulo, "SP"' };
  const dataset = {
    ...world,
    children: [{ ...brazil, children: [{ ...state, children: [municipality] }] }, find('USA')],
  };

  const rowsOf = (node, parentId = '') => {
    const row = (indicator, field, sector, value, provenance) =>
      ({ level: node.level, id: node.id, parentId, isoNumeric: node.isoNumeric ?? '', macroRegion: node.macroRegion ?? '',
        name: node.name, indicator, field, sector, value, ...provenance });
    const signal = (indicator, sector, value, provenance) =>
      Object.entries(value).map(([field, number]) => row(indicator, field, sector, number, provenance));
    return [
      ...Object.entries(node.indicators).flatMap(([name, datum]) => {
        if (!datum) return [];
        if (name !== 'workforceShare') return [row(name, '', '', datum.value, datum.provenance)];
        return SECTOR_IDS.map((id) => row(name, '', id, datum.value[id], datum.provenance));
      }),
      ...signal('adoption', '', node.adoption.value, node.adoption.provenance),
      ...SECTOR_IDS.flatMap((id) => signal('sectorAdoption', id, node.sectorAdoption.value[id], node.sectorAdoption.provenance)),
      ...(node.children ?? []).flatMap((child) => rowsOf(child, node.id)),
    ];
  };
  const quote = (value) => `"${String(value).replaceAll('"', '""')}"`;
  const csvOf = (rows, columns = CSV_COLUMNS) =>
    [columns, ...rows.map((row) => columns.map((column) => row[column]))].map((cells) => cells.map(quote).join(',')).join('\r\n');
  const rows = () => dataset.children.flatMap((node) => rowsOf(node));
  const errors = (result) => (assert.equal(result.ok, false), result.errors.join('\n'));

  test('JSON and CSV produce the same hierarchy, down to a municipality that can be simulated', () => {
    assert.deepEqual(parseJsonDataset(JSON.stringify(dataset)), { ok: true, data: dataset });
    // Reversed, so that children come before their parents.
    const csv = parseCsvDataset(`\uFEFF${csvOf(rows())}\r\n`, world.sources);
    assert.deepEqual(csv, { ok: true, data: dataset });
    assert.ok(parseCsvDataset(csvOf(rows().reverse()), world.sources).ok);
    assert.ok(takeoverDate([run(csv.data.children[0].children[0].children[0])], 'overall') > 2026);
  });

  test('JSON: rejects unknown fields, bad values, duplicates, unknown sources and broken syntax', () => {
    const reject = (change, pattern) => {
      const copy = structuredClone(dataset);
      change(copy);
      assert.match(errors(parseJsonDataset(JSON.stringify(copy))), pattern);
    };
    reject((d) => (d.children[0].extra = 1), /extra/);
    reject((d) => (d.children[0].adoption.value.adoptionPercent = 101), /BRA: adoption\.value\.adoptionPercent/);
    reject((d) => (d.children[0].indicators.workforceShare.value.finance = 95), /at most 100/);
    reject((d) => delete d.children[0].indicators.aiReadiness.provenance, /provenance/);
    reject((d) => (d.children[0].adoption.provenance.sourceId = 'rumour'), /Unknown source rumour/);
    reject((d) => (d.children[0].isEstimated = true), /isEstimated/);
    reject((d) => (d.children[1] = structuredClone(d.children[0])), /Duplicate code BRA/);
    reject((d) => (d.children[0].children[0].children[0].id = 'BR-RJ-3304557'), /not inside BR-SP/);
    assert.match(errors(parseJsonDataset('{')), /Invalid JSON/);
  });

  test('CSV: errors name the row, and empty cells are not read as zero', () => {
    const change = (index, cells) => {
      const table = rows();
      table[index] = { ...table[index], ...cells };
      return errors(parseCsvDataset(csvOf(table), world.sources));
    };
    assert.match(change(0, { value: '' }), /Row 2: value ""/);
    assert.match(change(0, { value: 'high' }), /Row 2: value "high"/);
    assert.match(change(0, { level: 'planet' }), /Row 2: level/);
    assert.match(change(0, { indicator: 'mood' }), /Row 2: unknown indicator/);
    assert.match(change(0, { sourceId: 'rumour' }), /Unknown source rumour/);
    assert.match(change(1, { name: 'Brasil' }), /Row 3: BRA is described differently/);
    assert.match(change(2, { year: 1999 }), /different source, year/);
    assert.match(errors(parseCsvDataset(csvOf([...rows(), rows()[0]]), world.sources)), /already given/);
    assert.match(errors(parseCsvDataset(csvOf(rowsOf(state, 'XXX')), world.sources)), /BR-SP: no country with id "XXX"/);
    assert.match(errors(parseCsvDataset(csvOf(rows(), CSV_COLUMNS.slice(1)), world.sources)), /Missing column "level"/);
    assert.match(errors(parseCsvDataset('"open', world.sources)), /quote/);
  });
});

describe('technical note', () => {
  const input = {
    scope: 'Brazil', filter: 'finance', year: 2032, scenarioLabel: TREND.label, sources: world.sources,
    dataRetrieved: DATA_RETRIEVED, generatedAt: new Date('2026-01-02T03:04:05Z'),
    places: [brazil, ...brazil.children].map((node) => ({
      id: node.id, name: node.name, level: node.level, node, scenario: TREND, group: [run(node)],
    })),
  };

  test('JSON: every record names a described source, and values match the engine', () => {
    const note = JSON.parse(buildJsonNote(input));
    assert.equal(new Set(note.records.map(({ placeId }) => placeId)).size, 28);
    for (const { provenance, metric } of note.records) {
      assert.ok(note.sources[provenance.sourceId], metric);
      assert.ok(provenance.year && provenance.method && provenance.confidence, metric);
    }
    const adoption = note.records.find(({ metric, placeId }) => metric === 'AI adoption' && placeId === 'BRA');
    near(adoption.value, adoptionAt([run(brazil)], 'finance', 2032), 0.001);
    assert.equal(adoption.provenance.sourceId, SIMULATION_PROVENANCE.sourceId);
  });

  test('CSV: rectangular, readable back, with the same records as the JSON', () => {
    const [header, ...rows] = readCsv(buildCsvNote(input));
    assert.ok(rows.every((row) => row.length === header.length));
    assert.equal(rows.length, JSON.parse(buildJsonNote(input)).records.length);
    assert.ok(rows.every((row) => row[header.indexOf('source_url')].startsWith('https://')));
  });

  test('CSV: text that a spreadsheet would run as a formula is neutralised, negative numbers are kept', () => {
    const [[formula, negative]] = readCsv(toCsv([['=1+1', -2.5]]));
    assert.ok(!formula.startsWith('='));
    assert.equal(negative, '-2.5');
  });
});
