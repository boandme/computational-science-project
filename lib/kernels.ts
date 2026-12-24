/** Discretised gamma distributions and the kernels used by the pipeline. */

function logGamma(z: number): number {
  // Lanczos approximation
  const g = 7;
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  z -= 1;
  let x = c[0];
  for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

/** Regularised lower incomplete gamma P(k, x) by series / continued fraction. */
export function gammaCdf(x: number, shape: number, scale: number): number {
  if (x <= 0) return 0;
  const a = shape;
  const z = x / scale;
  const gln = logGamma(a);
  if (z < a + 1) {
    let sum = 1 / a;
    let del = sum;
    for (let n = 1; n < 500; n++) {
      del *= z / (a + n);
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-12) break;
    }
    return sum * Math.exp(-z + a * Math.log(z) - gln);
  }
  let b = z + 1 - a;
  let c = 1 / 1e-300;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c;
    if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-12) break;
  }
  return 1 - Math.exp(-z + a * Math.log(z) - gln) * h;
}

/** Daily probability mass of a gamma(mean, sd) delay on days 0..maxDays, by CDF differences, normalised. */
export function gammaPmf(mean: number, sd: number, maxDays: number): number[] {
  const shape = (mean / sd) ** 2;
  const scale = sd ** 2 / mean;
  const out: number[] = [];
  for (let d = 0; d <= maxDays; d++) out.push(gammaCdf(d + 0.5, shape, scale) - gammaCdf(Math.max(0, d - 0.5), shape, scale));
  const s = out.reduce((a, b) => a + b, 0);
  return out.map((v) => v / s);
}

export function convolvePmf(a: number[], b: number[], maxDays: number): number[] {
  const out = new Array(maxDays + 1).fill(0);
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length && i + j <= maxDays; j++) out[i + j] += a[i] * b[j];
  const s = out.reduce((x, y) => x + y, 0);
  return out.map((v) => v / s);
}

export function pmfMean(p: number[]): number {
  return p.reduce((s, v, i) => s + v * i, 0);
}

export interface KernelOption {
  key: string;
  label: string;
  source: string;
  mean: number;
  sd: number;
}

/** Shedding after symptom onset, from the sensitivity set of Huisman et al. 2022. */
export const SHEDDING: KernelOption[] = [
  { key: "benefield", label: "Benefield et al. (gastrointestinal shedding)", source: "Huisman et al. 2022, main analysis", mean: 6.7, sd: 7.0 },
  { key: "han", label: "Han et al.", source: "Huisman et al. 2022, sensitivity analysis", mean: 4.7, sd: 1.7 },
];

/** Incubation period: infection to symptom onset (Linton et al., as used by Huisman et al. 2022). */
export const INCUBATION = { mean: 5.3, sd: 3.2 };

export const GENERATION: KernelOption[] = [
  { key: "ganyani-sg", label: "Generation interval, mean 5.2 d", source: "Ganyani et al. 2020, Singapore", mean: 5.2, sd: 1.72 },
  { key: "ganyani-cn", label: "Generation interval, mean 3.95 d", source: "Ganyani et al. 2020, Tianjin", mean: 3.95, sd: 1.51 },
];

export const MAX_KERNEL_DAYS = 40;

/** Infection-to-wastewater kernel: incubation convolved with shedding after onset. */
export function sheddingKernel(key: string): number[] {
  const s = SHEDDING.find((k) => k.key === key) ?? SHEDDING[0];
  return convolvePmf(gammaPmf(INCUBATION.mean, INCUBATION.sd, MAX_KERNEL_DAYS), gammaPmf(s.mean, s.sd, MAX_KERNEL_DAYS), MAX_KERNEL_DAYS);
}

/** Generation-interval pmf with no mass at lag 0 (renewal equation convention). */
export function generationPmf(key: string): number[] {
  const g = GENERATION.find((k) => k.key === key) ?? GENERATION[0];
  const p = gammaPmf(g.mean, g.sd, 20);
  p[0] = 0;
  const s = p.reduce((a, b) => a + b, 0);
  return p.map((v) => v / s);
}

/**
 * Daily growth rate r implied by a reproduction number R and a discrete generation-interval pmf w
 * (w[s] = chance the interval is s days). Solves the Euler-Lotka relation R = 1 / Σ w[s]·e^(−r·s)
 * (Wallinga & Lipsitch 2007, R = 1/M(−r)), which is the growth rate of the same renewal equation
 * the app uses to estimate R. Returns null for non-finite or non-positive R.
 */
export function growthRate(R: number, w: number[]): number | null {
  if (!Number.isFinite(R) || R <= 0) return null;
  const f = (r: number) => w.reduce((s, p, i) => s + p * Math.exp(-r * i), 0) - 1 / R;
  // f is decreasing in r; bracket the root
  let lo = -1, hi = 1;
  if (f(lo) < 0 || f(hi) > 0) return null;
  for (let k = 0; k < 80; k++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Days for infections to double (r > 0) or halve (r < 0). Null when r is ~0 or unknown. */
export function doublingDays(r: number | null): number | null {
  if (r == null || Math.abs(r) < 1e-4) return null;
  return Math.LN2 / Math.abs(r);
}
