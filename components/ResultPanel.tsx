"use client";
import { TimeChart, type Series } from "./TimeChart";
import type { AnalyzeResult } from "@/lib/pipeline";
import Link from "next/link";
import clinical from "@/data/clinical.json";
import { REALTIME } from "./RealtimeCheck";
import { doublingDays } from "@/lib/kernels";
import { streak, weeklyCalls, type Call, type WeekCall } from "@/lib/weekly";

const T = (iso: string) => Date.parse(iso + "T00:00:00Z");
const fmtDate = (iso: string) => new Date(T(iso)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

const STATE_NAMES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware",
  FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky",
  LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi",
  MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico",
  NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania",
  RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont",
  VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};

type ClinicalSite = { id: string; label: string; state: string; bestLagWeeks: number; directionRe: number; directionWeeks: number };
const CLIN = clinical as unknown as { lagWeeks: number; overall: { directionRe: number; weeks: number }; sites: ClinicalSite[] };

const CALL_WORD: Record<Call, string> = { growing: "Growing", shrinking: "Shrinking", uncertain: "Can't tell yet" };
const CALL_TEXT: Record<Call, string> = { growing: "text-coral", shrinking: "text-sage", uncertain: "text-warn" };
const CALL_BAR: Record<Call, string> = { growing: "border-coral", shrinking: "border-sage", uncertain: "border-warn" };

export function Verdict({ r, siteId, siteLabel }: { r: AnalyzeResult; siteId?: string; siteLabel?: string }) {
  if (!r.latest) return <div className="card py-5 text-muted">Not enough settled data for a latest estimate.</div>;
  const { verdict, robust } = r.latest;
  const calls = weeklyCalls(r.days, 8);
  const run = streak(calls);
  const clin = siteId ? CLIN.sites.find((c) => c.id === siteId) : undefined;
  return (
    <section aria-labelledby="verdict-h" className={`border-t-[6px] ${CALL_BAR[verdict]} bg-white pt-4`}>
      <p className="text-muted">
        {siteLabel ? `${siteLabel}: ` : ""}latest settled estimate, for infections around <span className="font-semibold text-ink">{fmtDate(r.latest.date)}</span>
      </p>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <h2 id="verdict-h" className={`text-4xl font-bold ${CALL_TEXT[verdict]}`}>{CALL_WORD[verdict]}</h2>
        <p className="num text-xl text-ink">
          <span className="font-sans">Rₑ</span> {r.latest.R.toFixed(2)} <span className="text-base text-muted">90% range {r.latest.rLo.toFixed(2)} to {r.latest.rHi.toFixed(2)}</span>
        </p>
      </div>
      <p className="mt-2">
        {verdict === "uncertain"
          ? "The range includes 1, so the data can't yet say whether infections are rising or falling."
          : `Each infection was leading to ${verdict === "growing" ? "more" : "fewer"} than one new infection${run > 1 ? `, and this has held for ${run} weekly estimates in a row` : ""}.`}
        {robust ? " Every shedding kernel and generation interval tested gives the same answer." : verdict !== "uncertain" ? " At least one other kernel or interval disagrees, so treat this as weaker." : ""}
      </p>
      <PaceLine r={r} />
      <PlanningNote verdict={verdict} clin={clin} />
      {calls.length > 1 && <WeeklyCalls calls={calls} />}
    </section>
  );
}

/** What the call means for hospital planning, with this plant's own record against state admissions. */
function PlanningNote({ verdict, clin }: { verdict: Call; clin?: ClinicalSite }) {
  const lag = CLIN.lagWeeks;
  const record = clin
    ? `At this plant, a growing or shrinking call matched the direction of ${STATE_NAMES[clin.state] ?? clin.state} COVID-19 hospital admissions ${lag} weeks later in ${Math.round(clin.directionRe * 100)}% of ${clin.directionWeeks} scored weeks (all 16 plants: ${Math.round(CLIN.overall.directionRe * 100)}%).`
    : `Across the 16 bundled plants, a growing or shrinking call matched the direction of state COVID-19 hospital admissions ${lag} weeks later in ${Math.round(CLIN.overall.directionRe * 100)}% of scored weeks.`;
  const rt = clin ? REALTIME.sites.find((s) => s.id === clin.id) : undefined;
  const live =
    rt && rt.confident >= 5
      ? ` Replayed week by week with only the data available at the time, ${rt.confident} of its ${rt.weeks} weekly calls were growing or shrinking, and ${Math.round((rt.heldDirection / rt.confident) * 100)}% of those held once the data settled.`
      : "";
  const next =
    verdict === "growing"
      ? `If it holds, expect admissions to start rising in about ${lag} weeks. Share it with hospital and long-term care contacts now, and check that the next one or two samples agree before escalating.`
      : verdict === "shrinking"
        ? `If it holds, admissions should ease over the next ${lag} to 3 weeks. Keep the current plan and watch for the call to turn.`
        : "Wait for the next one or two samples; the most recent ten days are provisional and often move.";
  return (
    <div className="mt-4 grid gap-1 border-t border-line pt-3 sm:grid-cols-[9rem_1fr] sm:gap-4">
      <h3 className="text-lg">What to do next</h3>
      <div>
        <p>{next}</p>
        <p className="mt-1 text-muted">{record}{live} <Link className="link" href="/lab">How this was checked</Link></p>
      </div>
    </div>
  );
}

