"use client";
import { TimeChart, type Series } from "./TimeChart";
import type { AnalyzeResult } from "@/lib/pipeline";
import { doublingDays } from "@/lib/kernels";

const T = (iso: string) => Date.parse(iso + "T00:00:00Z");
const fmtDate = (iso: string) => new Date(T(iso)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export function Verdict({ r }: { r: AnalyzeResult }) {
  if (!r.latest) return <div className="card p-5 text-sm text-muted">Not enough settled data for a latest estimate.</div>;
  const { verdict, robust } = r.latest;
  const tone = verdict === "growing" ? "text-coral bg-coral-soft border-coral/30" : verdict === "shrinking" ? "text-sage bg-sage-soft border-sage/30" : "text-warn bg-warn-soft border-warn/30";
  const word = verdict === "growing" ? "Growing" : verdict === "shrinking" ? "Shrinking" : "Can't tell yet";
  return (
    <div className={`rounded-xl border px-5 py-4 ${tone}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-ink/80">Latest settled estimate · infections around {fmtDate(r.latest.date)}</p>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="text-3xl font-semibold">{word}</p>
        <p className="text-lg font-semibold tabular text-ink">
          Rₑ = {r.latest.R.toFixed(2)} <span className="text-sm font-normal text-muted">(90% range {r.latest.rLo.toFixed(2)}–{r.latest.rHi.toFixed(2)})</span>
        </p>
        {robust && <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-ink">Robust to kernel choice</span>}
      </div>
      <p className="mt-1 text-sm text-ink/80">
        {verdict === "uncertain"
          ? "The range includes 1, so the data can't yet say whether infections are rising or falling."
          : `Each infection was leading to ${verdict === "growing" ? "more" : "fewer"} than one new infection.`}
      </p>
      <PaceLine r={r} />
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
    <p className="mt-2 text-sm text-ink">
      <strong>
        Infections were {grow ? "doubling" : "halving"} about every {days(mid)}
      </strong>
      {fast != null && slow != null && (
        <span className="text-ink/70"> (90% range {Math.round(fast)} to {slow >= 100 ? "100+" : Math.round(slow)} days)</span>
      )}
      <span className="text-ink/70">, under the chosen generation interval.</span>
    </p>
  );
}

export function ResultPanel({ r, truth }: { r: AnalyzeResult; truth?: { date: string; R: number; I: number }[] }) {
  const prov = r.days.find((d) => d.provisional);
  const shadeFrom = prov ? T(prov.date) : undefined;
  const ww: Series[] = [
    { label: "measured samples", color: "#4a5d66", dots: true, points: r.observed.map((o) => ({ t: T(o.date), y: o.value })) },
    { label: "smoothed (LOESS)", color: "#10222b", points: r.days.filter((d) => d.smooth !== null).map((d) => ({ t: T(d.date), y: d.smooth })) },
  ];
  const maxTruth = truth ? Math.max(...truth.map((t) => t.I)) : 1;
  const inc: Series[] = [
    {
      label: "reconstructed infections (index, peak = 100)",
      color: "#0f6e7a",
      width: 2.6,
      points: r.days.map((d) => ({ t: T(d.date), y: d.incidence })),
      band: r.days.map((d) => ({ t: T(d.date), lo: d.incLo, hi: d.incHi })),
    },
  ];
  if (truth) inc.push({ label: "true infections (simulation)", color: "#c0462c", dashed: true, points: truth.map((t) => ({ t: T(t.date), y: (t.I / maxTruth) * 100 })) });
  else {
    // wastewater rescaled to the same peak to show the lag
    const sm = r.days.filter((d) => d.smooth !== null);
    const mx = Math.max(...sm.map((d) => d.smooth!));
    inc.push({ label: "wastewater, same scale (lags behind)", color: "#9aa8ae", dashed: true, points: sm.map((d) => ({ t: T(d.date), y: (d.smooth! / mx) * 100 })) });
  }
  const rs: Series[] = [
    {
      label: "effective reproduction number Rₑ",
      color: "#0f6e7a",
      width: 2.6,
      points: r.days.map((d) => ({ t: T(d.date), y: d.R })),
      band: r.days.map((d) => ({ t: T(d.date), lo: d.rLo, hi: d.rHi })),
    },
  ];
  if (truth) rs.push({ label: "true R (simulation)", color: "#c0462c", dashed: true, points: truth.map((t) => ({ t: T(t.date), y: t.R })) });
  return (
    <div className="space-y-5">
      <section className="card p-4 sm:p-5" aria-labelledby="ww-h">
        <h3 id="ww-h" className="font-semibold">1 · SARS-CoV-2 RNA in wastewater</h3>
        <p className="text-sm text-muted">Each dot is a sample. Log scale.</p>
        <TimeChart title="Wastewater concentration" series={ww} log yLabel="concentration" height={240} />
      </section>
      <section className="card p-4 sm:p-5" aria-labelledby="inc-h">
        <h3 id="inc-h" className="font-semibold">2 · When people were infected</h3>
        <p className="text-sm text-muted">
          Deconvolving the shedding kernel moves the signal back in time: infections led the wastewater by about{" "}
          <strong className="text-ink">{r.leadDays ?? "–"} days</strong> here (the kernel&apos;s mean delay is {r.kernelMeanDays.toFixed(1)} days).
        </p>
        <TimeChart title="Reconstructed infection incidence" series={inc} yLabel="relative infections" shadeFrom={shadeFrom} height={260} />
      </section>
      <section className="card p-4 sm:p-5" aria-labelledby="r-h">
        <h3 id="r-h" className="font-semibold">3 · Is it growing? Effective reproduction number</h3>
        <p className="text-sm text-muted">
          Above 1 means each infection leads to more than one new infection. Rₑ measures relative growth, so when infections are low and flat,
          small bumps still move it by ±0.2. Look for sustained runs above or below 1 rather than single peaks.
        </p>
        <TimeChart title="Effective reproduction number" series={rs} yLabel="Rₑ" refLine={{ y: 1, label: "Rₑ = 1" }} shadeFrom={shadeFrom} height={260} />
      </section>
      {r.sensitivity.length > 0 && (
        <section className="card overflow-hidden" aria-labelledby="sens-h">
          <h3 id="sens-h" className="border-b border-line px-5 py-3 font-semibold">Sensitivity: does the answer depend on assumptions?</h3>
          <table className="w-full text-sm">
            <caption className="sr-only">Latest Re under each combination of shedding kernel and generation interval</caption>
            <thead className="bg-paper text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="px-5 py-2">Shedding kernel</th>
                <th scope="col" className="px-3 py-2">Generation interval</th>
                <th scope="col" className="px-3 py-2 text-right">Latest Rₑ</th>
              </tr>
            </thead>
            <tbody>
              {r.sensitivity.map((s) => (
                <tr key={s.shedding + s.generation} className="border-t border-line">
                  <td className="px-5 py-2">{s.shedding}</td>
                  <td className="px-3 py-2">{s.generation}</td>
                  <td className={`px-3 py-2 text-right font-semibold tabular ${s.latestR > 1 ? "text-coral" : "text-sage"}`}>{s.latestR.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {r.warnings.length > 0 && (
        <ul className="rounded-xl border border-warn/30 bg-warn-soft px-5 py-3 text-sm text-warn">
          {r.warnings.map((w) => <li key={w}>• {w}</li>)}
        </ul>
      )}
      <p className="text-xs text-muted tabular">
        {r.observed.length} samples · {r.iterations} Richardson–Lucy iterations · relative misfit {(r.misfit * 100).toFixed(1)}% · computed in {r.ms} ms
      </p>
    </div>
  );
}
