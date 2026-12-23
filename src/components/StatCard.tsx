import type { Provenance } from '../types/govAnalytics.ts';
import AuditSeal from './AuditSeal.tsx';

interface Props {
  label: string;
  value: string;
  note?: string;
  /** Null when there is no figure to audit. */
  provenance: Provenance | Provenance[] | null;
}

/** Use inside a <dl> with `gap-px bg-line` to get hairlines between cards. */
export default function StatCard({ label, value, note, provenance }: Props) {
  return (
    <div className="flex flex-col bg-panel p-2 last:odd:col-span-2">
      <dt className="flex flex-1 items-start justify-between gap-1 text-xs text-zinc-400">
        {label}
        {provenance && <AuditSeal label={label} provenance={provenance} />}
      </dt>
      <dd className={`mt-1 font-mono text-base leading-tight font-semibold ${provenance ? '' : 'text-zinc-400'}`}>
        {value}
        {note && <span className="block font-sans text-xs font-normal text-zinc-400">{note}</span>}
      </dd>
    </div>
  );
}
