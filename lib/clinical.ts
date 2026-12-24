import { dayIndex } from "./pipeline";

/** One value per admissions week (week ending date, inclusive 7 days back), averaged over the days that have a value. */
export function weekly(days: { date: string; v: number | null }[], weekEnds: string[]): (number | null)[] {
  const byDay = new Map(days.filter((d) => d.v !== null && Number.isFinite(d.v)).map((d) => [dayIndex(d.date), d.v as number]));
  return weekEnds.map((w) => {
    const e = dayIndex(w);
    const vals: number[] = [];
    for (let k = 0; k < 7; k++) {
      const v = byDay.get(e - k);
      if (v !== undefined) vals.push(v);
    }
    return vals.length >= 5 ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  });
}

/** Week-on-week log growth; null where either week is missing or not positive. */
export function logGrowth(x: (number | null)[]): (number | null)[] {
  return x.map((v, i) => (i === 0 || v === null || x[i - 1] === null || v <= 0 || (x[i - 1] as number) <= 0 ? null : Math.log(v / (x[i - 1] as number))));
}

export function pearson(a: number[], b: number[]): number {
  const n = a.length;
  if (n < 3) return NaN;
  const ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
  return sab / Math.sqrt(saa * sbb);
}

/** Correlation of x(w) with y(w + lag) over weeks where both exist. */
export function laggedCorrelation(x: (number | null)[], y: (number | null)[], lag: number) {
  const a: number[] = [], b: number[] = [];
  for (let i = 0; i + lag < y.length && i < x.length; i++) {
    const u = x[i], v = y[i + lag];
    if (u !== null && v !== null) { a.push(u); b.push(v); }
  }
  return { r: pearson(a, b), n: a.length };
}

/**
 * Share of weeks where a signal's direction (positive = growing) matches the direction of admissions `lag`
 * weeks later, counting only weeks where admissions clearly changed (by at least `minChange`, e.g. 10%).
 */
export function directionAgreement(signal: (number | null)[], admGrowth: (number | null)[], lag: number, minChange = Math.log(1.1)) {
  let hit = 0, n = 0;
  for (let i = 0; i + lag < admGrowth.length && i < signal.length; i++) {
    const s = signal[i], g = admGrowth[i + lag];
    if (s === null || g === null || Math.abs(g) < minChange || s === 0) continue;
    n++;
    if (Math.sign(s) === Math.sign(g)) hit++;
  }
  return { share: n ? hit / n : NaN, n };
}