function WeeklyCalls({ calls }: { calls: WeekCall[] }) {
  return (
    <div className="mt-4 grid gap-1 border-t border-line pt-3 sm:grid-cols-[9rem_1fr] sm:gap-4">
      <h3 className="text-lg">Last {calls.length} weeks</h3>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[22rem] text-left">
          <caption className="sr-only">Weekly settled estimates, newest first</caption>
          <thead className="text-sm text-muted">
            <tr className="border-b border-ink">
              <th scope="col" className="py-1 pr-3 font-semibold">Infections around</th>
              <th scope="col" className="py-1 pr-3 text-right font-semibold">Rₑ</th>
              <th scope="col" className="hidden py-1 pr-3 text-right font-semibold sm:table-cell">90% range</th>
              <th scope="col" className="py-1 font-semibold">Call</th>
            </tr>
          </thead>
          <tbody>
            {calls.map((c, i) => (
              <tr key={c.date} className={`border-b border-line ${i === 0 ? "font-semibold" : ""}`}>
                <td className="py-1.5 pr-3">{fmtDate(c.date)}</td>
                <td className="num py-1.5 pr-3 text-right">{c.R.toFixed(2)}</td>
                <td className="num hidden py-1.5 pr-3 text-right text-muted sm:table-cell">{c.lo.toFixed(2)} to {c.hi.toFixed(2)}</td>
                <td className={`py-1.5 ${CALL_TEXT[c.call]}`}>
                  <span aria-hidden="true" className="mr-1.5 inline-block w-3 text-center">{c.call === "growing" ? "\u25B2" : c.call === "shrinking" ? "\u25BC" : "\u2013"}</span>
                  {CALL_WORD[c.call]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const days = (d: number) => (d >= 100 ? "more than 100 days" : `${Math.round(d)} days`);

/** Rₑ translated into how fast infections were doubling or halving, with the same 90% range. */
export function PaceLine({ r }: { r: AnalyzeResult }) {
  const g = r.latest?.growth;
  if (!r.latest || !g || g.r == null || r.latest.verdict === "uncertain") return null;
  const grow = r.latest.verdict === "growing";
  const mid = doublingDays(g.r);
  // for growth, the fastest doubling comes from the top of the R range; for decline, the bottom
  const fast = doublingDays(grow ? g.hi : g.lo);
  const slow = doublingDays(grow ? g.lo : g.hi);
  if (mid == null) return null;
  return (
    <p className="mt-2 text-ink">
      <strong>
        Infections were {grow ? "doubling" : "halving"} about every {days(mid)}
      </strong>
      {fast != null && slow != null && (
        <span className="text-muted"> (90% range {Math.round(fast)} to {slow >= 100 ? "100+" : Math.round(slow)} days)</span>
      )}
      <span className="text-muted">, under the chosen generation interval.</span>
    </p>
  );
}

export function ResultPanel({ r, truth }: { r: AnalyzeResult; truth?: { date: string; R: number; I: number }[] }) {
  const prov = r.days.find((d) => d.provisional);
  const shadeFrom = prov ? T(prov.date) : undefined;
  const ww: Series[] = [
    { label: "measured samples", color: "#4b5662", dots: true, points: r.observed.map((o) => ({ t: T(o.date), y: o.value })) },
    { label: "smoothed (LOESS)", color: "#15202b", points: r.days.filter((d) => d.smooth !== null).map((d) => ({ t: T(d.date), y: d.smooth })) },
  ];
  const maxTruth = truth ? Math.max(...truth.map((t) => t.I)) : 1;
  const inc: Series[] = [
    {
      label: "reconstructed infections (index, peak = 100)",
      color: "#1f4e79",
      width: 2.6,
      points: r.days.map((d) => ({ t: T(d.date), y: d.incidence })),
      band: r.days.map((d) => ({ t: T(d.date), lo: d.incLo, hi: d.incHi })),
    },
  ];
  if (truth) inc.push({ label: "true infections (simulation)", color: "#7d5100", dashed: true, points: truth.map((t) => ({ t: T(t.date), y: (t.I / maxTruth) * 100 })) });
  else {
    // wastewater rescaled to the same peak to show the lag
    const sm = r.days.filter((d) => d.smooth !== null);
    const mx = Math.max(...sm.map((d) => d.smooth!));
    inc.push({ label: "wastewater, same scale (lags behind)", color: "#8c96a0", dashed: true, points: sm.map((d) => ({ t: T(d.date), y: (d.smooth! / mx) * 100 })) });
  }
  const rs: Series[] = [
    {
      label: "effective reproduction number Rₑ",
      color: "#1f4e79",
      width: 2.6,
      points: r.days.map((d) => ({ t: T(d.date), y: d.R })),
      band: r.days.map((d) => ({ t: T(d.date), lo: d.rLo, hi: d.rHi })),
    },
  ];
  if (truth) rs.push({ label: "true R (simulation)", color: "#7d5100", dashed: true, points: truth.map((t) => ({ t: T(t.date), y: t.R })) });
  return (
    <div className="space-y-10">
      <section className="figure" aria-labelledby="ww-h">
        <h3 id="ww-h" className="text-xl">Figure 1. SARS-CoV-2 RNA in wastewater</h3>
        <p className="text-muted">Each dot is a sample. Log scale.</p>
        <TimeChart title="Wastewater concentration" series={ww} log yLabel="concentration" height={240} />
      </section>
      <section className="figure" aria-labelledby="inc-h">
        <h3 id="inc-h" className="text-xl">Figure 2. When people were infected</h3>
        <p className="text-muted">
          Deconvolving the shedding kernel moves the signal back in time: infections led the wastewater by about{" "}
          <strong className="text-ink">{r.leadDays ?? "–"} days</strong> here (the kernel&apos;s mean delay is {r.kernelMeanDays.toFixed(1)} days).
        </p>
        <TimeChart title="Reconstructed infection incidence" series={inc} yLabel="relative infections" shadeFrom={shadeFrom} height={260} />
      </section>
      <section className="figure" aria-labelledby="r-h">
        <h3 id="r-h" className="text-xl">Figure 3. Is it growing? The effective reproduction number</h3>
        <p className="text-muted">
          Above 1 means each infection leads to more than one new infection. Rₑ measures relative growth, so when infections are low and flat,
          small bumps still move it by ±0.2. Look for sustained runs above or below 1 rather than single peaks.
        </p>
        <TimeChart title="Effective reproduction number" series={rs} yLabel="Rₑ" refLine={{ y: 1, label: "Rₑ = 1" }} shadeFrom={shadeFrom} height={260} />
      </section>
      {r.sensitivity.length > 0 && (
        <section className="figure" aria-labelledby="sens-h">
          <h3 id="sens-h" className="text-xl">Table 1. Does the answer depend on the assumptions?</h3>
          <table className="mt-2 w-full">
            <caption className="sr-only">Latest Re under each combination of shedding kernel and generation interval</caption>
            <thead className="border-b border-ink text-left text-sm text-muted">
              <tr>
                <th scope="col" className="py-2 pr-3">Shedding kernel</th>
                <th scope="col" className="px-3 py-2">Generation interval</th>
                <th scope="col" className="px-3 py-2 text-right">Latest Rₑ</th>
              </tr>
            </thead>
            <tbody>
              {r.sensitivity.map((s) => (
                <tr key={s.shedding + s.generation} className="border-t border-line">
                  <td className="py-2 pr-3">{s.shedding}</td>
                  <td className="px-3 py-2">{s.generation}</td>
                  <td className={`px-3 py-2 text-right num ${s.latestR > 1 ? "text-coral" : "text-sage"}`}>{s.latestR.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {r.warnings.length > 0 && (
        <ul className="list-disc border-t-2 border-warn bg-warn-soft py-3 pl-9 pr-4 text-warn">
          {r.warnings.map((w) => <li key={w}>{w}</li>)}
        </ul>
      )}
      <p className="num text-sm text-muted">
        {r.observed.length} samples · {r.iterations} Richardson–Lucy iterations · relative misfit {(r.misfit * 100).toFixed(1)}% · computed in {r.ms} ms
      </p>
    </div>
  );
}
