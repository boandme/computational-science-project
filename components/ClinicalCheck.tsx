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
    <section className="figure" aria-labelledby="clin-h">
      <h2 id="clin-h" className="text-2xl">Checked against real hospital data</h2>
      <p className="mt-1 max-w-3xl text-muted">
        For every bundled plant, the whole history was run through the same pipeline and compared with its state&apos;s weekly new COVID-19
        hospital admissions from CDC&apos;s National Healthcare Safety Network. Only weeks when admissions clearly rose or fell (by 10% or
        more) are scored.
      </p>
      <table className="mt-4 w-full max-w-3xl border-y-2 border-ink text-left">
        <caption className="sr-only">Summary of the hospital admissions check</caption>
        <tbody>
          <tr className="border-b border-line">
            <th scope="row" className="py-3 pr-4 align-top font-normal">
              Rₑ pointed the same way as admissions {c.lagWeeks} weeks later
              <span className="block text-sm text-muted">of {c.overall.weeks.toLocaleString()} plant-weeks; the raw wastewater trend managed {pct(c.overall.directionWastewater)}, a coin 50%</span>
            </th>
            <td className="num py-3 text-right align-top text-2xl font-semibold text-brand">{pct(c.overall.directionRe)}</td>
          </tr>
          <tr className="border-b border-line">
            <th scope="row" className="py-3 pr-4 align-top font-normal">
              Typical lead over admissions
              <span className="block text-sm text-muted">median of each plant&apos;s best lag (range {Math.min(...c.sites.map((s) => s.bestLagWeeks))} to {Math.max(...c.sites.map((s) => s.bestLagWeeks))} weeks)</span>
            </th>
            <td className="num py-3 text-right align-top text-2xl font-semibold">{c.lagWeeks} weeks</td>
          </tr>
          <tr>
            <th scope="row" className="py-3 pr-4 align-top font-normal">
              Correlation of weekly growth
              <span className="block text-sm text-muted">median across plants, infections against admissions at each plant&apos;s best lag</span>
            </th>
            <td className="num py-3 text-right align-top text-2xl font-semibold">r = {c.medianR.toFixed(2)}</td>
          </tr>
        </tbody>
      </table>
      <details className="mt-4">
        <summary className="cursor-pointer py-2 font-semibold underline-offset-4 hover:underline">Every plant, one row each</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="num w-full text-left">
            <thead className="border-b border-ink text-sm text-muted">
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
      <p className="mt-4 text-sm text-muted">
        Limits: one plant is compared with a whole state, so agreement for a matching hospital area is likely higher. These are settled
        estimates that use data on both sides of each week, not what the app could say in real time (the next check replays that). The common lag was chosen as the
        median of the plants&apos; best lags. Admissions: {(adm as { source: string }).source}. Weeks with under 80% of hospitals reporting are dropped.
      </p>
    </section>
  );
}
