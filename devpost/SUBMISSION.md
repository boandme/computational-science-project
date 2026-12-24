# Project name
SewerSignal

# Tagline
Turns SARS-CoV-2 wastewater data from real US treatment plants into when people were infected and whether spread was growing, with a lab that checks the method against known answers.

# About the project

## Inspiration
With far less clinical testing than earlier in the pandemic, case counts say little about how much COVID-19 is spreading. Wastewater doesn't depend on who gets tested: everyone in a sewershed contributes. CDC's National Wastewater Surveillance System (NWSS) published SARS-CoV-2 RNA concentrations from hundreds of US treatment plants.

But a concentration answers neither question a health department or a school actually has: *when were people infected*, and *is it growing?* People shed virus into wastewater for days to weeks after infection, so the signal is a delayed, blurred copy of the infection curve, plus a lot of measurement noise. Huisman et al. (Environmental Health Perspectives, 2022) showed that you can undo that blur with a deconvolution and estimate the effective reproduction number Rₑ from wastewater, with estimates about as consistent with case-based Rₑ as case-based estimates are with each other. The tools that do this are research code and R packages. I wanted anyone to be able to pick a plant and see it, and to be able to check whether to trust it.

## What it does
- **Explore** 16 real US treatment plants in 16 states (NWSS data, 2020–2025). For each it shows: (1) the raw samples with a robust smooth; (2) the reconstructed infection curve next to the wastewater curve, so you can see that infections led the wastewater, typically by 7–11 days at these plants; (3) Rₑ over time with a 90% bootstrap band; (4) a verdict for the latest settled date: growing, shrinking, or can't tell yet, translated into how fast infections were doubling or halving (for Dane County, WI on Aug 19, 2025: Rₑ 1.23, doubling about every 17 days, 90% range 13 to over 100 days).
- **Time travel.** Move the "analyse up to" date back and the whole pipeline re-runs as if that were the last day of data, so you can see what it would have said at the time.
- **Sensitivity.** The latest Rₑ is recomputed under two shedding kernels and two generation intervals. A "robust" badge appears only when all four agree on the direction.
- **Checked against hospital data.** Every plant's full history was run through the same pipeline and compared with its state's weekly new COVID-19 hospital admissions (CDC NHSN). Over 1,520 plant-weeks when admissions clearly rose or fell, Rₑ pointed the same way as admissions two weeks later 72% of the time (the raw wastewater trend: 69%; a coin: 50%). The median plant's weekly growth correlated with admissions growth at r = 0.35, with the best lead between 0 and 4 weeks. One plant against a whole state is a rough match, and these are settled estimates, not real-time ones; the Validation lab page says so next to the numbers.
- **Validation lab.** Simulate an epidemic with a known R (renewal equation), pass it through the shedding kernel, sample it 1–7 times a week with noise, and analyse it blind. It shows the true R next to the estimate, with mean absolute error, direction accuracy and interval coverage. You can also deliberately analyse with the wrong kernel to see what misspecification does.
- **Your data.** Paste or upload a CSV of date and concentration to run the same pipeline.

