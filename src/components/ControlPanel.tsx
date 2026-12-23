import { ChevronDown, ChevronUp, Download, Globe } from 'lucide-react';
import { useId, useState } from 'react';
import { SCENARIO_PRESETS } from '../data/scenarios.ts';
import { SECTORS } from '../data/sectors.ts';
import {
  END_YEAR,
  SIMULATION_PROVENANCE,
  START_YEAR,
  TAKEOVER_THRESHOLD,
  adoptionAt,
  impactAt,
  takeoverDate,
  type Simulation,
} from '../engine/govSimulation.ts';
import { calendarYear, jobs, percent, yearsUntil } from '../lib/format.ts';
import type { Provenance, SectorFilter } from '../types/govAnalytics.ts';
import AuditSeal from './AuditSeal.tsx';
import StatCard from './StatCard.tsx';

/** The place the headline is about: the world, a country or a state. */
export interface Subject {
  name: string;
  group: Simulation[];
  /** The same place with AI spreading slower and faster. */
  slower: Simulation[];
  faster: Simulation[];
}

interface Props {
  subject: Subject;
  /** Places on the map, for the count above 50%. */
  places: Simulation[];
  scenarioId: string;
  filter: SectorFilter;
  year: number;
  now: number;
  onScenarioChange: (id: string) => void;
  onFilterChange: (filter: SectorFilter) => void;
  onYearChange: (year: number) => void;
  /** Resolves to false when the file could not be saved. */
  onExport: (format: 'json' | 'csv') => Promise<boolean>;
}

const OBSERVED: Provenance = { sourceId: 'microsoft-ai-diffusion', year: 2026, method: 'modelled', confidence: 'medium' };
const SURVEY: Provenance = { sourceId: 'ai-researchers-survey', year: 2023, method: 'measured', confidence: 'medium' };
const EXPOSURE: Provenance = { sourceId: 'aei-exposure', year: 2025, method: 'measured', confidence: 'medium' };

const FILTERS: { id: SectorFilter; label: string; title: string }[] = [
  { id: 'overall', label: 'All', title: 'All sectors, weighted by jobs' },
  ...SECTORS.map(({ id, short, label, isic }) => ({ id, label: short, title: `${label} (ISIC/CNAE ${isic})` })),
];
const DIMENSIONS = [...new Set(SCENARIO_PRESETS.map(({ dimension }) => dimension))];

