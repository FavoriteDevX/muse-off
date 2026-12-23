import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import ControlPanel, { type Subject } from './components/ControlPanel.tsx';
import CountrySearch from './components/CountrySearch.tsx';
import RiskLegend from './components/RiskLegend.tsx';
import ScopeSelector from './components/ScopeSelector.tsx';
import WorldMap, { type MapFocus } from './components/WorldMap.tsx';
import { DATA_RETRIEVED, TASK_EXPOSURE, world } from './data/aiImpactData.ts';
import { SCENARIO_PRESETS } from './data/scenarios.ts';
import { START_YEAR, decimalYear, simulate } from './engine/govSimulation.ts';
import { downloadText } from './lib/download.ts';
import { buildCsvNote, buildJsonNote, type NoteInput } from './lib/technicalNote.ts';
import type {
  CountryNode,
  MacroParameters,
  PolicyLevers,
  SectorFilter,
  SimulationScenario,
  TerritoryNode,
} from './types/govAnalytics.ts';

// Recharts is only needed once a place is opened.
const TerritoryDrawer = lazy(() => import('./components/TerritoryDrawer.tsx'));

/** Country shown when switching to the national view with nothing selected: the one with state data. */
const DEFAULT_COUNTRY = 'BRA';
const NOW = decimalYear(new Date());

const nodes = new Map<string, TerritoryNode>();
/** The country each place belongs to, because national policies also apply to its states. */
const countryOf = new Map<string, CountryNode>();
for (const country of world.children) {
  for (const node of [country, ...country.children, ...country.children.flatMap((state) => state.children)]) {
    nodes.set(node.id, node);
    countryOf.set(node.id, country);
  }
}