## Scientific principles
1. **Forward model.** The concentration is proportional to Σ K(k)·I(t−k): infections I convolved with an infection-to-shedding kernel K. K is an incubation period (gamma, mean 5.3 d, SD 3.2 d) convolved with faecal shedding after symptom onset (gamma, mean 6.7 d, SD 7.0 d, Benefield et al.), as in Huisman et al.'s main analysis. Their alternative (Han et al., mean 4.7 d, SD 1.7 d) is the sensitivity option.
2. **Smoothing.** Log concentrations are smoothed by local linear regression (LOESS, tricube weights) with a bisquare robustness pass. The window is at least 28 days and widens for sparsely sampled plants.
3. **Deconvolution** is an ill-posed inverse problem: small wiggles in the signal turn into wild swings in the infection curve. I used Richardson–Lucy, the expectation–maximisation algorithm for non-negative deconvolution, with a small smoothing step after every iteration (the EMS variant), which regularises the solution.
4. **Effective reproduction number** comes from the renewal equation: Rₑ(t) = ΣI(s) / Σ_s Σ_k w(k)·I(s−k) over a 7-day window, with a gamma generation interval (mean 5.20 d, SD 1.72 d; alternative mean 3.95 d, SD 1.51 d; Ganyani et al. 2020). Multiplying I by any constant cancels out, so nobody needs to know how much virus each person sheds.
5. **Uncertainty.** A block bootstrap of residuals re-runs the whole pipeline 40 times. Infection days whose shedding has not yet fully arrived in the sewer are marked provisional (coverage < 75%) or hidden (< 30%).
6. **Doubling time.** Rₑ is turned into a daily growth rate r by solving the Euler–Lotka relation for the same discrete generation interval the renewal estimate uses, Rₑ = 1 / Σ_k w(k)·e^(−r·k) (Wallinga and Lipsitch's R = 1/M(−r)), then into a doubling or halving time ln 2 / |r|. The ends of the Rₑ range give the range of doubling times. A test checks that it recovers r exactly on an exponential epidemic.

## How we built it
I built it as a Next.js (App Router, TypeScript) app with Tailwind CSS. All the numerical work is custom TypeScript with no maths libraries: a Lanczos log-gamma and incomplete-gamma CDF to discretise the kernels, LOESS with binary-searched windows, Richardson–Lucy/EMS, the renewal estimator, a seeded PRNG and the bootstrap. It lives in three API route handlers: `/api/analyze` (a plant or uploaded series), `/api/sites` and `/api/simulate`. The live site is a static build on GitHub Pages that runs them in the browser. A full analysis with 40 bootstrap refits and the four-way sensitivity check takes about 0.3 seconds. The charts are custom SVG.

The data comes from CDC's public NWSS SARS-CoV-2 concentration dataset on data.cdc.gov (g653-rqe2, archived September 2025), with site metadata from dataset 2ew6-ywp6. A Python script downloads and rebuilds the bundled subset, so it is reproducible.

There are 17 automated tests (Vitest). The gamma CDF is checked against closed forms. The renewal estimator returns the exact R of an exponential epidemic and doesn't change when incidence is rescaled. Deconvolution recovers the timing of a blurred pulse to within 2 days. End to end on a simulated epidemic, the mean absolute error in Rₑ must be below 0.08 and the direction must be right on more than 85% of settled days. Averaged over five noise draws of the default scenario, the error is about 0.056 and the direction is right on about 94% of settled days.

## Challenges we ran into
- **Deconvolution amplifying noise.** My first version reproduced the smoothed signal almost perfectly and gave nonsense: Rₑ jumping between 0.5 and 1.7 every few days on a simulation whose true R changed only a few times. Adding the EMS smoothing step and tuning it in the validation lab brought the error from about 0.25 down to about 0.05.
- **Sparse sampling.** Most plants sample about twice a week, and the 21-day smoothing window from the literature had too few points per window. I made the window adapt to sampling density and measured the trade-off in the lab.
- **A data bug I almost shipped.** Plants normalised to a faecal marker report tiny numbers (around 0.0004), and my data script rounded to four decimals, turning real measurements into a staircase. I caught it because a chart looked wrong, and switched to significant-figure rounding.
- **Performance.** The first bootstrap took 15 seconds on a daily-sampled plant, because my LOESS robustness pass re-fitted the whole curve for every point (O(n³)). Fixing that and binary-searching the windows brought it to about 0.3 seconds.
- **Honest uncertainty.** The bootstrap only captures measurement noise. The lab shows that true R falls inside the 90% band only about 50–70% of the time, mostly near sudden changes that smoothing blurs. I report that plainly instead of claiming calibrated intervals.

## Accomplishments that we're proud of
- A complete inverse-problem pipeline, written from first principles, running on real public data from 16 plants.
- A built-in validation lab, so judges and users can see when the method works and when it doesn't, plus a check against real hospital admissions in all 16 states.
- The sensitivity check and "robust" badge: the app says "can't tell yet" more often than it says "growing".
- Time travel to replay what the method would have said on any past date.

## What I learned
- How convolution models describe delayed surveillance signals, why deconvolution is ill-posed, and how regularisation (EMS smoothing, wider windows) trades bias for variance.
- The renewal equation and why the scale-free Rₑ estimate makes wastewater useful despite unknown shedding per person.
- That validation on synthetic data with a known answer is essential for any inverse method, and that it shows the limits as clearly as the successes.

## What's next
- Live data from CDC's current wastewater dataset (j9g8-acpt) as it updates.
- Influenza A and RSV, which NWSS also tracks, with their own shedding kernels.
- Comparison with hospital admissions for each plant's own service area instead of the whole state.
- Proper Bayesian uncertainty, for example a renewal-equation model fitted directly to wastewater, as in recent methods papers.

## Real-world applications
- Local health departments without modelling staff, deciding when to issue advisories or boost vaccination outreach.
- Hospitals and schools planning for surges.
- Teaching inverse problems and epidemic modelling with real data and a lab where the answer is known.

# Technologies used
Next.js, React, TypeScript, Tailwind CSS, Node.js, SVG, Python (data preparation), Vitest, Playwright, GitHub Pages, CDC NWSS open data (Socrata API)

# References and data
1. Huisman JS, Scire J, Caduff L, Fernandez-Cassi X, Ganesanandamoorthy P, Kull A, Scheidegger A, Stachler E, Boehm AB, Hughes B, et al. Wastewater-based estimation of the effective reproductive number of SARS-CoV-2. Environ Health Perspect. 2022;130(5):057011. https://pmc.ncbi.nlm.nih.gov/articles/PMC9135136
2. Ganyani T, Kremer C, Chen D, Torneri A, Faes C, Wallinga J, Hens N. Estimating the generation interval for coronavirus disease (COVID-19) based on symptom onset data, March 2020. Euro Surveill. 2020;25(17):2000257. https://doi.org/10.2807/1560-7917.ES.2020.25.17.2000257
3. Centers for Disease Control and Prevention. NWSS Public SARS-CoV-2 Concentration in Wastewater Data (data.cdc.gov dataset g653-rqe2) and NWSS metric data (2ew6-ywp6). https://data.cdc.gov/Public-Health-Surveillance/NWSS-Public-SARS-CoV-2-Concentration-in-Wastewater/g653-rqe2
4. Wallinga J, Lipsitch M. How generation intervals shape the relationship between growth rates and reproductive numbers. Proc Biol Sci. 2007;274(1609):599–604. https://pmc.ncbi.nlm.nih.gov/articles/PMC1766383
5. Centers for Disease Control and Prevention, National Healthcare Safety Network. Weekly Hospital Respiratory Data (HRD) Metrics by Jurisdiction. data.cdc.gov dataset ua7e-t2fy (public domain). https://data.cdc.gov/d/ua7e-t2fy

The data is public and aggregated at treatment-plant level, with no personal information. SewerSignal is an independent tool, not a CDC product.

# Built with
Next.js, React, TypeScript, Tailwind CSS, Node.js, SVG, Python, Vitest, Playwright, GitHub Pages

# Links
- GitHub: https://github.com/boandme/sewersignal
- Website: https://boandme.github.io/sewersignal/