export default function ControlPanel(props: Props) {
  const { subject, places, scenarioId, filter, year, now, onScenarioChange, onFilterChange, onYearChange, onExport } = props;
  const [expanded, setExpanded] = useState(() => window.innerWidth >= 1024);
  const [exportFailed, setExportFailed] = useState(false);
  const id = useId();

  const takeover = takeoverDate(subject.group, filter);
  const impact = impactAt(subject.group, filter, year);
  const simulated = [SIMULATION_PROVENANCE, OBSERVED];

  return (
    <section aria-label="Atlas controls" className="min-h-0 overflow-y-auto rounded-md border border-line bg-panel p-4">
      <header className="flex items-start gap-2">
        <Globe className="mt-0.5 size-5 shrink-0 text-cyan-400" aria-hidden />
        <h1 className="flex-1 font-mono text-base font-semibold">AI Global Impact Atlas</h1>
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          aria-controls={`${id}-details`}
          aria-label={expanded ? 'Collapse panel' : 'Expand panel'}
          className="-m-1 rounded p-1 text-zinc-400 hover:text-zinc-100"
        >
          {expanded ? <ChevronUp className="size-5" /> : <ChevronDown className="size-5" />}
        </button>
      </header>

      <div className="mt-3 border-l-2 border-[#ff2d55] pl-3">
        <h2 className="label flex items-center justify-between text-zinc-300">
          Time for AI takeover
          <AuditSeal label="time for AI takeover" provenance={simulated} />
        </h2>
        <p className="mt-1 font-mono text-3xl leading-none font-semibold">{yearsUntil(takeover, now)}</p>
        <p className="mt-1.5 text-sm text-zinc-300">
          {subject.name}, around {calendarYear(takeover)}
        </p>
        <p className="mt-1 text-xs text-zinc-400">
          When AI use passes {TAKEOVER_THRESHOLD}% in this scenario. If AI spreads a quarter faster or slower:{' '}
          {calendarYear(takeoverDate(subject.faster, filter))} to {calendarYear(takeoverDate(subject.slower, filter))}.
        </p>
      </div>

      <div className="mt-3">
        <div className="flex items-baseline justify-between">
          <label htmlFor={`${id}-year`} className="label">Timeline</label>
          <output htmlFor={`${id}-year`} className="font-mono text-xl font-semibold">{year}</output>
        </div>
        <input
          id={`${id}-year`}
          type="range"
          min={START_YEAR}
          max={END_YEAR}
          value={year}
          onChange={(event) => onYearChange(Number(event.target.value))}
          className="h-5 w-full accent-cyan-500"
        />
        <div className="flex justify-between font-mono text-[11px] text-zinc-400">
          <span>{START_YEAR}</span>
          <span>{END_YEAR}</span>
        </div>
      </div>

      <div id={`${id}-details`} hidden={!expanded}>
        <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded border border-line bg-line">
          <StatCard label="AI adoption" value={percent(adoptionAt(subject.group, filter, year))} provenance={simulated} />
          <StatCard
            label="Places above 50%"
            value={`${places.filter((item) => adoptionAt([item], filter, year) >= 50).length} of ${places.length}`}
            provenance={simulated}
          />
          <StatCard label="Jobs displaced" value={jobs(impact.displacedJobs)} provenance={impact.displacedJobs === null ? null : [SIMULATION_PROVENANCE, EXPOSURE]} />
          <StatCard label="Productivity gain" value={percent(impact.productivityGain, 1)} provenance={[SIMULATION_PROVENANCE, EXPOSURE]} />
        </dl>

        <fieldset className="mt-3">
          <legend className="label">Sector</legend>
          <div className="mt-1 grid grid-cols-3 gap-1">
            {FILTERS.map(({ id: value, label, title }) => (
              <button
                key={value}
                type="button"
                title={title}
                aria-pressed={filter === value}
                onClick={() => onFilterChange(value)}
                className="rounded border border-transparent px-2 py-1 text-sm text-zinc-300 hover:bg-zinc-800 aria-pressed:border-cyan-700 aria-pressed:bg-cyan-950 aria-pressed:text-white"
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        <label htmlFor={`${id}-scenario`} className="label mt-3 block">Scenario</label>
        <select
          id={`${id}-scenario`}
          value={scenarioId}
          onChange={(event) => onScenarioChange(event.target.value)}
          className="mt-1 w-full rounded border border-line bg-canvas px-2 py-1.5 text-sm"
        >
          {scenarioId === 'custom' && <option value="custom">Custom</option>}
          {DIMENSIONS.map((dimension) => (
            <optgroup key={dimension} label={dimension}>
              {SCENARIO_PRESETS.filter((preset) => preset.dimension === dimension).map(({ id: value, label }) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </optgroup>
          ))}
        </select>
        <p className="mt-1 text-xs text-zinc-400">
          {SCENARIO_PRESETS.find((preset) => preset.id === scenarioId)?.description ?? 'Set with the sliders in the policy simulator.'}
        </p>

        <div className="mt-3 flex items-center gap-2">
          <Download className="size-4 text-zinc-400" aria-hidden />
          <span className="flex-1 text-sm">Export technical note</span>
          {(['json', 'csv'] as const).map((format) => (
            <button
              key={format}
              type="button"
              aria-label={`Export technical note as ${format.toUpperCase()}`}
              onClick={async () => setExportFailed(!(await onExport(format)))}
              className="rounded border border-line px-2 py-1 font-mono text-xs hover:bg-zinc-800"
            >
              {format.toUpperCase()}
            </button>
          ))}
        </div>
        <p role="status" className="text-xs text-zinc-400">
          {exportFailed && 'The file could not be saved here. Open the Atlas in a browser and try again.'}
        </p>

        <p className="mt-3 flex items-start gap-1 border-t border-line pt-2 text-xs text-zinc-400">
          <span className="flex-1">
            High AI use is not the same as AI replacing people. In a survey of AI researchers, 50% odds of AI beating humans at every
            task fall in 2047, and of all jobs being automatable in 2116.
          </span>
          <AuditSeal label="AI researcher survey" provenance={SURVEY} />
        </p>
      </div>
    </section>
  );
}
