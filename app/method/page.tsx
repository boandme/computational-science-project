import type { Metadata } from "next";
import clinical from "@/data/clinical.json";
import rt from "@/data/realtime.json";

export const metadata: Metadata = { title: "Method · SewerSignal" };

function Eq({ children }: { children: React.ReactNode }) {
  return <p className="my-3 overflow-x-auto border border-line bg-paper px-4 py-3 font-mono text-sm">{children}</p>;
}

export default function Method() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-10 leading-relaxed">
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">How SewerSignal turns concentrations into Rₑ</h1>

      <h2 className="mt-10 text-xl font-semibold">1. The forward model</h2>
      <p className="mt-2">
        The RNA load reaching the plant on day t is the sum of what everyone infected on earlier days is shedding:
      </p>
      <Eq>c(t) ∝ Σ_k K(k) · I(t − k)</Eq>
      <p>
        I is daily infections and K is the infection-to-shedding kernel: an incubation period (gamma, mean 5.3 d, SD 3.2 d) convolved
        with faecal shedding after symptom onset (gamma, mean 6.7 d, SD 7.0 d, from Benefield et al.). This is the main kernel of
        Huisman et al. (2022); their sensitivity kernel (Han et al., mean 4.7 d, SD 1.7 d) is available as an alternative. Gamma
        distributions are discretised by CDF differences over 0–40 days.
      </p>

      <h2 className="mt-10 text-xl font-semibold">2. Smoothing</h2>
      <p className="mt-2">
        Log concentrations are smoothed with local linear regression (LOESS, tricube weights) with one bisquare reweighting pass to down-weight
        outliers. Huisman et al. used a 21-day window. Real plant data is noisier than daily lab series, so SewerSignal uses at least a
        28-day window, widened so that each fit holds about 16 samples when sampling is sparse (up to 8 weeks). Wider windows trade
        responsiveness for stability; the validation lab shows the trade-off.
      </p>

      <h2 className="mt-10 text-xl font-semibold">3. Deconvolution</h2>
      <p className="mt-2">
        Recovering I from c is an ill-posed inverse problem: small wiggles in c become large oscillations in I. SewerSignal uses
        Richardson–Lucy, the expectation–maximisation algorithm for non-negative deconvolution (Huisman et al. also used an EM algorithm),
        with a light triangular smoothing after each update (the EMS variant), which regularises the solution:
      </p>
      <Eq>I_new(j) = S[ I(j) · Σ_t K(t − j) · c(t) / ĉ(t)  /  Σ_t K(t − j) ]</Eq>
      <p>
        ĉ is the current estimate re-convolved with K and S is the smoothing step. Infection days whose shedding falls less than 75% inside
        the observed window are marked provisional, and below 30% they aren&apos;t shown, because the most recent infections haven&apos;t
        finished showing up in the sewer yet.
      </p>

      <h2 className="mt-10 text-xl font-semibold">4. Effective reproduction number</h2>
      <p className="mt-2">By the renewal equation, with generation-interval distribution w and a 7-day window:</p>
      <Eq>Rₑ(t) = Σ_(s=t−6..t) I(s)  /  Σ_(s=t−6..t) Σ_k w(k) · I(s − k)</Eq>
      <p>
        This is the point estimate of the Cori method. Multiplying I by any constant cancels, so the unknown amount each person sheds doesn&apos;t
        matter, as Huisman et al. note. The default generation interval is gamma with mean 5.2 d and SD 1.72 d; the alternative has mean 3.95 d
        and SD 1.51 d (both Ganyani et al. 2020). Later variants may have shorter intervals, which would pull Rₑ towards 1. That is one reason
        the sensitivity table exists.
      </p>
      <p className="mt-2">
        Doubling time: the daily growth rate r solves the Euler–Lotka relation for the same discrete generation interval,
      </p>
      <Eq>Rₑ = 1 / Σ_k w(k) · e^(−r·k)   ·   doubling (or halving) time = ln 2 / |r|</Eq>
      <p>which is Wallinga and Lipsitch&apos;s R = 1/M(−r). The ends of the Rₑ range give the range of doubling times.</p>

      <h2 className="mt-10 text-xl font-semibold">5. Uncertainty and sensitivity</h2>
      <ul className="mt-3 list-disc space-y-2 pl-6">
        <li>Residuals of log concentration around the smooth are resampled in blocks of three consecutive samples, the whole pipeline is re-run 40 times, and the 5th–95th percentiles are shown.</li>
        <li>The latest settled Rₑ is labelled growing or shrinking only if its 90% range excludes 1, and described as holding across assumptions only if all four kernel and interval combinations agree.</li>
        <li>The range captures measurement noise, not model error. The validation lab shows coverage falling near sudden changes in R, where smoothing blurs the truth.</li>
      </ul>

      <h2 className="mt-10 text-xl font-semibold">6. Validation</h2>
      <p className="mt-2">
        Synthetic epidemics are generated with the renewal equation, convolved with the kernel, sampled 1–7 times a week with log-normal noise,
        and analysed blind. For the default scenario (2 samples/week, noise SD 0.35) the test suite requires a mean absolute error in Rₑ below
        0.08 and the correct direction on over 85% of settled days. Other tests check the gamma CDF against closed forms, that the renewal
        estimator returns the exact R of an exponential epidemic and is scale-invariant, and that deconvolution recovers the timing of a
        blurred pulse to within 2 days.
      </p>

      <p className="mt-3">
        Against real data: the full history of every plant is compared with its state&apos;s weekly new COVID-19 hospital admissions (CDC NHSN).
        In weeks when admissions changed by 10% or more, the direction of Rₑ (above or below 1) matched the direction of admissions {clinical.lagWeeks} weeks later
        in {Math.round(clinical.overall.directionRe * 100)}% of {clinical.overall.weeks.toLocaleString()} plant-weeks, against {Math.round(clinical.overall.directionWastewater * 100)}% for the raw wastewater trend. Details and limits are on the Validation lab page.
      </p>
      <p className="mt-3">
        Those are settled estimates. To see what the app would have said at the time, every plant was also replayed week by week with
        only the data up to each week&apos;s last day ({rt.overall.weeks.toLocaleString()} weekly calls). {Math.round(rt.overall.confidentShare * 100)}% of weeks gave
        a growing or shrinking call; {Math.round(rt.overall.heldDirection * 100)}% of those pointed the same way once the data settled, and{" "}
        {Math.round(rt.overall.confidentDirectionVsAdmissions * 100)}% matched admissions {rt.lagWeeks} weeks later. The leaning of Rₑ in every week, confident or not,
        matched admissions {Math.round(rt.overall.directionVsAdmissions * 100)}% of the time.
      </p>

      <h2 className="mt-10 text-xl font-semibold">7. Limits</h2>
      <ul className="mt-3 list-disc space-y-1.5 pl-6">
        <li>Relative incidence only: no case counts.</li>
        <li>Shedding kernels come from early-pandemic studies; immunity and variants may change shedding.</li>
        <li>Population mobility, rainfall dilution beyond what normalisation removes, and lab method changes are not modelled.</li>
        <li>The dataset is archived (to September 2025); new data needs the CSV upload.</li>
      </ul>

      <h2 className="mt-10 text-xl font-semibold">References and data</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-6 text-sm">
        <li>Huisman JS, Scire J, Caduff L, et al. Wastewater-based estimation of the effective reproductive number of SARS-CoV-2. <i>Environ Health Perspect</i> 2022;130(5):057011. <a className="text-brand underline" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9135136">PMC9135136</a></li>
        <li>Ganyani T, Kremer C, Chen D, et al. Estimating the generation interval for coronavirus disease (COVID-19) based on symptom onset data, March 2020. <i>Euro Surveill</i> 2020;25(17):2000257. <a className="text-brand underline" href="https://doi.org/10.2807/1560-7917.ES.2020.25.17.2000257">doi:10.2807/1560-7917.ES.2020.25.17.2000257</a></li>
        <li>Centers for Disease Control and Prevention. NWSS Public SARS-CoV-2 Concentration in Wastewater Data. data.cdc.gov dataset g653-rqe2. <a className="text-brand underline" href="https://data.cdc.gov/Public-Health-Surveillance/NWSS-Public-SARS-CoV-2-Concentration-in-Wastewater/g653-rqe2">data.cdc.gov</a></li>
        <li>Wallinga J, Lipsitch M. How generation intervals shape the relationship between growth rates and reproductive numbers. <i>Proc Biol Sci</i> 2007;274(1609):599–604. <a className="text-brand underline" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC1766383">PMC1766383</a></li>
      </ol>
    </article>
  );
}
