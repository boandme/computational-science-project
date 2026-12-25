import { dayIndex, isoOf, type DayPoint } from "./pipeline";

export type Call = "growing" | "shrinking" | "uncertain";
export interface WeekCall { date: string; R: number; lo: number; hi: number; call: Call }

/** The same rule as the latest verdict: the whole 90% range above 1, below 1, or straddling it. */
export function callOf(lo: number, hi: number): Call {
  return lo > 1 ? "growing" : hi < 1 ? "shrinking" : "uncertain";
}

/**
 * Settled weekly calls, newest first: the last non-provisional day with a 90% range, then the same weekday
 * 7, 14, ... days earlier, up to `n` weeks. Weeks without an estimate are skipped.
 */
export function weeklyCalls(days: DayPoint[], n = 8): WeekCall[] {
  const solid = days.filter((d) => !d.provisional && d.R !== null && d.rLo !== null && d.rHi !== null);
  if (!solid.length) return [];
  const byDay = new Map(solid.map((d) => [dayIndex(d.date), d]));
  const last = dayIndex(solid[solid.length - 1].date);
  const out: WeekCall[] = [];
  for (let k = 0; k < n; k++) {
    const d = byDay.get(last - 7 * k);
    if (!d) continue;
    out.push({ date: isoOf(last - 7 * k), R: d.R!, lo: d.rLo!, hi: d.rHi!, call: callOf(d.rLo!, d.rHi!) });
  }
  return out;
}

/** How many consecutive weeks, counting back from the newest, share the newest call. */
export function streak(calls: WeekCall[]): number {
  if (!calls.length) return 0;
  let s = 1;
  while (s < calls.length && calls[s].call === calls[0].call && dayIndex(calls[s - 1].date) - dayIndex(calls[s].date) === 7) s++;
  return s;
}
