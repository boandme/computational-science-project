import type { DayPoint } from "./pipeline";

const f = (v: number | null, d: number) => (v === null || !Number.isFinite(v) ? "" : v.toFixed(d));

/** Daily estimates as CSV, for a report or a spreadsheet. Empty cells where a value isn't defined. */
export function estimatesCsv(days: DayPoint[]): string {
  const head = "date,smoothed_concentration,infections_index,infections_lo90,infections_hi90,Re,Re_lo90,Re_hi90,provisional";
  const rows = days.map((d) =>
    [d.date, d.smooth === null || !Number.isFinite(d.smooth) ? "" : String(Number(d.smooth.toPrecision(6))), f(d.incidence, 2), f(d.incLo, 2), f(d.incHi, 2), f(d.R, 3), f(d.rLo, 3), f(d.rHi, 3), d.provisional ? "yes" : "no"].join(","),
  );
  return [head, ...rows].join("\n") + "\n";
}
