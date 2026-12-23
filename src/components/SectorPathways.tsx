import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { OCCUPATIONS } from '../data/aiImpactData.ts';
import { PATHWAYS } from '../data/pathways.ts';
import { SECTORS } from '../data/sectors.ts';
import { adoptionAt, takeoverDate, type Simulation } from '../engine/govSimulation.ts';
import { calendarYear, percent, yearsUntil } from '../lib/format.ts';
import type { SectorFilter, SectorId } from '../types/govAnalytics.ts';
import AuditSeal from './AuditSeal.tsx';

const ALL = SECTORS.map(({ id }) => id);

/** Ways AI could take over work in this place, by sector, with the time each sector has left. */
export default function SectorPathways({ simulation, filter, year, now }: { simulation: Simulation; filter: SectorFilter; year: number; now: number }) {
  const { node } = simulation;
  const [open, setOpen] = useState<SectorId[]>([filter === 'overall' ? 'technology' : filter]);
  const allOpen = open.length === ALL.length;
  const toggle = (id: SectorId) => setOpen(open.includes(id) ? open.filter((other) => other !== id) : [...open, id]);

  return (
    <section className="mt-5">
      <header className="flex items-center gap-2">
        <h3 className="text-sm font-semibold">How AI could take control here</h3>
        <AuditSeal label="sector figures" provenance={[node.sectorAdoption.provenance, node.indicators.workforceShare.provenance]} />
        <button
          type="button"
          onClick={() => setOpen(allOpen ? [] : [...ALL])}
          className="ml-auto rounded text-xs text-cyan-400 hover:underline"
        >
          {allOpen ? 'Collapse all' : 'Expand all'}
        </button>
      </header>
      <div className="mt-2 border-t border-line">
        {SECTORS.map(({ id, label, isic }) => {
          const isOpen = open.includes(id);
          const takeover = takeoverDate([simulation], id);
          return (
            <div key={id} className="border-b border-line">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggle(id)}
                className="flex w-full items-center gap-2 py-2 text-left hover:bg-zinc-900"
              >
                <ChevronRight className={`size-4 shrink-0 text-zinc-400 ${isOpen ? 'rotate-90' : ''}`} />
                <span className="flex-1">
                  <span className="block text-sm">{label}</span>
                  <span className="block text-xs text-zinc-400">
                    ISIC/CNAE {isic}, {percent(node.indicators.workforceShare.value[id], 1)} of jobs
                  </span>
                </span>
                <span className="text-right font-mono text-sm tabular-nums">
                  {percent(adoptionAt([simulation], id, year))} in {year}
                  <span className="block text-xs text-zinc-400">
                    {yearsUntil(takeover, now)} ({calendarYear(takeover)})
                  </span>
                </span>
              </button>
              {isOpen && (
                <ul className="mb-3 ml-6 grid gap-3">
                  {PATHWAYS[id].map(({ title, description, occupation }) => {
                    const { title: job, aiExposurePercent, robotExposureIndex } = OCCUPATIONS[occupation]!;
                    const isRobot = aiExposurePercent === undefined;
                    return (
                      <li key={title} className="text-xs text-zinc-400">
                        <p className="text-sm text-zinc-200">{title}</p>
                        <p>{description}</p>
                        <p className="mt-0.5 flex items-center gap-1 text-zinc-300">
                          <span className="flex-1">
                            {isRobot
                              ? `Robots reach ${robotExposureIndex!.toFixed(1)} of 3 on tasks of: ${job}`
                              : `AI already seen on ${percent(aiExposurePercent)} of tasks of: ${job}`}
                          </span>
                          <AuditSeal
                            label={title}
                            provenance={
                              isRobot
                                ? { sourceId: 'aei-robots', year: 2026, method: 'modelled', confidence: 'low' }
                                : { sourceId: 'aei-exposure', year: 2025, method: 'measured', confidence: 'medium' }
                            }
                          />
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
