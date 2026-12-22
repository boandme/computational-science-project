# SewerSignal: infections and Rt from the sewer, for any US treatment plant

## Problem
Since clinical COVID-19 testing collapsed, wastewater is one of the few signals that still covers
everyone in a community, tested or not. CDC's National Wastewater Surveillance System (NWSS)
published SARS-CoV-2 RNA concentrations for hundreds of US treatment plants (public dataset
"NWSS Public SARS-CoV-2 Concentration in Wastewater Data", data.cdc.gov g653-rqe2, archived Sept
2025). But a raw concentration answers neither of the questions a health department or a school
board asks: *when were people actually infected*, and *is the outbreak growing* (Re > 1)?

Two things get in the way:
1. **Delay and blur.** People shed virus into wastewater over days to weeks after infection, so the
   signal is the infection curve convolved with a shedding-load distribution: it lags and smears.
2. **Noise.** Sample-to-sample variation is large.

Huisman et al. (Environ Health Perspect 2022, [PMC9135136](https://pmc.ncbi.nlm.nih.gov/articles/PMC9135136))
showed that wastewater can be smoothed (LOESS, 21-day window), deconvolved with a shedding-load
kernel (incubation gamma mean 5.3 d / SD 3.2 d plus a shedding gamma mean 6.7 d / SD 7.0 d) to a time series
*proportional* to infection incidence, and turned into Re estimates that were about as consistent
with case-based Re as case-based estimates are with each other. Their point that "the inference of
the Re point estimate from an infection incidence is independent of the magnitude of this incidence"
is why this works without knowing how much each person sheds.

The existing tools are R packages (for example `ern`, PHAC) and research code. I found no
interactive tool where anyone can pick a US plant and see this.

## Who it helps
Local health departments and school or hospital infection-control staff without a modelling team;
journalists; students learning inverse problems and epidemic models.

## Solution
A web app:
- **Pick a plant** from a bundled, credited subset of NWSS sites (several states, multi-year history).
- **Pipeline (server API):** log-concentration → robust smoothing → **non-negative, regularised
  deconvolution** of the shedding kernel (Richardson–Lucy / EM, the same family as Huisman et al.,
  with the stopping point chosen by a discrepancy criterion) → **relative infection incidence** →
  **Re by the renewal equation** (Cori method with a gamma generation interval) → **block-bootstrap
  uncertainty**.
- **Shows the lag**: raw signal vs reconstructed infections, so you see infections peaked days before
  the wastewater did.
- **Sensitivity panel**: swap shedding kernels (Benefield vs Han, as in Huisman's sensitivity
  analysis) and generation intervals, and see which conclusions are robust.
- **Validation lab**: simulate an epidemic with known Re, push it through a shedding kernel and noise,
  and check that the pipeline recovers the true Re (coverage of intervals, timing error).
  The same tests run in the test suite.
- **Upload your own CSV** (date, concentration) to run the same pipeline.

## Novelty
Searches: "wastewater SARS-CoV-2 deconvolution infection incidence effective reproduction number web app
interactive tool", "wastewater Rt estimator devpost OR github NWSS sewershed". I found methods papers
(Huisman 2022; CoWWAn; Bayesian nonparametric LA; NY methods comparison 2025) and the `ern` R package,
but no hosted interactive tool for NWSS plants with built-in validation.

## Ideas considered
1. SewerSignal: wastewater → infections → Re for NWSS plants (chosen)
2. Browser IMRT inverse-planning teaching tool (beam-weight optimisation)
3. Kidney paired-donation exchange optimiser (cycles + chains ILP)
4. Mass-casualty patient distribution optimiser
5. AED placement maximal-coverage optimiser
6. Antibiotic dosing vs resistance (mutant selection window) simulator
7. School measles outbreak branching-process simulator (UT Austin tool exists)
8. Hearing noise-dose calculator

## Scoring (criteria unweighted: creativity, technical understanding, scientific reasoning, real-world application; 0-10)
| Idea | Creativity | Technical | Scientific reasoning | Real-world | Mean |
|---|---|---|---|---|---|
| SewerSignal | 8 | 9 | 9 | 9 | **8.75** |
| IMRT teaching | 8 | 9 | 8 | 6 | 7.75 |
| Kidney exchange | 7 | 8 | 7 | 8 | 7.50 |
| AED placement | 7 | 7 | 7 | 8 | 7.25 |

## Critique and refinement
**Round 1. "Deconvolution amplifies noise; you'll get garbage spikes."** Smooth first on the log scale,
use non-negative Richardson–Lucy with a principled stopping rule, and report bootstrap bands. A
validation lab with known truth shows how well it works and where it fails (e.g. at the right edge).

**Round 2. "You can't know absolute infections; shedding per person varies a lot."** Report a
relative incidence index plus Re, which doesn't depend on the scale. Never claim case counts.

**Round 3. "Right-edge estimates are unreliable and kernels are uncertain."** Shade the most recent
~10 days as provisional, offer kernel and generation-interval sensitivity, and show a "robust
conclusion" badge only when Re's interval is above or below 1 under every kernel choice.

## Final scope
Next.js + TypeScript + Tailwind. `/` landing, `/explore` (plant picker + pipeline charts),
`/lab` (simulation validation), `/upload`, `/method`. `lib/` smoothing, kernels, Richardson–Lucy,
renewal Re, bootstrap, simulator, all tested. API `POST /api/analyze`, `GET /api/sites`.
Data: bundled JSON subset of NWSS g653-rqe2 (+ population served from 2ew6-ywp6), credited to CDC NWSS.
