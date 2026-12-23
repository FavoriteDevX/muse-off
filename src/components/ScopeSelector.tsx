import { ChevronRight, Globe, Landmark } from 'lucide-react';
import type { CountryNode, TerritoryNode } from '../types/govAnalytics.ts';

interface Props {
  scope: CountryNode | undefined;
  selected: TerritoryNode | undefined;
  onGlobal: () => void;
  onNational: () => void;
}

const TAB =
  'flex items-center gap-1.5 rounded px-3 py-1.5 text-sm whitespace-nowrap text-zinc-300 hover:bg-zinc-800 aria-pressed:bg-cyan-950 aria-pressed:text-white';

export default function ScopeSelector({ scope, selected, onGlobal, onNational }: Props) {
  return (
    <div className="flex flex-col items-start gap-1.5">
      <div role="group" aria-label="Territorial scope" className="flex rounded-md border border-line bg-panel p-1">
        <button type="button" className={TAB} aria-pressed={!scope} onClick={onGlobal}>
          <Globe className="size-4" aria-hidden /> Global
        </button>
        <button type="button" className={TAB} aria-pressed={!!scope} onClick={onNational}>
          <Landmark className="size-4" aria-hidden /> National
        </button>
      </div>
      {scope && (
        <nav aria-label="Territory" className="hidden items-center gap-1 rounded border border-line bg-panel px-2 py-1 text-xs text-zinc-400 lg:flex">
          <button type="button" onClick={onGlobal} className="rounded hover:text-zinc-100">World</button>
          <ChevronRight className="size-3" aria-hidden />
          <button type="button" onClick={onNational} className="rounded hover:text-zinc-100">{scope.name}</button>
          {selected && selected.id !== scope.id && (
            <>
              <ChevronRight className="size-3" aria-hidden />
              <span className="text-zinc-100">{selected.name}</span>
            </>
          )}
        </nav>
      )}
    </div>
  );
}
