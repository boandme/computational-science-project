import { generationPmf, sheddingKernel } from "./kernels";
import { isoOf, type Obs } from "./pipeline";
import { rng } from "./random";

export interface SimSpec {
  days: number;
  /** R by day (piecewise constant segments) */
  segments: { until: number; R: number }[];
  noiseSD: number;
  samplesPerWeek: number;
  seed: number;
  startDay?: number;
}

export const DEFAULT_SIM: SimSpec = {
  days: 300,
  segments: [
    { until: 60, R: 1.25 },
    { until: 130, R: 0.85 },
    { until: 200, R: 1.15 },
    { until: 300, R: 0.9 },
  ],
  noiseSD: 0.35,
  samplesPerWeek: 2,
  seed: 1,
};

export function simulate(spec: SimSpec = DEFAULT_SIM, shedding = "benefield", generation = "ganyani-sg") {
  const w = generationPmf(generation);
  const K = sheddingKernel(shedding);
  const R = rng(spec.seed);
  const burn = 60;
  const n = spec.days + burn;
  const Rt = (t: number) => {
    const d = t - burn;
    if (d < 0) return 1;
    return (spec.segments.find((s) => d < s.until) ?? spec.segments[spec.segments.length - 1]).R;
  };
  const I = new Array(n).fill(0);
  for (let t = 0; t < n; t++) {
    if (t < w.length) {
      I[t] = 1000;
      continue;
    }
    let lam = 0;
    for (let k = 1; k < w.length; k++) lam += w[k] * I[t - k];
    I[t] = Rt(t) * lam;
  }
  const signal = new Array(n).fill(0);
  for (let t = 0; t < n; t++) for (let k = 0; k < K.length && k <= t; k++) signal[t] += K[k] * I[t - k];
  const start = spec.startDay ?? 19358; // 2023-01-01
  const obs: Obs[] = [];
  const every = 7 / spec.samplesPerWeek;
  for (let s = burn; s < n; s += every) {
    const t = Math.round(s);
    obs.push([isoOf(start + t - burn), signal[t] * Math.exp(R.normal() * spec.noiseSD) * 1e3]);
  }
  const truth = [];
  for (let t = burn; t < n; t++) truth.push({ date: isoOf(start + t - burn), R: Rt(t), I: I[t] });
  return { obs, truth };
}
