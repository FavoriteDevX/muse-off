export const percent = (value: number, digits = 0) => `${value.toFixed(digits)}%`;

/** From thousands of jobs: 1628.9 -> "1.6M". */
export function jobs(thousands: number | null): string {
  if (thousands === null) return 'No data';
  if (thousands >= 1000) return `${(thousands / 1000).toFixed(1)}M`;
  if (thousands >= 1) return `${thousands.toFixed(0)}K`;
  return Math.round(thousands * 1000).toString();
}

/** Time left until a decimal calendar year. */
export function yearsUntil(date: number | null, now: number): string {
  if (date === null) return '100+ years';
  return date <= now ? 'Reached' : `${(date - now).toFixed(1)} years`;
}

export const calendarYear = (date: number | null) => (date === null ? 'after 2125' : String(Math.floor(date)));