export default function App() {
  const [preset, setPreset] = useState<{ id: string } & SimulationScenario>(SCENARIO_PRESETS[0]!);
  /** Policy levers changed by the user, by country. */
  const [policyByCountry, setPolicyByCountry] = useState<Record<string, PolicyLevers>>({});
  const [filter, setFilter] = useState<SectorFilter>('overall');
  const [year, setYear] = useState(START_YEAR + 6);
  const [scopeId, setScopeId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focus, setFocus] = useState<MapFocus | null>(null);

  const scenarioFor = useCallback(
    (node: TerritoryNode): SimulationScenario => ({
      macro: preset.macro,
      policies: policyByCountry[countryOf.get(node.id)!.id] ?? preset.policies,
    }),
    [preset, policyByCountry],
  );
  const run = useCallback((node: TerritoryNode) => simulate(node, scenarioFor(node), TASK_EXPOSURE), [scenarioFor]);

  const countries = useMemo(() => world.children.map(run), [run]);
  const states = useMemo(() => world.children.flatMap(({ children }) => children.map(run)), [run]);
  const everyPlace = useMemo(() => [...countries, ...states], [countries, states]);
  const scopeStates = useMemo(
    () => (scopeId ? states.filter(({ node }) => countryOf.get(node.id)!.id === scopeId) : []),
    [states, scopeId],
  );
  const onMap = useMemo(() => [...countries, ...scopeStates], [countries, scopeStates]);

  const scope = scopeId ? (nodes.get(scopeId) as CountryNode) : undefined;
  const selected = selectedId ? nodes.get(selectedId) : undefined;
  const subjectNode = selected ?? scope;

  const subject = useMemo((): Subject => {
    const group = subjectNode ? [run(subjectNode)] : countries;
    const atPace = (pace: number) =>
      group.map(({ node }) => {
        const { macro, policies } = scenarioFor(node);
        return simulate(node, { macro: { ...macro, aiVelocity: macro.aiVelocity * pace }, policies }, TASK_EXPOSURE);
      });
    return { name: subjectNode?.name ?? world.name, group, slower: atPace(0.75), faster: atPace(1.25) };
  }, [subjectNode, countries, run, scenarioFor]);

  const showGlobal = useCallback(() => {
    setScopeId(null);
    setSelectedId(null);
    setFocus({ node: null, zoomIn: false });
  }, []);
  const showNational = useCallback((countryId: string) => {
    setScopeId(countryId);
    setSelectedId(countryId);
    setFocus({ node: nodes.get(countryId)!, zoomIn: true });
  }, []);

  /** Opens a place. The scope follows: a state needs its country, and the national view moves between countries. */
  const open = useCallback(
    (id: string, zoomIn: boolean) => {
      const node = nodes.get(id)!;
      const country = countryOf.get(id)!;
      if (node.level !== 'country' || scopeId) setScopeId(country.id);
      setSelectedId(id);
      setFocus({ node, zoomIn });
    },
    [scopeId],
  );
  const openFromMap = useCallback((id: string) => open(id, false), [open]);
  const close = useCallback(() => setSelectedId(null), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  const changeScenario = (id: string) => {
    const next = SCENARIO_PRESETS.find((item) => item.id === id);
    if (!next) return;
    setPreset(next);
    setPolicyByCountry({});
  };
  const changeMacro = (macro: MacroParameters) => setPreset({ id: 'custom', macro, policies: preset.policies });
  const changePolicies = (countryId: string, policies: PolicyLevers) =>
    setPolicyByCountry({ ...policyByCountry, [countryId]: policies });

  const presetLabel = SCENARIO_PRESETS.find(({ id }) => id === preset.id)?.label ?? 'Custom';
  const isCustomized = (countryId: string) => countryId in policyByCountry;

  const exportNote = (format: 'json' | 'csv') => {
    const listed = scope ? [run(scope), ...scopeStates] : countries;
    const customized = listed.some(({ node }) => isCustomized(countryOf.get(node.id)!.id));
    const places: NoteInput['places'] = listed.map((item) => ({
      id: item.node.id,
      name: item.node.name,
      level: item.node.level,
      group: [item],
      node: item.node,
      scenario: scenarioFor(item.node),
    }));
    if (!scope) places.unshift({ id: world.id, name: world.name, level: 'global', group: countries, scenario: preset });
    const input: NoteInput = {
      scope: scope?.name ?? world.name,
      filter,
      year,
      scenarioLabel: customized ? `${presetLabel}, custom policies` : presetLabel,
      places,
      sources: world.sources,
      dataRetrieved: DATA_RETRIEVED,
      generatedAt: new Date(),
    };
    const name = `atlas-technical-note-${(scope?.id ?? 'world').toLowerCase()}-${filter}-${year}`;
    return format === 'json'
      ? downloadText(`${name}.json`, 'application/json', buildJsonNote(input))
      : downloadText(`${name}.csv`, 'text/csv;charset=utf-8', buildCsvNote(input));
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-canvas supports-[height:100dvh]:h-dvh">
      {/* On wide screens the map is laid out beside the panels, so no continent starts hidden behind one. */}
      <div className={`absolute inset-0 lg:left-[340px] ${selected ? 'lg:right-[420px]' : ''}`}>
        <WorldMap
          simulations={onMap}
          scopeId={scopeId}
          filter={filter}
          year={year}
          selectedId={selectedId}
          focus={focus}
          onSelect={openFromMap}
        />
        <div className="absolute inset-x-4 top-4 z-10 flex flex-col gap-2 lg:flex-row">
          <ScopeSelector
            scope={scope}
            selected={selected}
            onGlobal={showGlobal}
            onNational={() => showNational(scopeId ?? selectedId ?? DEFAULT_COUNTRY)}
          />
          <CountrySearch simulations={everyPlace} filter={filter} year={year} onSelect={(id) => open(id, true)} />
        </div>
      </div>
      <div className="pointer-events-none absolute top-28 bottom-4 left-4 flex w-[calc(100%-2rem)] max-w-80 flex-col justify-between gap-3 *:pointer-events-auto lg:top-4">
        <ControlPanel
          subject={subject}
          places={scopeStates.length ? scopeStates : countries}
          scenarioId={preset.id}
          filter={filter}
          year={year}
          now={NOW}
          onScenarioChange={changeScenario}
          onFilterChange={setFilter}
          onYearChange={setYear}
          onExport={exportNote}
        />
        <RiskLegend />
      </div>
      {selected && (
        <Suspense fallback={null}>
          <TerritoryDrawer
            node={selected}
            country={countryOf.get(selected.id)!}
            simulation={subject.group[0]!}
            comparison={selected.level === 'country' ? { label: 'World', group: countries } : { label: scope!.name, group: [run(scope!)] }}
            subdivisions={states.filter(({ node }) => selected.level === 'country' && countryOf.get(node.id) === selected)}
            scenario={scenarioFor(selected)}
            scenarioLabel={isCustomized(countryOf.get(selected.id)!.id) ? `${presetLabel}, custom policies` : presetLabel}
            isNational={!!scope}
            filter={filter}
            year={year}
            now={NOW}
            onSelect={(id) => open(id, true)}
            onShowNational={showNational}
            onMacroChange={changeMacro}
            onPoliciesChange={(policies) => changePolicies(countryOf.get(selected.id)!.id, policies)}
            onClose={close}
          />
        </Suspense>
      )}
    </main>
  );
}
