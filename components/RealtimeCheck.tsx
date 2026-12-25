import rt from "@/data/realtime.json";

const pct = (x: number | null) => (x === null ? "–" : `${Math.round(x * 100)}%`);

type Site = { id: string; label: string; weeks: number; confident: number; heldDirection: number; flipped: number; confDirN: number; confDirHit: number };
export const REALTIME = rt as unknown as {
  lagWeeks: number;
  overall: { weeks: number; confidentShare: number; heldDirection: number; flipped: number; directionVsAdmissions: number; directionWeeks: number; confidentDirectionVsAdmissions: number; confidentDirectionWeeks: number };
  sites: Site[];
};

/** What the app would have said at the time, week by week, using only the data available then (scripts/realtime-check.ts). */
export function RealtimeCheck() {
  const o = REALTIME.overall;
  return (
    <section className="figure" aria-labelledby="rt-h">
      <h2 id="rt-h" className="text-2xl">What it would have said at the time</h2>
      <p className="mt-1 max-w-3xl text-muted">
        The check above uses settled estimates. Here every plant was replayed week by week with only the data available on each
        week&apos;s last day, exactly as the explorer&apos;s &quot;Analyse up to&quot; control does: {o.weeks.toLocaleString("en-US")} weekly calls in all.
      </p>
      <table className="mt-4 w-full max-w-3xl border-y-2 border-ink text-left">
        <caption className="sr-only">Real-time calls compared with settled estimates and hospital admissions</caption>
        <tbody>
          <tr className="border-b border-line">
            <th scope="row" className="py-3 pr-4 align-top font-normal">
              Weeks with a growing or shrinking call
              <span className="block text-sm text-muted">the rest said &quot;can&apos;t tell yet&quot;</span>
            </th>
            <td className="num py-3 text-right align-top text-2xl font-semibold">{pct(o.confidentShare)}</td>
          </tr>
          <tr className="border-b border-line">
            <th scope="row" className="py-3 pr-4 align-top font-normal">
              Of those calls, the settled estimate later pointed the same way
              <span className="block text-sm text-muted">{pct(o.flipped)} were later confidently reversed</span>
            </th>
            <td className="num py-3 text-right align-top text-2xl font-semibold text-brand">{pct(o.heldDirection)}</td>
          </tr>
          <tr className="border-b border-line">
            <th scope="row" className="py-3 pr-4 align-top font-normal">
              Growing or shrinking calls that matched admissions {REALTIME.lagWeeks} weeks later
              <span className="block text-sm text-muted">{o.confidentDirectionWeeks} calls in weeks when admissions rose or fell by 10% or more</span>
            </th>
            <td className="num py-3 text-right align-top text-2xl font-semibold">{pct(o.confidentDirectionVsAdmissions)}</td>
          </tr>
          <tr>
            <th scope="row" className="py-3 pr-4 align-top font-normal">
              Every week&apos;s leaning (Rₑ above or below 1, whatever the range) against admissions
              <span className="block text-sm text-muted">{o.directionWeeks} weeks; a coin would score 50%</span>
            </th>
            <td className="num py-3 text-right align-top text-2xl font-semibold">{pct(o.directionVsAdmissions)}</td>
          </tr>
        </tbody>
      </table>
      <p className="mt-4 max-w-3xl">
        So a growing or shrinking call made on the day almost never reverses, and it is the call to act on. When the page says
        &quot;can&apos;t tell yet&quot;, the leaning of Rₑ is only a little better than a coin, so wait for more samples.
      </p>
      <details className="mt-4">
        <summary className="cursor-pointer py-2 font-semibold underline-offset-4 hover:underline">Every plant, one row each</summary>
        <div className="relative mt-2 overflow-x-auto">
          <table className="num w-full min-w-[36rem] text-left">
            <thead className="border-b border-ink text-sm text-muted">
              <tr>
                <th scope="col" className="py-1 pr-3">Plant</th>
                <th scope="col" className="py-1 pr-3">Weekly calls</th>
                <th scope="col" className="py-1 pr-3">Growing or shrinking</th>
                <th scope="col" className="py-1 pr-3">Held when settled</th>
                <th scope="col" className="py-1">Matched admissions</th>
              </tr>
            </thead>
            <tbody>
              {REALTIME.sites.map((s) => (
                <tr key={s.id} className="border-t border-line">
                  <td className="py-1 pr-3 font-sans">{s.label}</td>
                  <td className="py-1 pr-3">{s.weeks}</td>
                  <td className="py-1 pr-3">{s.confident}</td>
                  <td className="py-1 pr-3">{s.confident ? pct(s.heldDirection / s.confident) : "–"}</td>
                  <td className="py-1">{s.confDirN ? `${pct(s.confDirHit / s.confDirN)} of ${s.confDirN}` : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="mt-4 text-sm text-muted">
        Method: 12-month window ending on each admissions week&apos;s last day, the same pipeline and bootstrap as the app, default kernel and
        interval. &quot;Held&quot; compares the call with the full-history estimate for the same infection date. Rebuild with{" "}
        <code>npx tsx scripts/realtime-check.ts</code>.
      </p>
    </section>
  );
}
