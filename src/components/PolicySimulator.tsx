import { RotateCcw } from 'lucide-react';
import { useId } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { TASK_EXPOSURE } from '../data/aiImpactData.ts';
import { SCENARIO_PRESETS } from '../data/scenarios.ts';
import { filterLabel } from '../data/sectors.ts';
import {
  END_YEAR,
  SIMULATION_PROVENANCE,
  START_YEAR,
  YEARS,
  adoptionAt,
  impactAt,
  simulate,
  takeoverDate,
  transitionDate,
  type Simulation,
} from '../engine/govSimulation.ts';
import { SERIES } from '../lib/colors.ts';
import { calendarYear, jobs, percent, yearsUntil } from '../lib/format.ts';
import type { MacroParameters, PolicyLevers, SectorFilter, SimulationScenario } from '../types/govAnalytics.ts';
import AuditSeal from './AuditSeal.tsx';
import StatCard from './StatCard.tsx';
import { TICK, TOOLTIP, legendText } from './chartStyle.tsx';

interface Props {
  simulation: Simulation;
  scenario: SimulationScenario;
  countryName: string;
  hasStates: boolean;
  filter: SectorFilter;
  year: number;
  now: number;
  onMacroChange: (macro: MacroParameters) => void;
  onPoliciesChange: (policies: PolicyLevers) => void;
}

const NO_POLICY: PolicyLevers = { reskilling: 0, infrastructureIncentives: 0, laborRegulation: 0 };
const NEUTRAL_MACRO = SCENARIO_PRESETS[0]!.macro;

const LEVERS: { id: keyof PolicyLevers; label: string; effect: string }[] = [
  { id: 'reskilling', label: 'Professional reskilling', effect: 'Moves affected workers into new jobs and shortens their adjustment.' },
  { id: 'infrastructureIncentives', label: 'AI infrastructure incentives', effect: 'Speeds up adoption, most where AI preparedness is low.' },
  { id: 'laborRegulation', label: 'Labor regulation', effect: 'Protects some jobs and slows adoption, which also delays productivity.' },
];

function Slider(props: { label: string; hint: string; value: number; display: string; min: number; max: number; step: number; onChange: (value: number) => void }) {
  const id = useId();
  const { label, hint, value, display, min, max, step, onChange } = props;
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className="font-mono">{display}</output>
      </div>
      <input
        id={id}
        type="range"
        aria-describedby={`${id}-hint`}
        aria-valuetext={display}
        {...{ value, min, max, step }}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-5 w-full accent-cyan-500"
      />
      <p id={`${id}-hint`} className="text-xs text-zinc-400">{hint}</p>
    </div>
  );
}

