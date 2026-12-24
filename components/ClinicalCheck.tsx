import clinical from "@/data/clinical.json";
import adm from "@/data/admissions.json";

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Wastewater-derived Rₑ against state hospital admissions (computed by scripts/clinical-check.ts). */
export function ClinicalCheck() {
  const c = clinical as unknown as {
    lagWeeks: number; medianR: number; overall: { directionRe: number; directionWastewater: number; weeks: number };
    sites: { id: string; label: string; state: string; bestLagWeeks: number; rInfections: number; directionRe: number; directionWastewater: number; directionWeeks: number }[];
  };
  return (
    <section className="card p-5 sm:p-6" aria-labelledby="clin-h">
      <h2 id="clin-h" className="text-xl font-semibold">Checked against real hospital data</h2>
      <p className="mt-1 max-w-3xl text-sm text-muted">
        For every bundled plant, the whole history was run through the same pipeline and compared with its state&apos;s weekly new COVID-19
        hospital admissions from CDC&apos;s National Healthcare Safety Network. Only weeks when admissions clearly rose or fell (by 10% or
        more) are scored.
      </p>
      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg bg-paper p-4">
          <dt className="text-sm text-muted">Rₑ pointed the same way as admissions {c.lagWeeks} weeks later</dt>
          <dd className="mt-1 text-3xl font-semibold tabular text-brand">{pct(c.overall.directionRe)}</dd>
          <dd className="text-xs text-muted tabular">of {c.overall.weeks.toLocaleString()} plant-weeks · raw wastewater trend: {pct(c.overall.directionWastewater)} · a coin: 50%</dd>
        </div>
        <div className="rounded-lg bg-paper p-4">
          <dt className="text-sm text-muted">Typical lead over admissions</dt>
          <dd className="mt-1 text-3xl font-semibold tabular">{c.lagWeeks} weeks</dd>
          <dd className="text-xs text-muted">median of each plant&apos;s best lag (range {Math.min(...c.sites.map((s) => s.bestLagWeeks))}–{Math.max(...c.sites.map((s) => s.bestLagWeeks))})</dd>
        </div>
        <div className="rounded-lg bg-paper p-4">
          <dt className="text-sm text-muted">Correlation of weekly growth</dt>
          <dd className="mt-1 text-3xl font-semibold tabular">r = {c.medianR.toFixed(2)}</dd>
          <dd className="text-xs text-muted">median across plants, infections vs admissions at each plant&apos;s best lag</dd>
        </div>
      </dl>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-medium">Every plant</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left tabular">
            <thead className="text-xs uppercase tracking-wide text-muted">
              <tr><th className="py-1 pr-3">Plant</th><th className="py-1 pr-3">Best lag</th><th className="py-1 pr-3">r</th><th className="py-1 pr-3">Rₑ direction right</th><th className="py-1 pr-3">Wastewater trend right</th><th className="py-1">Weeks scored</th></tr>
            </thead>
            <tbody>
              {c.sites.map((s) => (
                <tr key={s.id} className="border-t border-line">
                  <td className="py-1 pr-3">{s.label}</td><td className="py-1 pr-3">{s.bestLagWeeks} wk</td><td className="py-1 pr-3">{s.rInfections.toFixed(2)}</td>
                  <td className="py-1 pr-3">{pct(s.directionRe)}</td><td className="py-1 pr-3">{pct(s.directionWastewater)}</td><td className="py-1">{s.directionWeeks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="mt-4 text-xs text-muted">
        Limits: one plant is compared with a whole state, so agreement for a matching hospital area is likely higher. These are settled
        estimates that use data on both sides of each week, not what the app could say in real time. The common lag was chosen as the
        median of the plants&apos; best lags. Admissions: {(adm as { source: string }).source}. Weeks with under 80% of hospitals reporting are dropped.
      </p>
    </section>
  );
}
