# SewerSignal

**Live site: https://boandme.github.io/sewersignal/**

For local health departments and hospital planners deciding whether COVID-19 is picking up in their area. SewerSignal turns a
treatment plant's SARS-CoV-2 wastewater samples into when people were infected and a weekly call: growing, shrinking or can't
tell yet. Each call comes with its 90% range, the last eight weekly calls, what to do next, and how often that plant's calls
matched its state's hospital admissions two weeks later. A one-page weekly brief prints from the explorer.

![The explorer: this week's call, the last 8 weeks and what to do next](docs/screenshots/02-explore-verdict.png)

## How it works
Outlier-resistant LOESS smoothing of log concentration, Richardson-Lucy (EMS) deconvolution of an infection-to-shedding kernel,
renewal-equation Rₑ, block-bootstrap uncertainty, a check across kernels and generation intervals, and a validation lab with
simulated epidemics of known R. A call is made only when the whole 90% range sits above or below 1.

## Run it
```bash
npm install
npm run dev        # http://localhost:3000
npm test           # kernels, deconvolution, renewal equation, end-to-end recovery tests
```

- `lib/kernels.ts`: gamma CDF/PMF, shedding and generation-interval kernels
- `lib/pipeline.ts`: LOESS, Richardson–Lucy, renewal Rₑ, bootstrap, `analyze()`
- `lib/simulate.ts`: synthetic epidemics for validation
- `lib/weekly.ts`: the weekly calls and how long the current call has held; `lib/export.ts`: the daily estimates as CSV
- `data/realtime.json`: every plant replayed week by week with only the data available at the time (`npx tsx scripts/realtime-check.ts`, several minutes)
- `app/api/analyze`, `app/api/sites`, `app/api/simulate`: API route handlers
- `data/sites.json`: 16 US treatment plants from CDC NWSS (`scripts/fetch-data.py` then `scripts/build-data.py` rebuilds it)
- `data/admissions.json`, `data/clinical.json`: state weekly COVID-19 admissions (CDC NHSN, `python3 scripts/fetch-admissions.py`) and the comparison shown on the Validation lab page (`npx tsx scripts/clinical-check.ts`; helpers in `lib/clinical.ts`)

Data: CDC National Wastewater Surveillance System, "NWSS Public SARS-CoV-2 Concentration in Wastewater Data" (data.cdc.gov g653-rqe2,
archived September 2025) and site metadata from dataset 2ew6-ywp6. Hospital admissions: CDC NHSN Weekly Hospital Respiratory Data (data.cdc.gov ua7e-t2fy, public domain). Public, aggregated, no personal data.

Hosted on GitHub Pages: every push to `main` builds the static site, where the API handlers (`route.api.ts`) run in the browser. On a Node host, `npm run build && npm start` serves the same handlers as API routes. No environment variables.

## Limits
- Estimates are relative (an index), not case counts, and the last ten days are provisional.
- The hospital comparison sets one plant against a whole state. Replayed in real time, only about a third of weeks give a
  growing or shrinking call; those almost never reverse, and they matched admissions two weeks later about two times in three.
- An independent research and teaching tool, not an official CDC product. The bundled data ends in September 2025.
