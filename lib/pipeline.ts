import { generationPmf, growthRate, MAX_KERNEL_DAYS, pmfMean, sheddingKernel, GENERATION, SHEDDING } from "./kernels";
import { rng } from "./random";

export type Obs = [string, number]; // ISO date, concentration (> 0)
const DAY = 86400000;

export function dayIndex(iso: string): number {
  return Math.round(Date.parse(iso.slice(0, 10) + "T00:00:00Z") / DAY);
}
export function isoOf(day: number): string {
  return new Date(day * DAY).toISOString().slice(0, 10);
}

/**
 * Local linear regression (LOESS, tricube weights) evaluated on every day of [d0, d1], using points
 * within `half` days; one robustness iteration with bisquare weights down-weights outlying samples.
 */
export function loess(xs: number[], ys: number[], d0: number, d1: number, half = 10.5, robust = true): number[] {
  const n = xs.length;
  let rw = new Array(n).fill(1);
  const fitAt = (t: number, w0: number[]) => {
    let h = half;
    for (let attempt = 0; attempt < 6; attempt++) {
      let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0, cnt = 0;
      // xs is sorted: binary-search the first point inside the window
      let lo = 0, hi = n;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (xs[mid] <= t - h) lo = mid + 1;
        else hi = mid;
      }
      for (let i = lo; i < n && xs[i] < t + h; i++) {
        const d = Math.abs(xs[i] - t);
        if (d >= h) continue;
        const u = d / h;
        const w = (1 - u * u * u) ** 3 * w0[i];
        if (w <= 0) continue;
        cnt++;
        sw += w; sx += w * xs[i]; sy += w * ys[i]; sxx += w * xs[i] * xs[i]; sxy += w * xs[i] * ys[i];
      }
      if (cnt >= 3 && sw > 0) {
        const mx = sx / sw, my = sy / sw;
        const vxx = sxx / sw - mx * mx;
        const b = vxx > 1e-9 ? (sxy / sw - mx * my) / vxx : 0;
        return my + b * (t - mx);
      }
      h *= 1.5;
    }
    return NaN;
  };
  const fitObs = () => xs.map((x) => fitAt(x, rw));
  if (robust && n > 5) {
    const f = fitObs();
    const r = ys.map((y, i) => y - f[i]);
    const absr = r.map(Math.abs).sort((a, b) => a - b);
    const mad = absr[Math.floor(absr.length / 2)] || 1e-9;
    rw = r.map((v) => {
      const u = v / (6 * mad);
      return Math.abs(u) < 1 ? (1 - u * u) ** 2 : 0;
    });
  }
  const out: number[] = [];
  for (let t = d0; t <= d1; t++) out.push(fitAt(t, rw));
  return out;
}

/** y_t = sum_k K_k x_{t-k}; x has length y.length + L where L = K.length - 1 (x[j] is day j - L). */
function forward(x: number[], K: number[], n: number): number[] {
  const L = K.length - 1;
  const y = new Array(n).fill(0);
  for (let t = 0; t < n; t++) {
    let s = 0;
    for (let k = 0; k <= L; k++) s += K[k] * x[t + L - k];
    y[t] = s;
  }
  return y;
}

/**
 * Richardson-Lucy (EM) deconvolution with non-negativity. Stops when the relative RMS misfit between
 * the re-convolved estimate and the smoothed signal falls below `tol`, or after `maxIter` iterations.
 */
