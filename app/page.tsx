import Link from "next/link";
import { HeroDemo } from "@/components/HeroDemo";
import clinical from "@/data/clinical.json";
import rt from "@/data/realtime.json";

const STEPS = [
  ["Smooth", "LOESS on log concentration, with outliers down-weighted, over a window of at least four weeks that widens when sampling is sparse.", "Single samples are noisy; one high reading shouldn't flip the call."],
  ["Deconvolve", "Richardson-Lucy (EM) with a light smoothing step, against an infection-to-shedding kernel (incubation plus faecal shedding).", "Wastewater lags infections by about 10 days. This moves the curve back to when people were infected."],
  ["Estimate Rₑ", "The renewal equation with a gamma generation interval.", "It measures growth, so it doesn't need to know how much RNA each person sheds."],
  ["Show the doubt", "A block bootstrap of residuals, a provisional zone for the last ten days, and a check across kernels and intervals.", "A call is only made when the whole 90% range sits on one side of 1."],
];

export default function Home() {
  const c = clinical as unknown as { lagWeeks: number; overall: { directionRe: number; directionWastewater: number; weeks: number } };
  return (
    <>
      <section className="border-b border-line">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-12 lg:grid-cols-[5fr_7fr] lg:py-14">
          <div>
            <h1 className="text-5xl leading-[1.05] sm:text-6xl">Wastewater, read back to when people were infected</h1>
            <p className="mt-6 max-w-xl text-lg">
              For local health departments and hospital planners deciding whether COVID-19 is picking up. SewerSignal turns a treatment
              plant&apos;s SARS-CoV-2 samples into an infection curve and a weekly call: growing, shrinking or can&apos;t tell yet.
            </p>
            <p className="mt-4 max-w-xl text-muted">
              Each call comes with its 90% range, the last eight weeks, and how often this plant&apos;s calls have matched its state&apos;s
              hospital admissions two weeks later. 16 US plants are bundled, or bring your own samples.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-6">
              <Link href="/explore" className="btn btn-primary !px-6 text-lg">See this week&apos;s call for a plant</Link>
              <Link href="/upload" className="link">Use your own samples</Link>
            </div>
          </div>
          <HeroDemo />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12" aria-labelledby="check-h">
        <div className="grid gap-8 lg:grid-cols-[5fr_7fr]">
          <h2 id="check-h" className="text-3xl">Checked against hospital admissions</h2>
          <div>
            <p className="text-lg">
              Across {c.overall.weeks.toLocaleString("en-US")} plant-weeks when state admissions clearly rose or fell, a growing or
              shrinking Rₑ pointed the same way as admissions {c.lagWeeks} weeks later{" "}
              <strong className="tabular">{Math.round(c.overall.directionRe * 100)}%</strong> of the time. The raw wastewater trend managed{" "}
              <span className="tabular">{Math.round(c.overall.directionWastewater * 100)}%</span>, and a coin 50%.
            </p>
            <p className="mt-3 text-muted">
              Replayed week by week with only the data available at the time, {Math.round(rt.overall.heldDirection * 100)}% of growing or
              shrinking calls still pointed the same way once the data settled.
            </p>
            <p className="mt-3 text-muted">
              Admissions: CDC National Healthcare Safety Network. One plant is compared with a whole state. <Link className="link" href="/lab">See every plant and the simulation checks</Link>
            </p>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-paper" aria-labelledby="how-h">
        <div className="mx-auto max-w-7xl px-4 py-12">
          <h2 id="how-h" className="text-3xl">How a call is made</h2>
          <dl className="mt-6 divide-y divide-line border-y-2 border-ink bg-white sm:hidden">
            {STEPS.map(([t, d, w]) => (
              <div key={t} className="px-3 py-4">
                <dt className="font-head text-lg font-semibold">{t}</dt>
                <dd>{d}</dd>
                <dd className="mt-1 text-muted">{w}</dd>
              </div>
            ))}
          </dl>
          <div className="relative mt-6 hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[40rem] border-t-2 border-ink bg-white text-left">
              <thead className="border-b border-ink text-sm text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2 font-semibold">Step</th>
                  <th scope="col" className="px-4 py-2 font-semibold">What it does</th>
                  <th scope="col" className="px-4 py-2 font-semibold">Why it matters for the call</th>
                </tr>
              </thead>
              <tbody>
                {STEPS.map(([t, d, w]) => (
                  <tr key={t} className="border-b border-line">
                    <th scope="row" className="whitespace-nowrap px-4 py-3 align-top font-head text-lg font-semibold">{t}</th>
                    <td className="px-4 py-3 align-top">{d}</td>
                    <td className="px-4 py-3 align-top text-muted">{w}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4"><Link className="link" href="/method">The full method, with every equation</Link></p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12" aria-labelledby="why-h">
        <div className="grid gap-8 lg:grid-cols-[5fr_7fr]">
          <h2 id="why-h" className="text-3xl">Why wastewater</h2>
          <p className="text-muted">
            With far less clinical testing than earlier in the pandemic, case counts say little about community spread. CDC&apos;s National
            Wastewater Surveillance System published SARS-CoV-2 RNA levels from hundreds of US plants, but a concentration doesn&apos;t say
            when people were infected or whether spread is speeding up. Huisman et al. (2022) showed that deconvolving wastewater gives Rₑ
            estimates about as consistent with case-based estimates as those are with each other. SewerSignal does that in the browser,
            with no research code to install.
          </p>
        </div>
      </section>
    </>
  );
}
