export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
export const mean = (values: number[]) => sum(values) / values.length;

export const logOdds = (percent: number) => Math.log(percent / (100 - percent));
export const fromLogOdds = (value: number) => 100 / (1 + Math.exp(-value));

/** Where an increasing function crosses `target`, or null when that is beyond `high`. */
export function solveIncreasing(f: (x: number) => number, target: number, low: number, high: number): number | null {
  if (f(high) < target) return null;
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2;
    if (f(middle) < target) low = middle;
    else high = middle;
  }
  return high;
}
