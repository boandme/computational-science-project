# SewerSignal

Turns SARS-CoV-2 wastewater concentrations into a reconstructed infection curve and the effective reproduction number Rₑ:
robust LOESS smoothing, Richardson–Lucy (EMS) deconvolution of an infection-to-shedding kernel, renewal-equation Rₑ,
block-bootstrap uncertainty, kernel sensitivity, and a validation lab with simulated epidemics of known R.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # kernels, deconvolution, renewal equation, end-to-end recovery tests
```

- `lib/kernels.ts`: gamma CDF/PMF, shedding and generation-interval kernels
- `lib/pipeline.ts`: LOESS, Richardson–Lucy, renewal Rₑ, bootstrap, `analyze()`
- `lib/simulate.ts`: synthetic epidemics for validation
- `app/api/analyze`, `app/api/sites`, `app/api/simulate`: server API routes
- `data/sites.json`: 16 US treatment plants from CDC NWSS (`scripts/fetch-data.py` then `scripts/build-data.py` rebuilds it)

Data: CDC National Wastewater Surveillance System, "NWSS Public SARS-CoV-2 Concentration in Wastewater Data" (data.cdc.gov g653-rqe2,
archived September 2025) and site metadata from dataset 2ew6-ywp6. Public, aggregated, no personal data.

Deploys to Vercel with no configuration and no environment variables.
