import { NO_DATA_COLOR, RISK_BANDS, riskColor } from '../lib/colors.ts';

export default function RiskLegend() {
  return (
    <section aria-label="Color legend" className="w-56 shrink-0 rounded-md border border-line bg-panel p-3">
      <h2 className="label">AI adoption level</h2>
      <ul className="mt-2 grid gap-1 text-xs text-zinc-300">
        {RISK_BANDS.map(({ from, to, label }) => (
          <li key={label} className="flex items-center gap-2">
            <span
              className="h-3 w-6 rounded-sm"
              style={{ background: `linear-gradient(to right, ${riskColor(from)}, ${riskColor((from + to) / 2)}, ${riskColor(to)})` }}
            />
            <span className="flex-1">{label}</span>
            <span className="font-mono text-zinc-400 tabular-nums">
              {from}-{to}%
            </span>
          </li>
        ))}
        <li className="flex items-center gap-2">
          <span className="h-3 w-6 rounded-sm border border-line" style={{ background: NO_DATA_COLOR }} />
          Not covered
        </li>
      </ul>
    </section>
  );
}
