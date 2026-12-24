// Compare each plant's wastewater-derived infections and Rₑ with its state's weekly COVID-19 hospital admissions.
// Run: npx tsx scripts/clinical-check.ts  ->  data/clinical.json
import { writeFileSync } from "node:fs";
import adm from "../data/admissions.json";
import { SITES } from "../lib/sites";
import { analyze } from "../lib/pipeline";
import { directionAgreement, laggedCorrelation, logGrowth, weekly } from "../lib/clinical";

const LAGS = [0, 1, 2, 3, 4];
const rows: Record<string, unknown>[] = [];
for (const s of SITES) {
  const a = (adm as unknown as { states: Record<string, [string, number][]> }).states[s.state];
  const first = s.series[0][0], last = s.series[s.series.length - 1][0];
  // the same pipeline as the app, over the whole history, without bootstrap
  const r = analyze(s.series, { from: first, to: last, bootstrap: 0, sensitivity: false });
  if (!r.ok) { rows.push({ id: s.id, error: r.error }); continue; }
  const settled = r.days.filter((d) => !d.provisional);
  const weeks = a.filter(([w]) => w >= settled[0].date && w <= settled[settled.length - 1].date);
  const weekEnds = weeks.map(([w]) => w);
  const admG = logGrowth(weeks.map(([, v]) => v));
  const inc = weekly(settled.map((d) => ({ date: d.date, v: d.incidence })), weekEnds);
  const ww = weekly(settled.map((d) => ({ date: d.date, v: d.smooth })), weekEnds);
  const rr = weekly(settled.map((d) => ({ date: d.date, v: d.R })), weekEnds);
  const incG = logGrowth(inc), wwG = logGrowth(ww);
  const byLag = LAGS.map((k) => ({ lag: k, infections: laggedCorrelation(incG, admG, k), wastewater: laggedCorrelation(wwG, admG, k) }));
  const best = byLag.reduce((p, c) => (c.infections.r > p.infections.r ? c : p));
  rows.push({
    id: s.id, label: s.label, state: s.state, weeks: weekEnds.length,
    bestLagWeeks: best.lag, rInfections: +best.infections.r.toFixed(3), n: best.infections.n,
    byLag: byLag.map((b) => ({ lag: b.lag, infections: +b.infections.r.toFixed(3), wastewater: +b.wastewater.r.toFixed(3) })),
  });
}
// one lag for everyone (the median best lag), so the direction check isn't tuned per site
const lags = rows.filter((x) => typeof x.bestLagWeeks === "number").map((x) => x.bestLagWeeks as number).sort((a, b) => a - b);
const LAG = lags[Math.floor(lags.length / 2)];
let hitR = 0, nR = 0, hitW = 0, nW = 0;
for (const row of rows) {
  if (typeof row.bestLagWeeks !== "number") continue;
  const s = SITES.find((x) => x.id === row.id)!;
  const a = (adm as unknown as { states: Record<string, [string, number][]> }).states[s.state];
  const r = analyze(s.series, { from: s.series[0][0], to: s.series[s.series.length - 1][0], bootstrap: 0, sensitivity: false });
  if (!r.ok) continue;
  const settled = r.days.filter((d) => !d.provisional);
  const weeks = a.filter(([w]) => w >= settled[0].date && w <= settled[settled.length - 1].date);
  const weekEnds = weeks.map(([w]) => w);
  const admG = logGrowth(weeks.map(([, v]) => v));
  const rr = weekly(settled.map((d) => ({ date: d.date, v: d.R })), weekEnds).map((v) => (v === null ? null : v - 1));
  const wwG = logGrowth(weekly(settled.map((d) => ({ date: d.date, v: d.smooth })), weekEnds));
  const dR = directionAgreement(rr, admG, LAG), dW = directionAgreement(wwG, admG, LAG);
  row.directionRe = +dR.share.toFixed(3); row.directionWastewater = +dW.share.toFixed(3); row.directionWeeks = dR.n;
  hitR += dR.share * dR.n; nR += dR.n; hitW += dW.share * dW.n; nW += dW.n;
}
const out = {
  note: "State weekly new COVID-19 admissions (CDC NHSN HRD) against each plant's settled reconstructed infections and Rₑ, full history, same pipeline as the app without bootstrap.",
  lagWeeks: LAG,
  overall: { directionRe: +(hitR / nR).toFixed(3), directionWastewater: +(hitW / nW).toFixed(3), weeks: nR },
  medianR: +(() => { const v = rows.map((x) => x.rInfections as number).filter(Number.isFinite).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; })().toFixed(3),
  sites: rows,
};
writeFileSync("data/clinical.json", JSON.stringify(out, null, 1));
console.log(JSON.stringify({ lag: LAG, overall: out.overall, medianR: out.medianR }));
for (const r of rows) console.log(r.id, r.bestLagWeeks, r.rInfections, r.directionRe, r.directionWastewater, r.directionWeeks, r.weeks);