export function richardsonLucy(y: number[], K: number[], opts: { maxIter?: number; tol?: number; init?: number[]; smoothing?: number } = {}) {
  const n = y.length;
  const L = K.length - 1;
  const maxIter = opts.maxIter ?? 120;
  const tol = opts.tol ?? 0.01;
  // coverage: how much of each infection day's shedding falls inside the observed window
  const cover = new Array(n + L).fill(0);
  for (let j = 0; j < n + L; j++) for (let k = 0; k <= L; k++) {
    const t = j - L + k;
    if (t >= 0 && t < n) cover[j] += K[k];
  }
  const meanDelay = Math.round(pmfMean(K));
  let x = opts.init?.slice() ?? new Array(n + L).fill(0).map((_, j) => Math.max(1e-9, y[Math.min(n - 1, Math.max(0, j - L + meanDelay))]));
  let iter = 0;
  let misfit = Infinity;
  for (; iter < maxIter; iter++) {
    const yh = forward(x, K, n);
    let se = 0;
    for (let t = 0; t < n; t++) se += ((yh[t] - y[t]) / y[t]) ** 2;
    misfit = Math.sqrt(se / n);
    if (misfit < tol) break;
    const ratio = y.map((v, t) => v / Math.max(1e-300, yh[t]));
    const nx = x.slice();
    for (let j = 0; j < n + L; j++) {
      if (cover[j] <= 1e-9) continue;
      let s = 0;
      for (let k = 0; k <= L; k++) {
        const t = j - L + k;
        if (t >= 0 && t < n) s += K[k] * ratio[t];
      }
      nx[j] = x[j] * (s / cover[j]);
    }
    // EMS step (Silverman et al.): a light moving-average smooth after each EM update keeps
    // the inverse problem from amplifying noise into spurious oscillations.
    const h = opts.smoothing ?? 0;
    if (h > 0) {
      const sx = nx.slice();
      for (let j = 0; j < nx.length; j++) {
        let s = 0, c = 0;
        for (let k = -h; k <= h; k++) {
          const i = j + k;
          if (i < 0 || i >= nx.length) continue;
          const wk = h + 1 - Math.abs(k);
          s += wk * nx[i];
          c += wk;
        }
        sx[j] = s / c;
      }
      x = sx;
    } else x = nx;
  }
  return { x, cover, iterations: iter, misfit };
}

/** Scale-free renewal-equation estimate of R over a trailing window of `tau` days. */
export function renewalR(I: number[], w: number[], tau = 7): number[] {
  const n = I.length;
  const lambda = new Array(n).fill(0);
  for (let t = 0; t < n; t++) for (let k = 1; k < w.length && k <= t; k++) lambda[t] += w[k] * I[t - k];
  const R = new Array(n).fill(NaN);
  for (let t = w.length + tau; t < n; t++) {
    let a = 0, b = 0;
    for (let s = t - tau + 1; s <= t; s++) {
      a += I[s];
      b += lambda[s];
    }
    R[t] = b > 0 ? a / b : NaN;
  }
  return R;
}

function quantile(xs: number[], q: number): number {
  const s = xs.filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return NaN;
  const p = (s.length - 1) * q;
  const lo = Math.floor(p);
  return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (p - lo);
}

export interface AnalyzeOptions {
  from?: string;
  to?: string;
  shedding?: string;
  generation?: string;
  bootstrap?: number;
  seed?: number;
  sensitivity?: boolean;
}

export interface DayPoint {
  date: string;
  smooth: number | null;
  incidence: number | null;
  incLo: number | null;
  incHi: number | null;
  R: number | null;
  rLo: number | null;
  rHi: number | null;
  provisional: boolean;
}

export interface AnalyzeResult {
  ok: true;
  days: DayPoint[];
  observed: { date: string; value: number }[];
  latest: {
    date: string; R: number; rLo: number; rHi: number; verdict: "growing" | "shrinking" | "uncertain"; robust: boolean;
    /** Daily growth rate implied by R (and by the ends of its range) under the chosen generation interval. */
    growth: { r: number | null; lo: number | null; hi: number | null };
  } | null;
  sensitivity: { shedding: string; generation: string; latestR: number }[];
  leadDays: number | null;
  kernelMeanDays: number;
  iterations: number;
  misfit: number;
  warnings: string[];
  ms: number;
}
export interface AnalyzeError {
  ok: false;
  error: string;
}

interface Core {
  d0: number;
  dates: number[];
  smooth: number[];
  x: number[];
  cover: number[];
  R: number[];
  iterations: number;
  misfit: number;
}

