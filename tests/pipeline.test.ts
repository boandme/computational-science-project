import { describe, expect, it } from "vitest";
import { gammaCdf, gammaPmf, pmfMean, sheddingKernel, generationPmf } from "@/lib/kernels";
import { analyze, renewalR, richardsonLucy } from "@/lib/pipeline";
import { simulate, DEFAULT_SIM } from "@/lib/simulate";

describe("kernels", () => {
  it("gamma CDF matches known values (exponential special case and median of shape 2)", () => {
    expect(gammaCdf(1, 1, 1)).toBeCloseTo(1 - Math.exp(-1), 8);
    expect(gammaCdf(1.678347, 2, 1)).toBeCloseTo(0.5, 5);
  });
  it("discretised pmfs keep their mean", () => {
    expect(pmfMean(gammaPmf(5.3, 3.2, 40))).toBeCloseTo(5.3, 0);
    expect(pmfMean(sheddingKernel("benefield"))).toBeGreaterThan(10);
    expect(pmfMean(sheddingKernel("benefield"))).toBeLessThan(13);
    expect(generationPmf("ganyani-sg")[0]).toBe(0);
  });
});

describe("renewal equation", () => {
  it("returns the true R for a pure exponential epidemic", () => {
    const w = generationPmf("ganyani-sg");
    const I: number[] = [];
    for (let t = 0; t < 120; t++) I.push(t < w.length ? 100 : 0);
    for (let t = w.length; t < 120; t++) I[t] = 1.3 * w.reduce((s, wk, k) => s + (k > 0 ? wk * I[t - k] : 0), 0);
    const R = renewalR(I, w);
    expect(R[100]).toBeCloseTo(1.3, 3);
  });
  it("is unchanged when incidence is rescaled", () => {
    const w = generationPmf("ganyani-sg");
    const I = Array.from({ length: 80 }, (_, t) => 50 + 30 * Math.sin(t / 9));
    const a = renewalR(I, w);
    const b = renewalR(I.map((v) => v * 1e6), w);
    expect(a[60]).toBeCloseTo(b[60], 10);
  });
});

describe("deconvolution", () => {
  it("recovers a shifted, blurred pulse", () => {
    const K = sheddingKernel("han");
    const L = K.length - 1;
    const truth = Array.from({ length: 200 + L }, (_, j) => 10 + 100 * Math.exp(-(((j - L - 100) / 12) ** 2)));
    const y: number[] = [];
    for (let t = 0; t < 200; t++) y.push(K.reduce((s, k, i) => s + k * truth[t + L - i], 0));
    const r = richardsonLucy(y, K, { tol: 0.001, maxIter: 400 });
    const peakTrue = truth.indexOf(Math.max(...truth));
    const peakEst = r.x.indexOf(Math.max(...r.x.slice(L, L + 180)));
    expect(Math.abs(peakEst - peakTrue)).toBeLessThanOrEqual(2);
    expect(r.x.every((v) => v >= 0)).toBe(true);
  });
});

describe("end-to-end on simulated wastewater with known R", () => {
  const sim = simulate(DEFAULT_SIM);
  const res = analyze(sim.obs, { from: sim.truth[0].date, bootstrap: 20, sensitivity: false });
  it("runs and flags the right edge as provisional", () => {
    if (!res.ok) throw new Error(res.error);
    expect(res.days.at(-1)!.provisional || res.days.at(-1)!.R === null).toBe(true);
  });
  it("tracks true R with small error away from the edges and change points", () => {
    if (!res.ok) throw new Error();
    const truth = new Map(sim.truth.map((t) => [t.date, t.R]));
    const errs: number[] = [];
    const covered: boolean[] = [];
    res.days.forEach((d, i) => {
      if (d.provisional || d.R === null || i < 40) return;
      const tr = truth.get(d.date)!;
      const day = sim.truth.findIndex((t) => t.date === d.date);
      if (DEFAULT_SIM.segments.some((s) => Math.abs(day - s.until) < 18)) return;
      errs.push(Math.abs(d.R - tr));
      covered.push(d.rLo! <= tr && tr <= d.rHi!);
    });
    const mae = errs.reduce((a, b) => a + b, 0) / errs.length;
    expect(errs.length).toBeGreaterThan(60);
    expect(mae).toBeLessThan(0.08);
  });
  it("gets the direction right (R above or below 1) on most solid days", () => {
    if (!res.ok) throw new Error();
    const truth = new Map(sim.truth.map((t) => [t.date, t.R]));
    const solid = res.days.filter((d, i) => !d.provisional && d.R !== null && i > 40);
    const right = solid.filter((d) => (d.R! > 1) === (truth.get(d.date)! > 1)).length;
    expect(right / solid.length).toBeGreaterThan(0.85);
  });
  it("finds infections leading wastewater by about the kernel's typical delay", () => {
    if (!res.ok) throw new Error();
    expect(res.leadDays).toBeGreaterThanOrEqual(4);
    expect(res.leadDays).toBeLessThanOrEqual(14);
  });
});

describe("input checks", () => {
  it("refuses too little data", () => {
    expect(analyze([["2024-01-01", 1]]).ok).toBe(false);
  });
});
