import type { SectorFilter, SectorId } from '../types/govAnalytics.ts';

/** `isic` lists ISIC Rev. 4 sections. Brazil's CNAE 2.0 uses the same section letters. */
export const SECTORS: { id: SectorId; label: string; short: string; isic: string }[] = [
  { id: 'technology', label: 'Technology & Software', short: 'Tech', isic: 'J' },
  { id: 'finance', label: 'Finance & Banking', short: 'Finance', isic: 'K' },
  { id: 'manufacturing', label: 'Manufacturing & Industry', short: 'Industry', isic: 'C' },
  { id: 'healthcare', label: 'Healthcare & Diagnostics', short: 'Health', isic: 'Q' },
  { id: 'agriculture', label: 'Agriculture & Logistics', short: 'Agro', isic: 'A, H' },
];

export function mapSectors<T>(build: (id: SectorId) => T): Record<SectorId, T> {
  return Object.fromEntries(SECTORS.map(({ id }) => [id, build(id)])) as Record<SectorId, T>;
}

export const filterLabel = (filter: SectorFilter) => SECTORS.find(({ id }) => id === filter)?.label ?? 'All sectors';
