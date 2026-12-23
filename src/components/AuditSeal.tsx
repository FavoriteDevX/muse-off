import { ExternalLink, ShieldCheck } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { world } from '../data/aiImpactData.ts';
import { clamp } from '../lib/math.ts';
import type { Provenance } from '../types/govAnalytics.ts';

const WIDTH = 300;
const METHOD = { measured: 'Published data', modelled: 'Published model estimate', estimated: 'Atlas estimate' };
const CONFIDENCE = { high: 'High', medium: 'Medium', low: 'Low' };
/** Filled bars out of three, so confidence does not depend on color. */
const BARS = { high: 3, medium: 2, low: 1 };

function ConfidenceBars({ level }: { level: Provenance['confidence'] }) {
  return (
    <span className="flex items-end gap-px" aria-hidden>
      {[1, 2, 3].map((bar) => (
        <span key={bar} className={`w-[3px] ${bar <= BARS[level] ? 'bg-cyan-400' : 'bg-zinc-600'}`} style={{ height: 2 + bar * 3 }} />
      ))}
    </span>
  );
}

/** Opens the source, reference year, methodology and confidence behind a figure. */
export default function AuditSeal({ label, provenance }: { label: string; provenance: Provenance | Provenance[] }) {
  const items = Array.isArray(provenance) ? provenance : [provenance];
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const id = useId();
  const weakest = items.reduce((a, b) => (BARS[b.confidence] < BARS[a.confidence] ? b : a)).confidence;

  useEffect(() => {
    if (!position) return;
    const close = () => setPosition(null);
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panel.current?.contains(target) && !button.current?.contains(target)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // Close only the popover, not the drawer under it.
      event.stopImmediatePropagation();
      close();
    };
    const onScroll = (event: Event) => !panel.current?.contains(event.target as Node) && close();
    window.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', close);
    };
  }, [position]);

  const toggle = () => {
    if (position) return setPosition(null);
    const box = button.current!.getBoundingClientRect();
    const left = clamp(box.right - WIDTH, 8, Math.max(8, window.innerWidth - WIDTH - 8));
    setPosition(
      box.bottom < window.innerHeight / 2
        ? { left, top: box.bottom + 6 }
        : { left, bottom: window.innerHeight - box.top + 6 },
    );
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={toggle}
        aria-expanded={!!position}
        aria-controls={position ? id : undefined}
        aria-label={`Audit: source of ${label}. ${CONFIDENCE[weakest]} confidence`}
        title="Auditability and source"
        className="-m-1 inline-flex shrink-0 items-center gap-1 rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
      >
        <ShieldCheck className="size-3.5" aria-hidden />
        <ConfidenceBars level={weakest} />
      </button>
      {position &&
        createPortal(
          <div
            ref={panel}
            id={id}
            role="region"
            aria-label={`Source of ${label}`}
            style={{ ...position, width: WIDTH }}
            className="fixed z-50 max-h-[45vh] overflow-y-auto rounded-md border border-zinc-600 bg-panel p-3 text-xs text-zinc-300 shadow-xl"
          >
            <p className="label">Auditability and source</p>
            {items.map((item) => {
              const source = world.sources[item.sourceId]!;
              return (
                <div key={item.sourceId} className="mt-2 border-t border-line pt-2">
                  <p className="font-semibold text-zinc-100">{source.title}</p>
                  <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                    <dt className="text-zinc-400">Source</dt>
                    <dd>{source.publisher}</dd>
                    <dt className="text-zinc-400">Year</dt>
                    <dd className="font-mono">{item.year}</dd>
                    <dt className="text-zinc-400">Type</dt>
                    <dd>{METHOD[item.method]}</dd>
                    <dt className="text-zinc-400">Confidence</dt>
                    <dd className="flex items-center gap-1.5">
                      <ConfidenceBars level={item.confidence} /> {CONFIDENCE[item.confidence]}
                    </dd>
                  </dl>
                  <p className="mt-1.5 text-zinc-400">{source.methodology}</p>
                  <a href={source.url} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-cyan-400 hover:underline">
                    Open source <ExternalLink className="size-3" aria-hidden />
                  </a>
                </div>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
