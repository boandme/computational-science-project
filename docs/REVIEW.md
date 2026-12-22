# Review (strict judge pass)

| Criterion | Score | Notes |
|---|---|---|
| Creativity | 8 | Interactive wastewater-to-Rₑ pipeline for real NWSS plants, with time travel and a built-in validation lab |
| Technical understanding | 9 | Inverse problem handled with EM/EMS deconvolution, adaptive LOESS, renewal Rₑ, block bootstrap; all from scratch |
| Scientific reasoning | 9 | Kernels and generation intervals from Huisman 2022 and Ganyani 2020 (both opened and checked); scale-invariance used and tested; limits stated |
| Real-world application | 8 | Health departments, schools, hospitals; works on uploaded data |

Weaknesses found and fixed:
1. Deconvolution amplified noise (Rₑ error ~0.25 on simulations). Fixed with an EMS smoothing step and a wider adaptive LOESS window (error ~0.056 over 5 noise draws).
2. Microbial-normalised plants were quantised by a rounding bug in the data script. Fixed with significant-figure rounding and data rebuilt.
3. Real-data Rₑ wiggles were easy to over-read. Added an explanation under the chart, provisional shading, and the "robust" rule requiring all four kernel/interval combinations to agree.

Also: bootstrap made 50x faster (O(n³) bug in LOESS robustness pass). The SDs of the Ganyani generation intervals (1.72, 1.51 d) were confirmed from the full text.
Checks: build passes, 11/11 tests pass, no secrets, API rejects bad input (400/404), time travel and option changes verified with Playwright.
