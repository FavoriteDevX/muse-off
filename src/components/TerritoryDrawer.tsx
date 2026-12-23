import { Info, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { filterLabel } from '../data/sectors.ts';
import { adoptionAt, type Simulation } from '../engine/govSimulation.ts';
import { riskBand, riskColor } from '../lib/colors.ts';
import { percent } from '../lib/format.ts';
import type { CountryNode, MacroParameters, PolicyLevers, SectorFilter, SimulationScenario, TerritoryNode } from '../types/govAnalytics.ts';
import PolicySimulator from './PolicySimulator.tsx';
import TerritoryOverview from './TerritoryOverview.tsx';

interface Props {
  node: TerritoryNode;
  /** The country the place belongs to, or the place itself. */
  country: CountryNode;
  simulation: Simulation;
  comparison: { label: string; group: Simulation[] };
  subdivisions: Simulation[];
  scenario: SimulationScenario;
  scenarioLabel: string;
  isNational: boolean;
  filter: SectorFilter;
  year: number;
  now: number;
  onSelect: (id: string) => void;
  onShowNational: (countryId: string) => void;
  onMacroChange: (macro: MacroParameters) => void;
  onPoliciesChange: (policies: PolicyLevers) => void;
  onClose: () => void;
}

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'policy', label: 'Public policy simulator' },
] as const;

export default function TerritoryDrawer(props: Props) {
  const { node, country, simulation, scenario, scenarioLabel, filter, year, now, onMacroChange, onPoliciesChange, onClose } = props;
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('overview');
  const drawer = useRef<HTMLElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => closeButton.current?.focus(), []);
  useEffect(() => {
    // Assigned, because scrollTo() returns a promise in recent browsers and an effect must not return one.
    if (drawer.current) drawer.current.scrollTop = 0;
  }, [node.id, tab]);

  const adoption = adoptionAt([simulation], filter, year);
  const switchTab = (event: React.KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const next = tab === 'overview' ? 'policy' : 'overview';
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <aside
      ref={drawer}
      aria-label={`${node.name} details`}
      className="absolute inset-y-0 right-0 z-20 w-full overflow-y-auto border-l border-line bg-panel px-5 pb-5 transition-transform duration-200 sm:w-[420px] starting:translate-x-full"
    >
      <div className="sticky top-0 z-10 -mx-5 border-b border-line bg-panel px-5 pt-4">
        <header className="flex items-start justify-between">
          <div>
            <p className="label">
              {node.level === 'country' ? node.macroRegion : country.name} / {node.id}
            </p>
            <h2 className="text-xl font-semibold">{node.name}</h2>
          </div>
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="size-5" />
          </button>
        </header>
        <div role="tablist" aria-label="Details" className="mt-2 flex gap-5" onKeyDown={switchTab}>
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              id={`tab-${id}`}
              type="button"
              role="tab"
              aria-selected={tab === id}
              aria-controls="drawer-panel"
              tabIndex={tab === id ? 0 : -1}
              onClick={() => setTab(id)}
              className="border-b-2 border-transparent pb-2 text-sm text-zinc-400 -outline-offset-2 hover:text-zinc-100 aria-selected:border-cyan-400 aria-selected:text-zinc-100"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div id="drawer-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {node.isEstimated && (
          <p className="mt-4 flex gap-2 rounded border border-line px-2.5 py-2 text-xs text-zinc-400">
            <Info className="size-4 shrink-0" aria-hidden />
            {node.level === 'country'
              ? 'No source publishes AI use for this country. It is estimated from income and region.'
              : 'No source publishes AI use by state. It is estimated from the national level and the state\'s income.'}
          </p>
        )}

        <div className="mt-4 flex items-center gap-3">
          <span className="h-14 w-1.5 rounded-sm" style={{ background: riskColor(adoption) }} />
          <div>
            <p className="flex items-baseline gap-2">
              <span className="font-mono text-4xl leading-none font-semibold">{percent(adoption)}</span>
              <span>{riskBand(adoption)}</span>
            </p>
            <p className="mt-1 text-sm text-zinc-400">
              AI adoption, {filterLabel(filter)}, {year}. Scenario: {scenarioLabel}
            </p>
          </div>
        </div>

        {tab === 'overview' ? (
          <TerritoryOverview {...props} />
        ) : (
          <PolicySimulator
            {...{ simulation, scenario, filter, year, now, onMacroChange, onPoliciesChange }}
            countryName={country.name}
            hasStates={country.children.length > 0}
          />
        )}
      </div>
    </aside>
  );
}
