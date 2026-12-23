"use client";
import { apiFetch } from "@/lib/api-client";
import { useEffect, useMemo, useState } from "react";
import { ResultPanel } from "./ResultPanel";
import type { AnalyzeResult, AnalyzeError } from "@/lib/pipeline";

const PRESETS = {
  wave: { label: "Wave, decline, second wave", segments: [{ until: 60, R: 1.25 }, { until: 130, R: 0.85 }, { until: 200, R: 1.15 }, { until: 300, R: 0.9 }] },
  slow: { label: "Slow steady growth", segments: [{ until: 120, R: 1.05 }, { until: 240, R: 0.95 }] },
  sharp: { label: "Sharp wave", segments: [{ until: 40, R: 1.5 }, { until: 120, R: 0.75 }, { until: 220, R: 1.0 }] },
} as const;

interface SimResponse {
  truth: { date: string; R: number; I: number }[];
  result: AnalyzeResult | AnalyzeError;
}

export function Lab() {
  const [preset, setPreset] = useState<keyof typeof PRESETS>("wave");
  const [noise, setNoise] = useState(0.35);
  const [spw, setSpw] = useState(2);
  const [seed, setSeed] = useState(1);
  const [mis, setMis] = useState(false);
  const [data, setData] = useState<SimResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    apiFetch("/api/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ segments: PRESETS[preset].segments, noiseSD: noise, samplesPerWeek: spw, seed, truthShedding: "benefield", assumedShedding: mis ? "han" : "benefield" }),
      signal: ctrl.signal,
    })
      .then((r) => r.json())
      .then(setData)
      .catch(() => {})
      .finally(() => !ctrl.signal.aborted && setLoading(false));
    return () => ctrl.abort();
  }, [preset, noise, spw, seed, mis]);

  const metrics = useMemo(() => {
    if (!data || !data.result.ok) return null;
    const truth = new Map(data.truth.map((t) => [t.date, t.R]));
    const solid = data.result.days.filter((d, i) => !d.provisional && d.R !== null && i > 40);
    if (!solid.length) return null;
    let e = 0, dir = 0, cov = 0;
    for (const d of solid) {
      const tr = truth.get(d.date)!;
      e += Math.abs(d.R! - tr);
      if ((d.R! > 1) === (tr > 1)) dir++;
      if (d.rLo! <= tr && tr <= d.rHi!) cov++;
    }
    return { mae: e / solid.length, dir: dir / solid.length, cov: cov / solid.length, n: solid.length };
  }, [data]);

  return (
    <div className="grid gap-6 lg:grid-cols-4">
      <aside className="space-y-4 lg:col-span-1">
        <div className="card p-4 space-y-3">
          <div>
            <label className="label" htmlFor="preset">True epidemic</label>
            <select id="preset" className="field" value={preset} onChange={(e) => setPreset(e.target.value as keyof typeof PRESETS)}>
              {Object.entries(PRESETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="noise">Measurement noise (log SD) <span className="tabular normal-case">{noise.toFixed(2)}</span></label>
            <input id="noise" type="range" min={0} max={0.8} step={0.05} value={noise} onChange={(e) => setNoise(Number(e.target.value))} className="w-full accent-[#0f6e7a]" />
          </div>
          <div>
            <label className="label" htmlFor="spw">Samples per week</label>
            <select id="spw" className="field" value={spw} onChange={(e) => setSpw(Number(e.target.value))}>
              {[1, 2, 3, 5, 7].map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={mis} onChange={(e) => setMis(e.target.checked)} />
            <span>Analyse with the wrong shedding kernel (data made with Benefield, analysed with Han)</span>
          </label>
          <button className="btn btn-ghost w-full" onClick={() => setSeed((s) => s + 1)}>New random noise</button>
        </div>
        {metrics && (
          <div className="card p-4 text-sm" aria-live="polite">
            <h2 className="font-semibold">How well did it recover R?</h2>
            <dl className="mt-2 space-y-1.5 tabular">
              <div className="flex justify-between"><dt className="text-muted">Mean absolute error</dt><dd className="font-semibold">{metrics.mae.toFixed(3)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Right direction (above/below 1)</dt><dd className="font-semibold">{Math.round(metrics.dir * 100)}%</dd></div>
              <div className="flex justify-between"><dt className="text-muted">True R inside 90% range</dt><dd className="font-semibold">{Math.round(metrics.cov * 100)}%</dd></div>
            </dl>
            <p className="mt-2 text-xs text-muted">Over {metrics.n} settled days. The range reflects measurement noise only, not smoothing bias at sudden changes, so coverage drops near change points.</p>
          </div>
        )}
      </aside>
      <div className="lg:col-span-3" aria-busy={loading}>
        {!data && <div className="card p-6 text-muted">Simulating…</div>}
        {data && !data.result.ok && <div className="card p-6 text-coral">{data.result.error}</div>}
        {data && data.result.ok && <ResultPanel r={data.result} truth={data.truth} />}
      </div>
    </div>
  );
}
