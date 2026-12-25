"use client";
import { apiFetch } from "@/lib/api-client";
import { useEffect, useState } from "react";
import { ResultPanel, Verdict } from "./ResultPanel";
import type { AnalyzeError, AnalyzeResult } from "@/lib/pipeline";
import { GENERATION, SHEDDING } from "@/lib/kernels";
import { estimatesCsv } from "@/lib/export";

interface SiteInfo {
  id: string;
  label: string;
  state: string;
  population: number | null;
  normalization: string | null;
  samples: number;
  first: string;
  last: string;
}

export function Explorer({ initial }: { initial?: string }) {
  const [sites, setSites] = useState<SiteInfo[]>([]);
  const [site, setSite] = useState(initial ?? "wi-231");
  const [to, setTo] = useState("");
  const [months, setMonths] = useState(12);
  const [shedding, setShedding] = useState(SHEDDING[0].key);
  const [generation, setGeneration] = useState(GENERATION[0].key);
  const [res, setRes] = useState<(AnalyzeResult & { site?: { label: string; population: number | null; normalization: string | null } }) | AnalyzeError | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiFetch("/api/sites").then((r) => r.json()).then((d) => setSites(d.sites));
  }, []);
  const info = sites.find((s) => s.id === site);
  const end = to || info?.last || "";

  useEffect(() => {
    if (!info) return;
    const ctrl = new AbortController();
    setLoading(true);
    const endD = new Date((to || info.last) + "T00:00:00Z");
    const from = new Date(endD.getTime() - months * 30.4 * 86400000).toISOString().slice(0, 10);
    apiFetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ siteId: site, from, to: to || undefined, shedding, generation }),
      signal: ctrl.signal,
    })
      .then((r) => r.json())
      .then(setRes)
      .catch((e) => e.name !== "AbortError" && setRes({ ok: false, error: "Couldn't reach the analysis service." }))
      .finally(() => !ctrl.signal.aborted && setLoading(false));
    return () => ctrl.abort();
  }, [site, to, months, shedding, generation, info]);

  return (
    <div className="grid gap-6 lg:grid-cols-4">
      <aside className="no-print order-last space-y-4 lg:order-none lg:col-span-1">
        <div className="figure space-y-4">
          <div className="hidden lg:block">
            <label className="label" htmlFor="site">Treatment plant</label>
            <select id="site" className="field" value={site} onChange={(e) => { setSite(e.target.value); setTo(""); }}>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
            {info && (
              <p className="mt-1 text-sm text-muted tabular">
                {info.population ? `${info.population.toLocaleString("en-US")} people served · ` : ""}
                {info.samples} samples, {info.first} to {info.last}
              </p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="to">Analyse up to</label>
            <input id="to" type="date" className="field" value={end} min={info?.first} max={info?.last} onChange={(e) => setTo(e.target.value)} />
            <p className="mt-1 text-sm text-muted">Move this back to replay what the method would have said at the time.</p>
          </div>
          <div>
            <label className="label" htmlFor="months">Window</label>
            <select id="months" className="field" value={months} onChange={(e) => setMonths(Number(e.target.value))}>
              <option value={6}>6 months</option>
              <option value={12}>12 months</option>
              <option value={24}>24 months</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="shed">Shedding kernel</label>
            <select id="shed" className="field" value={shedding} onChange={(e) => setShedding(e.target.value)}>
              {SHEDDING.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="gen">Generation interval</label>
            <select id="gen" className="field" value={generation} onChange={(e) => setGeneration(e.target.value)}>
              {GENERATION.map((k) => <option key={k.key} value={k.key}>{k.label} ({k.source})</option>)}
            </select>
          </div>
        </div>
        <p className="text-sm text-muted">
          Data: CDC National Wastewater Surveillance System, public SARS-CoV-2 concentration data (archived September 2025).{" "}
          {info?.normalization === "microbial" ? "This plant's values are normalised to a faecal marker." : "This plant's values are flow- and population-normalised."}
        </p>
      </aside>
      <div className="space-y-8 lg:col-span-3" aria-busy={loading}>
        <div className="no-print lg:hidden">
          <label className="label" htmlFor="site-m">Treatment plant</label>
          <select id="site-m" className="field" value={site} onChange={(e) => { setSite(e.target.value); setTo(""); }}>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
          <p className="mt-1 text-sm text-muted">Date, window and model settings are below the charts.</p>
        </div>
        {loading && !res && <div className="figure text-muted">Analysing…</div>}
        {res && !res.ok && <div role="alert" className="figure text-coral">{res.error}</div>}
        {res && res.ok && (
          <>
            <div className="print-only">
              <p className="font-head text-2xl font-bold">SewerSignal weekly brief: {info?.label}</p>
              <p className="text-sm">
                Printed {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}. Data: CDC National Wastewater
                Surveillance System (archived September 2025). Estimates are relative; the last ten days are provisional.
              </p>
            </div>
            <Verdict r={res} siteId={site} siteLabel={info?.label} />
            <div className="no-print flex flex-wrap items-center gap-3">
              <button className="btn btn-ghost" onClick={() => window.print()}>Print this week&apos;s brief</button>
              <button
                className="btn btn-ghost"
                onClick={() => {
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(new Blob([estimatesCsv(res.days)], { type: "text/csv" }));
                  a.download = `sewersignal-${site}-${res.latest?.date ?? "estimates"}.csv`;
                  a.click();
                  URL.revokeObjectURL(a.href);
                }}
              >
                Download estimates (CSV)
              </button>
              <span className="text-sm text-muted">The brief prints the call, the last 8 weeks, what to do next and the charts. The CSV has every day&apos;s estimate and range.</span>
            </div>
            <ResultPanel r={res} />
          </>
        )}
      </div>
    </div>
  );
}
