import { NextResponse } from "next/server";
import { analyze } from "@/lib/pipeline";
import { simulate, DEFAULT_SIM, type SimSpec } from "@/lib/simulate";
import { SHEDDING, GENERATION } from "@/lib/kernels";

const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);

export async function POST(req: Request) {
  let b: Record<string, unknown> = {};
  try {
    b = await req.json();
  } catch {
    /* use defaults */
  }
  const segs = Array.isArray(b.segments) ? (b.segments as { until: unknown; R: unknown }[]).slice(0, 8) : DEFAULT_SIM.segments;
  const segments = segs.map((s) => ({ until: num(s.until, 10, 400, 100), R: num(s.R, 0.5, 2, 1) })).sort((a, b) => a.until - b.until);
  const spec: SimSpec = {
    days: Math.max(...segments.map((s) => s.until)),
    segments,
    noiseSD: num(b.noiseSD, 0, 1, DEFAULT_SIM.noiseSD),
    samplesPerWeek: num(b.samplesPerWeek, 1, 7, 2),
    seed: Math.round(num(b.seed, 1, 1e6, 1)),
  };
  // the "true" kernel used to make the data, and the one assumed when analysing (can differ, to test misspecification)
  const truthShedding = SHEDDING.some((k) => k.key === b.truthShedding) ? (b.truthShedding as string) : "benefield";
  const assumedShedding = SHEDDING.some((k) => k.key === b.assumedShedding) ? (b.assumedShedding as string) : truthShedding;
  const generation = GENERATION.some((k) => k.key === b.generation) ? (b.generation as string) : GENERATION[0].key;
  const sim = simulate(spec, truthShedding, generation);
  const result = analyze(sim.obs, { from: sim.truth[0].date, shedding: assumedShedding, generation, sensitivity: false });
  return NextResponse.json({ spec, truth: sim.truth, obs: sim.obs, result });
}
