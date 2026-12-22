import Link from "next/link";
import { HeroDemo } from "@/components/HeroDemo";

export default function Home() {
  return (
    <>
      <section className="border-b border-line bg-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 lg:grid-cols-2 lg:items-center lg:py-16">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-brand">Wastewater epidemiology, computed</p>
            <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
              From sewage samples to <span className="text-brand">when people got infected</span>, and whether it&apos;s growing.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              Wastewater covers everyone in a community, tested or not, but its signal lags and blurs infections by days. SewerSignal
              undoes that blur with a deconvolution, rebuilds the infection curve, and estimates the effective reproduction number
              Rₑ for 16 real US treatment plants or your own data.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/explore" className="btn btn-primary !px-5 !py-3 text-base">Explore a plant</Link>
              <Link href="/lab" className="btn btn-ghost !px-5 !py-3 text-base">Check it against known answers</Link>
            </div>
          </div>
          <HeroDemo />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12">
        <h2 className="text-2xl font-semibold tracking-tight">The pipeline</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-4">
          {[
            ["Smooth", "Robust LOESS on log concentration, with a window of at least four weeks that widens when sampling is sparse."],
            ["Deconvolve", "Richardson–Lucy (EM) with a light smoothing step, against an infection-to-shedding kernel: incubation plus faecal shedding."],
            ["Estimate Rₑ", "Renewal equation with a gamma generation interval. Scale-free, so it doesn't need to know how much each person sheds."],
            ["Quantify doubt", "Block bootstrap of residuals, a provisional zone at the right edge, and a kernel/interval sensitivity check."],
          ].map(([t, d], i) => (
            <li key={t} className="card p-5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">{i + 1}</span>
              <h3 className="mt-3 font-semibold">{t}</h3>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Why it matters</h2>
            <p className="mt-3 text-muted">
              With far less clinical testing than earlier in the pandemic, case counts say little about community spread. CDC&apos;s National
              Wastewater Surveillance System published SARS-CoV-2 RNA levels from hundreds of US plants, but a concentration doesn&apos;t say
              when people were infected or whether spread is accelerating. Huisman et al. (2022) showed that deconvolving wastewater gives Rₑ
              estimates about as consistent with case-based estimates as those are with each other. Until now, that has needed research code.
            </p>
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Built to be checked</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
              <li>A validation lab where the true R is known, with error, direction accuracy and interval coverage shown live.</li>
              <li>A &quot;robust&quot; badge only when every kernel and interval combination agrees on growth or decline.</li>
              <li>A time-travel control to replay what the method would have said on any past date.</li>
              <li>An automated test suite: gamma CDFs, renewal-equation identities, pulse recovery and end-to-end simulations.</li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
