import { Search } from 'lucide-react';
import { useId, useState } from 'react';
import { adoptionAt, type Simulation } from '../engine/govSimulation.ts';
import { riskColor } from '../lib/colors.ts';
import type { SectorFilter, TerritoryNode } from '../types/govAnalytics.ts';

interface Props {
  /** Countries, plus the states of the country in scope. */
  simulations: Simulation[];
  filter: SectorFilter;
  year: number;
  onSelect: (id: string) => void;
}

const MAX_RESULTS = 8;
/** Everyday names that neither the display name nor the ISO code contains. */
const ALIASES: Record<string, string> = {
  USA: 'US America', GBR: 'UK Great Britain England', ARE: 'UAE', NLD: 'Holland', CZE: 'Czech Republic',
  MMR: 'Burma', CIV: 'Ivory Coast', SWZ: 'Swaziland', COD: 'Congo Kinshasa', COG: 'Congo Brazzaville',
  CPV: 'Cabo Verde', TUR: 'Turkiye', TLS: 'East Timor', VAT: 'Holy See',
};

const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

/** Lower is better, -1 is no match: exact code or alias, start of name, start of a word, anywhere in the name. */
function matchRank({ id, name }: TerritoryNode, query: string): number {
  const text = normalize(name);
  const others = `${id.toLowerCase()} ${normalize(ALIASES[id] ?? '')}`;
  if (query && others.split(' ').includes(query)) return 0;
  if (text.startsWith(query)) return 1;
  if (` ${text} ${others}`.includes(` ${query}`)) return 2;
  return text.includes(query) ? 3 : -1;
}

export default function CountrySearch({ simulations, filter, year, onSelect }: Props) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();

  const needle = normalize(query);
  const results = simulations
    .map((simulation) => ({
      node: simulation.node,
      risk: adoptionAt([simulation], filter, year),
      rank: matchRank(simulation.node, needle),
    }))
    .filter(({ rank }) => rank >= 0)
    .sort((a, b) => a.rank - b.rank || b.risk - a.risk)
    .slice(0, MAX_RESULTS);

  const choose = (id: string | undefined) => {
    if (!id) return;
    onSelect(id);
    setQuery('');
    setOpen(false);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      if (open && results.length) setActive((active + step + results.length) % results.length);
    } else if (event.key === 'Enter' && open) {
      // Otherwise the same key press would also click the drawer's close button, which takes focus.
      event.preventDefault();
      choose(results[active]?.node.id);
    } else if (event.key === 'Escape' && open) {
      // Close only the list, not the country drawer.
      event.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div className="relative w-full lg:max-w-sm">
      <div className="flex items-center gap-2 rounded-md border border-line bg-panel px-3 focus-within:border-cyan-600">
        <Search className="size-4 shrink-0 text-zinc-400" aria-hidden />
        <input
          type="text"
          role="combobox"
          aria-label="Search country or state"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && results[active] ? `${listId}-${results[active].node.id}` : undefined}
          autoComplete="off"
          placeholder="Search country or state"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => {
            setActive(0);
            setOpen(true);
          }}
          onClick={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          className="w-full bg-transparent py-2.5 text-sm outline-none placeholder:text-zinc-400"
        />
      </div>
      {open && (
        <div className="absolute inset-x-0 top-full z-10 mt-1 rounded-md border border-line bg-panel p-1 shadow-xl">
          <p className="label px-2 py-1" aria-live="polite">
            {results.length === 0 ? 'No place found' : needle ? 'Matches' : `Highest AI adoption in ${year}`}
          </p>
          <ul id={listId} role="listbox" aria-label="Places">
            {results.map(({ node, risk }, i) => (
              <li
                key={node.id}
                id={`${listId}-${node.id}`}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                // Keeps focus in the input, so the blur handler does not hide the list before the click.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(node.id)}
                className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm aria-selected:bg-zinc-800"
              >
                <span className="h-3.5 w-1 rounded-sm" style={{ background: riskColor(risk) }} />
                <span className="flex-1">
                  {node.name}
                  {node.level !== 'country' && <span className="text-xs text-zinc-400"> {node.id}</span>}
                </span>
                <span className="font-mono text-xs text-zinc-400 tabular-nums">{risk.toFixed(0)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
