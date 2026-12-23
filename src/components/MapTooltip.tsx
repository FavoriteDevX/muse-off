import { filterLabel } from '../data/sectors.ts';
import { adoptionAt, takeoverDate, type Simulation } from '../engine/govSimulation.ts';
import { riskBand, riskColor } from '../lib/colors.ts';
import { calendarYear, percent } from '../lib/format.ts';
import type { SectorFilter } from '../types/govAnalytics.ts';

export interface TooltipTarget {
  name: string;
  simulation?: Simulation;
  x: number;
  y: number;
}

const GAP = 14;

export default function MapTooltip({ target, filter, year }: { target: TooltipTarget; filter: SectorFilter; year: number }) {
  const { name, simulation, x, y } = target;
  const flipX = x > window.innerWidth - 270;
  const flipY = y > window.innerHeight - 200;
  const adoption = simulation && adoptionAt([simulation], filter, year);

  return (
    <div
      role="tooltip"
      className="pointer-events-none fixed z-30 w-60 rounded-md border border-line bg-panel p-3 text-xs shadow-xl"
      style={{
        left: x + (flipX ? -GAP : GAP),
        top: y + (flipY ? -GAP : GAP),
        transform: `translate(${flipX ? '-100%' : '0'}, ${flipY ? '-100%' : '0'})`,
      }}
    >
      <p className="text-sm font-semibold">{name}</p>
      {simulation && adoption !== undefined ? (
        <>
          <p className="mt-1 flex items-center gap-2">
            <span className="h-4 w-1 rounded-sm" style={{ background: riskColor(adoption) }} />
            <span className="font-mono text-lg font-semibold">{percent(adoption)}</span>
            <span className="text-zinc-300">{riskBand(adoption)}</span>
          </p>
          <p className="text-zinc-400">
            {filterLabel(filter)}, {year}
          </p>
          <dl className="mt-2 grid grid-cols-[1fr_auto] gap-y-1 text-zinc-400">
            <dt>AI takeover, around</dt>
            <dd className="font-mono text-zinc-100">{calendarYear(takeoverDate([simulation], filter))}</dd>
            <dt>AI preparedness</dt>
            <dd className="font-mono text-zinc-100">{simulation.node.indicators.aiReadiness.value.toFixed(0)} / 100</dd>
          </dl>
          {simulation.node.isEstimated && <p className="mt-2 text-zinc-400">Estimated data</p>}
        </>
      ) : (
        <p className="mt-1 text-zinc-400">Not covered</p>
      )}
    </div>
  );
}
