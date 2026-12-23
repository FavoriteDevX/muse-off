import {
  CartesianGrid, Legend, Line, LineChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ReferenceLine,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { INDICATORS } from '../data/indicators.ts';
import { SECTORS, filterLabel } from '../data/sectors.ts';
import {
  END_YEAR, SIMULATION_PROVENANCE, START_YEAR, YEARS, adoptionAt, impactAt, takeoverDate, type Simulation,
} from '../engine/govSimulation.ts';
import { SERIES, riskColor } from '../lib/colors.ts';
import { calendarYear, jobs, percent, yearsUntil } from '../lib/format.ts';
import type { SectorFilter } from '../types/govAnalytics.ts';
import SectorPathways from './SectorPathways.tsx';
import StatCard from './StatCard.tsx';
import { TICK, TOOLTIP, legendText } from './chartStyle.tsx';

interface Props {
  simulation: Simulation;
  comparison: { label: string; group: Simulation[] };
  subdivisions: Simulation[];
  isNational: boolean;
  filter: SectorFilter;
  year: number;
  now: number;
  onSelect: (id: string) => void;
  onShowNational: (countryId: string) => void;
}

const DIMENSIONS = [...new Set(INDICATORS.map(({ dimension }) => dimension))];

export default function TerritoryOverview(props: Props) {
  const { simulation, comparison, subdivisions, isNational, filter, year, now, onSelect, onShowNational } = props;
  const { node } = simulation;
  const group = [simulation];
  const takeover = takeoverDate(group, filter);
  const { displacedJobs } = impactAt(group, filter, year);
  const radar = SECTORS.map(({ id, short }) => ({
    short, now: adoptionAt(group, id, year), horizon: adoptionAt(group, id, END_YEAR),
  }));
  const timeline = YEARS.map((y) => ({
    year: y, place: adoptionAt(group, filter, y), other: adoptionAt(comparison.group, filter, y),
  }));
  const ranked = subdivisions
    .map((item) => ({ item, adoption: adoptionAt([item], filter, year) }))
    .sort((a, b) => b.adoption - a.adoption);

  return (
    <>
      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded border border-line bg-line">
        <StatCard label="Time for AI takeover" value={yearsUntil(takeover, now)} note={`around ${calendarYear(takeover)}`} provenance={[SIMULATION_PROVENANCE, node.adoption.provenance]} />
        <StatCard label={`Jobs displaced, ${year}`} value={jobs(displacedJobs)} note="full-time equivalents" provenance={displacedJobs === null ? null : SIMULATION_PROVENANCE} />
        <StatCard label="AI use today" value={percent(node.adoption.value.adoptionPercent, 1)} note="of working-age people" provenance={node.adoption.provenance} />
        <StatCard label="AI preparedness" value={node.indicators.aiReadiness.value.toFixed(0)} note="out of 100" provenance={node.indicators.aiReadiness.provenance} />
      </dl>

      {/* Remounted per place and sector so the relevant section starts open. */}
      <SectorPathways key={`${node.id}-${filter}`} simulation={simulation} filter={filter} year={year} now={now} />

      {node.level === 'country' && (
        <section className="mt-6">
          <header className="flex items-baseline justify-between">
            <h3 className="text-sm font-semibold">States and regions</h3>
            {ranked.length > 0 && !isNational && (
              <button type="button" onClick={() => onShowNational(node.id)} className="rounded text-xs text-cyan-400 hover:underline">
                Show on map
              </button>
            )}
          </header>
          {ranked.length === 0 ? (
            <p className="mt-1 text-xs text-zinc-400">No state data for this country yet. Brazil is the detailed example.</p>
          ) : (
            <ul className="mt-2 max-h-72 overflow-y-auto border-y border-line text-sm">
              {ranked.map(({ item, adoption }) => (
                <li key={item.node.id} className="border-b border-line last:border-0">
                  <button type="button" onClick={() => onSelect(item.node.id)} className="flex w-full items-center gap-2 py-1.5 pr-2 text-left -outline-offset-2 hover:bg-zinc-900">
                    <span className="h-3.5 w-1 rounded-sm" style={{ background: riskColor(adoption) }} />
                    <span className="flex-1">{item.node.name}</span>
                    <span className="font-mono tabular-nums">{percent(adoption)}</span>
                    <span className="w-12 text-right font-mono text-xs text-zinc-400 tabular-nums">{calendarYear(takeoverDate([item], filter))}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <h3 className="mt-6 text-sm font-semibold">AI adoption by sector</h3>
      <div className="h-64">
        <ResponsiveContainer>
          <RadarChart data={radar} outerRadius="72%">
            <PolarGrid stroke="#27272a" />
            <PolarAngleAxis dataKey="short" tick={TICK} />
            <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
            <Tooltip {...TOOLTIP} formatter={(value) => percent(Number(value))} />
            <Legend formatter={legendText} />
            <Radar name={`${year}`} dataKey="now" stroke={SERIES.current} strokeWidth={2} fill={SERIES.current} fillOpacity={0.3} isAnimationActive={false} />
            {year < END_YEAR && (
              <Radar name={`${END_YEAR}`} dataKey="horizon" stroke={SERIES.horizon} strokeWidth={2} fill="none" isAnimationActive={false} />
            )}
          </RadarChart>
        </ResponsiveContainer>
      </div>

      <h3 className="mt-6 text-sm font-semibold">AI adoption over time: {filterLabel(filter)}</h3>
      <div className="mt-2 h-56">
        <ResponsiveContainer>
          <LineChart data={timeline} margin={{ top: 18, right: 12, bottom: 0, left: -16 }}>
            <CartesianGrid stroke="#27272a" vertical={false} />
            <XAxis dataKey="year" type="number" domain={[START_YEAR, END_YEAR]} ticks={[2026, 2030, 2035, 2040]} tick={TICK} stroke="#3f3f46" />
            <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} unit="%" tick={TICK} axisLine={false} tickLine={false} />
            <Tooltip {...TOOLTIP} formatter={(value) => percent(Number(value))} cursor={{ stroke: '#71717a' }} />
            <Legend formatter={legendText} />
            <ReferenceLine x={year} stroke="#71717a" label={{ value: year, position: 'top', ...TICK }} />
            <Line name={comparison.label} dataKey="other" stroke={SERIES.reference} strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line name={node.name} dataKey="place" stroke={SERIES.current} strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <h3 className="mt-6 text-sm font-semibold">Context</h3>
      {DIMENSIONS.map((dimension) => (
        <section key={dimension} className="mt-3">
          <h4 className="label">{dimension}</h4>
          <dl className="mt-1 grid grid-cols-2 gap-px overflow-hidden rounded border border-line bg-line">
            {INDICATORS.filter((item) => item.dimension === dimension).map(({ id, label, format }) => {
              const datum = node.indicators[id];
              return <StatCard key={id} label={label} value={datum ? format(datum.value) : 'No data'} provenance={datum?.provenance ?? null} />;
            })}
          </dl>
        </section>
      ))}
    </>
  );
}
