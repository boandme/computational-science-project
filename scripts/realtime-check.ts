// What would the app have said in real time? For every plant and every admissions week, analyse only the data up to that
// week's last day (as the explorer's "Analyse up to" control does), and compare the call with (a) the settled call for the
// same date from the full history and (b) the state's COVID-19 hospital admissions two weeks later.
// Run: npx tsx scripts/realtime-check.ts  ->  data/realtime.json   (takes several minutes)
import { writeFileSync } from "node:fs";
import adm from "../data/admissions.json";
import clinical from "../data/clinical.json";
import { SITES } from "../lib/sites";
import { analyze, dayIndex, isoOf } from "../lib/pipeline";
import { callOf, type Call } from "../lib/weekly";

const LAG = (clinical as { lagWeeks: number }).lagWeeks;
const MIN_CHANGE = Math.log(1.1); // the same 10% rule as the hospital check
const WINDOW_DAYS = 365; // the explorer's default 12-month window

type Tally = { weeks: number; confident: number; heldDirection: number; flipped: number; dirN: number; dirHit: number; confDirN: number; confDirHit: number };
const empty = (): Tally => ({ weeks: 0, confident: 0, heldDirection: 0, flipped: 0, dirN: 0, dirHit: 0, confDirN: 0, confDirHit: 0 });
const all = empty();
const sites: Record<string, unknown>[] = [];

for (const s of SITES) {
  const a = (adm as unknown as { states: Record<string, [string, number][]> }).states[s.state];
  const first = s.series[0][0], last = s.series[s.series.length - 1][0];
  const full = analyze(s.series, { from: first, to: last, sensitivity: false });
  if (!full.ok) continue;
  const settled = new Map(full.days.filter((d) => !d.provisional && d.rLo !== null && d.rHi !== null).map((d) => [d.date, d]));
  const t = empty();
  for (let i = 0; i + LAG < a.length; i++) {
    const [W] = a[i];
    if (W < isoOf(dayIndex(first) + WINDOW_DAYS) || W > last) continue;
    const g = Math.log(a[i + LAG][1] / a[i + LAG - 1]?.[1]);
    const rt = analyze(s.series, { from: isoOf(dayIndex(W) - WINDOW_DAYS), to: W, sensitivity: false });
    if (!rt.ok || !rt.latest) continue;
    const call: Call = rt.latest.verdict;
    t.weeks++;
    const later = settled.get(rt.latest.date);
    if (call !== "uncertain") {
      t.confident++;
      if (later) {
        const lc = callOf(later.rLo!, later.rHi!);
        if (lc !== "uncertain" && lc !== call) t.flipped++;
        else if ((call === "growing" ? later.R! > 1 : later.R! < 1)) t.heldDirection++;
      }
    }
    if (Number.isFinite(g) && Math.abs(g) >= MIN_CHANGE) {
      const hit = Math.sign(rt.latest.R - 1) === Math.sign(g);
      t.dirN++; if (hit) t.dirHit++;
      if (call !== "uncertain") { t.confDirN++; if (hit) t.confDirHit++; }
    }
  }
  for (const k of Object.keys(t) as (keyof Tally)[]) all[k] += t[k];
  sites.push({ id: s.id, label: s.label, state: s.state, ...t });
  console.log(s.id, JSON.stringify(t));
}
const share = (x: number, n: number) => (n ? +(x / n).toFixed(3) : null);
const out = {
  note: "Each week, only data up to that week's last day was analysed (12-month window, same pipeline and bootstrap as the app). The call is compared with the settled call for the same date from the full history, and with the state's weekly COVID-19 admissions growth two weeks later (weeks with a change of 10% or more).",
  lagWeeks: LAG,
  overall: {
    weeks: all.weeks,
    confidentShare: share(all.confident, all.weeks),
    heldDirection: share(all.heldDirection, all.confident),
    flipped: share(all.flipped, all.confident),
    directionVsAdmissions: share(all.dirHit, all.dirN), directionWeeks: all.dirN,
    confidentDirectionVsAdmissions: share(all.confDirHit, all.confDirN), confidentDirectionWeeks: all.confDirN,
  },
  sites,
};
writeFileSync("data/realtime.json", JSON.stringify(out, null, 1));
console.log(JSON.stringify(out.overall));