/**
 * LOESS half-window: at least 14 days (a 28-day window, a little wider than Huisman et al.'s 21 days), widened
 * so that each window holds about 16 samples when sampling is sparser, up to 28 days.
 */
export function halfWindow(xs: number[]): number {
  const span = Math.max(1, Math.max(...xs) - Math.min(...xs));
  const density = xs.length / span;
  return Math.min(28, Math.max(14, 8 / density));
}

function core(xs: number[], logs: number[], d0: number, d1: number, K: number[], w: number[], init?: number[]): Core {
  const sm = loess(xs, logs, d0, d1, halfWindow(xs)).map(Math.exp);
  const L = K.length - 1;
  const rl = richardsonLucy(sm, K, { init, tol: 1e-4, smoothing: 5, maxIter: init ? 60 : 150 });
  const R = renewalR(rl.x, w);
  const dates: number[] = [];
  for (let j = 0; j < rl.x.length; j++) dates.push(d0 - L + j);
  return { d0, dates, smooth: sm, x: rl.x, cover: rl.cover, R, iterations: rl.iterations, misfit: rl.misfit };
}

export function analyze(series: Obs[], opts: AnalyzeOptions = {}): AnalyzeResult | AnalyzeError {
  const t0 = Date.now();
  const clean = series.filter(([d, v]) => Number.isFinite(v) && v > 0 && !Number.isNaN(Date.parse(d))).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (clean.length < 12) return { ok: false, error: "Need at least 12 positive measurements to estimate a trend." };
  const first = dayIndex(clean[0][0]);
  const last = dayIndex(clean[clean.length - 1][0]);
  const d1 = opts.to ? Math.min(last, dayIndex(opts.to)) : last;
  const d0 = opts.from ? Math.max(first, dayIndex(opts.from)) : Math.max(first, d1 - 365);
  if (d1 - d0 < 60) return { ok: false, error: "Choose a window of at least 60 days." };
  const inWin = clean.filter(([d]) => {
    const k = dayIndex(d);
    return k >= d0 - 15 && k <= d1;
  });
  if (inWin.length < 12) return { ok: false, error: "Too few measurements in this window (need 12)." };
  const xs = inWin.map(([d]) => dayIndex(d));
  const logs = inWin.map(([, v]) => Math.log(v));
  const K = sheddingKernel(opts.shedding ?? SHEDDING[0].key);
  const w = generationPmf(opts.generation ?? GENERATION[0].key);
  const L = K.length - 1;
  const main = core(xs, logs, d0, d1, K, w);
  if (main.smooth.some((v) => !Number.isFinite(v))) return { ok: false, error: "There are gaps too long to smooth over in this window. Pick a shorter window." };

  // block bootstrap of log residuals (blocks of 3 consecutive samples)
  const fitObs = loess(xs, logs, Math.min(...xs), Math.max(...xs), halfWindow(xs));
  const resid = xs.map((x, i) => logs[i] - fitObs[x - Math.min(...xs)]);
  const B = opts.bootstrap ?? 40;
  const R_ = rng(opts.seed ?? 11);
  const incB: number[][] = [];
  const rB: number[][] = [];
  const block = 3;
  for (let b = 0; b < B; b++) {
    const rs: number[] = [];
    while (rs.length < resid.length) {
      const s = R_.int(Math.max(1, resid.length - block + 1));
      for (let k = 0; k < block && rs.length < resid.length; k++) rs.push(resid[s + k] ?? 0);
    }
    const yb = xs.map((x, i) => fitObs[x - Math.min(...xs)] + rs[i]);
    const c = core(xs, yb, d0, d1, K, w, main.x);
    const mx = Math.max(...c.x.slice(L));
    incB.push(c.x.map((v) => (v / mx) * 100));
    rB.push(c.R);
  }
  const maxMain = Math.max(...main.x.slice(L));
  const inc = main.x.map((v) => (v / maxMain) * 100);
  const days: DayPoint[] = [];
  for (let j = L; j < main.x.length; j++) {
    const d = main.dates[j];
    const prov = main.cover[j] < 0.75;
    const tooEdge = main.cover[j] < 0.3;
    const col = incB.map((c) => c[j]);
    const rc = rB.map((c) => c[j]);
    const sIdx = d - d0;
    days.push({
      date: isoOf(d),
      smooth: sIdx >= 0 && sIdx < main.smooth.length ? main.smooth[sIdx] : null,
      incidence: tooEdge ? null : inc[j],
      incLo: tooEdge ? null : quantile(col, 0.05),
      incHi: tooEdge ? null : quantile(col, 0.95),
      R: tooEdge || !Number.isFinite(main.R[j]) ? null : main.R[j],
      rLo: tooEdge ? null : quantile(rc, 0.05),
      rHi: tooEdge ? null : quantile(rc, 0.95),
      provisional: prov,
    });
  }
  // latest non-provisional estimate
  const lastSolid = [...days].reverse().find((d) => !d.provisional && d.R !== null && d.rLo !== null && d.rHi !== null);
  const sensitivity: AnalyzeResult["sensitivity"] = [];
  let robust = false;
  let latest: AnalyzeResult["latest"] = null;
  if (lastSolid) {
    const verdict = lastSolid.rLo! > 1 ? "growing" : lastSolid.rHi! < 1 ? "shrinking" : "uncertain";
    if (opts.sensitivity !== false) {
      for (const s of SHEDDING)
        for (const g of GENERATION) {
          const c = core(xs, logs, d0, d1, sheddingKernel(s.key), generationPmf(g.key));
          const j = c.dates.indexOf(dayIndex(lastSolid.date));
          sensitivity.push({ shedding: s.label, generation: g.label, latestR: j >= 0 ? c.R[j] : NaN });
        }
      robust = verdict !== "uncertain" && sensitivity.every((s) => (verdict === "growing" ? s.latestR > 1 : s.latestR < 1));
    }
    latest = {
      date: lastSolid.date, R: lastSolid.R!, rLo: lastSolid.rLo!, rHi: lastSolid.rHi!, verdict, robust,
      growth: { r: growthRate(lastSolid.R!, w), lo: growthRate(lastSolid.rLo!, w), hi: growthRate(lastSolid.rHi!, w) },
    };
  }
  // lead of infections over wastewater by cross-correlation of log-differences
  let leadDays: number | null = null;
  {
    const sm = main.smooth.map(Math.log);
    const ix = main.x.slice(L).map((v) => Math.log(Math.max(v, 1e-12)));
    const n = Math.min(sm.length, ix.length) - 20;
    let best = -Infinity;
    for (let lag = 0; lag <= 25; lag++) {
      let s = 0, sa = 0, sb = 0, saa = 0, sbb = 0, c = 0;
      for (let t = lag + 1; t < n; t++) {
        const a = sm[t] - sm[t - 1];
        const b = ix[t - lag] - ix[t - lag - 1];
        s += a * b; sa += a; sb += b; saa += a * a; sbb += b * b; c++;
      }
      const cov = s / c - (sa / c) * (sb / c);
      const r = cov / Math.sqrt((saa / c - (sa / c) ** 2) * (sbb / c - (sb / c) ** 2));
      if (r > best) {
        best = r;
        leadDays = lag;
      }
    }
  }
  const warnings: string[] = [];
  const gaps = xs.slice(1).map((x, i) => x - xs[i]);
  if (Math.max(...gaps) > 21) warnings.push("There is a gap of more than three weeks between samples in this window; estimates across it are interpolated.");
  if (inWin.length / ((d1 - d0) / 7) < 1) warnings.push("Fewer than one sample a week on average; short-term changes may be missed.");
  return {
    ok: true,
    days,
    observed: inWin.filter(([d]) => dayIndex(d) >= d0).map(([date, value]) => ({ date, value })),
    latest,
    sensitivity,
    leadDays,
    kernelMeanDays: pmfMean(K),
    iterations: main.iterations,
    misfit: main.misfit,
    warnings,
    ms: Date.now() - t0,
  };
}