export default function PolicySimulator(props: Props) {
  const { simulation, scenario, countryName, hasStates, filter, year, now, onMacroChange, onPoliciesChange } = props;
  const { macro, policies } = scenario;
  const { node } = simulation;
  const { governmentEffectiveness } = node.indicators;

  const withPolicy = [simulation];
  const without = [simulate(node, { macro, policies: NO_POLICY }, TASK_EXPOSURE)];
  const impact = impactAt(withPolicy, filter, year);
  const reference = impactAt(without, filter, year);
  const transition = transitionDate(withPolicy, filter);

  // Without employment data there are no job counts, so the curve falls back to adoption.
  const showsJobs = simulation.jobs !== null;
  const read = (group: Simulation[], y: number) => (showsJobs ? impactAt(group, filter, y).displacedJobs! : adoptionAt(group, filter, y));
  const curve = YEARS.map((y) => ({ year: y, policy: read(withPolicy, y), none: read(without, y) }));
  const display = showsJobs ? jobs : (value: number) => percent(value);

  const cards = [
    { label: 'Workforce transition ends in', value: yearsUntil(transition, now), note: `${calendarYear(transition)}; ${yearsUntil(transitionDate(without, filter), now)} with no policy` },
    { label: 'Time for AI takeover', value: yearsUntil(takeoverDate(withPolicy, filter), now), note: `${calendarYear(takeoverDate(withPolicy, filter))}; ${yearsUntil(takeoverDate(without, filter), now)} with no policy` },
    { label: `Jobs displaced, ${year}`, value: jobs(impact.displacedJobs), note: `${jobs(reference.displacedJobs)} with no policy` },
    { label: `Productivity gain, ${year}`, value: percent(impact.productivityGain, 2), note: `${percent(reference.productivityGain, 2)} with no policy` },
  ];

  return (
    <>
      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded border border-line bg-line">
        {cards.map((card) => (
          <StatCard key={card.label} {...card} provenance={card.value === 'No data' ? null : SIMULATION_PROVENANCE} />
        ))}
      </dl>

      <section className="mt-5">
        <header className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">Public policy levers</h3>
            <p className="text-xs text-zinc-400">
              Apply to {countryName}
              {hasStates && ' and its states'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onPoliciesChange(NO_POLICY)}
            className="flex items-center gap-1 rounded border border-line px-2 py-1 text-xs whitespace-nowrap hover:bg-zinc-800"
          >
            <RotateCcw className="size-3" aria-hidden /> No policy
          </button>
        </header>
        <div className="mt-3 grid gap-4">
          {LEVERS.map(({ id, label, effect }) => (
            <Slider
              key={id}
              label={label}
              hint={effect}
              value={policies[id]}
              display={`${policies[id]}%`}
              min={0}
              max={100}
              step={5}
              onChange={(value) => onPoliciesChange({ ...policies, [id]: value })}
            />
          ))}
        </div>
        <p className="mt-3 flex items-start gap-1 text-xs text-zinc-400">
          <span className="flex-1">
            Policies reach {governmentEffectiveness.value.toFixed(0)}% of their full effect here, in line with the government effectiveness
            score.
          </span>
          <AuditSeal label="government effectiveness" provenance={governmentEffectiveness.provenance} />
        </p>
      </section>

      <section className="mt-5">
        <h3 className="text-sm font-semibold">
          {showsJobs ? 'Jobs displaced' : 'AI adoption'}: {filterLabel(filter)}
        </h3>
        <div className="mt-2 h-56">
          <ResponsiveContainer>
            <LineChart data={curve} margin={{ top: 18, right: 12, bottom: 0, left: -8 }}>
              <CartesianGrid stroke="#27272a" vertical={false} />
              <XAxis dataKey="year" type="number" domain={[START_YEAR, END_YEAR]} ticks={[2026, 2030, 2035, 2040]} tick={TICK} stroke="#3f3f46" />
              <YAxis tick={TICK} axisLine={false} tickLine={false} tickFormatter={display} />
              <Tooltip {...TOOLTIP} formatter={(value) => display(Number(value))} cursor={{ stroke: '#71717a' }} />
              <Legend formatter={legendText} />
              <ReferenceLine x={year} stroke="#71717a" label={{ value: year, position: 'top', ...TICK }} />
              <Line name="No policy" dataKey="none" stroke={SERIES.reference} strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line name="With these policies" dataKey="policy" stroke={SERIES.current} strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="mt-5">
        <header className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">Global conditions</h3>
            <p className="text-xs text-zinc-400">Apply to every country</p>
          </div>
          <button
            type="button"
            onClick={() => onMacroChange(NEUTRAL_MACRO)}
            className="flex items-center gap-1 rounded border border-line px-2 py-1 text-xs whitespace-nowrap hover:bg-zinc-800"
          >
            <RotateCcw className="size-3" aria-hidden /> Observed trend
          </button>
        </header>
        <div className="mt-3 grid gap-4">
          <Slider
            label="Speed of AI" hint="1x keeps the pace measured in 2025-2026." display={`${macro.aiVelocity.toFixed(2)}x`}
            value={macro.aiVelocity} min={0.5} max={2} step={0.05}
            onChange={(aiVelocity) => onMacroChange({ ...macro, aiVelocity })}
          />
          <Slider
            label="Cost of compute" hint="100% is today's cost. Cheaper compute speeds up adoption." display={`${macro.computeCost}%`}
            value={macro.computeCost} min={20} max={200} step={10}
            onChange={(computeCost) => onMacroChange({ ...macro, computeCost })}
          />
        </div>
      </section>

      <p className="mt-5 border-t border-line pt-3 text-xs text-zinc-400">
        The size of each policy effect is an assumption of this model, not an empirical result. Use it to compare options, not to set
        targets. Jobs are full-time equivalents of tasks that AI takes over, and exclude robots.
      </p>
    </>
  );
}
