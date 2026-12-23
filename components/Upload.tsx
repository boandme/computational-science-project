"use client";
import { apiFetch } from "@/lib/api-client";
import { useState } from "react";
import { ResultPanel, Verdict } from "./ResultPanel";
import type { AnalyzeError, AnalyzeResult } from "@/lib/pipeline";
import { parseCsv } from "@/lib/csv";

export function Upload() {
  const [text, setText] = useState("");
  const [res, setRes] = useState<AnalyzeResult | AnalyzeError | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const run = async (t: string) => {
    const { rows, skipped } = parseCsv(t);
    setNote(`${rows.length} rows read${skipped ? `, ${skipped} skipped (header or invalid)` : ""}.`);
    if (rows.length < 12) {
      setRes({ ok: false, error: "Need at least 12 valid rows of date,concentration." });
      return;
    }
    const r = await apiFetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ series: rows, from: rows[0][0] }) });
    setRes(await r.json());
  };
  return (
    <div className="space-y-5">
      <div className="card p-5 space-y-3">
        <label className="label" htmlFor="csv">Paste CSV: date,concentration (one row per sample)</label>
        <textarea id="csv" className="field h-40 font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} placeholder={"date,copies_per_L\n2024-01-02,412000\n2024-01-05,388000\n..."} />
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-primary" onClick={() => run(text)}>Analyse</button>
          <label className="btn btn-ghost cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-[#f2a900]">
            Choose a CSV file
            <input type="file" accept=".csv,text/csv,text/plain" className="sr-only" onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const t = await f.text();
              setText(t);
              run(t);
            }} />
          </label>
          {note && <span className="text-sm text-muted" role="status">{note}</span>}
        </div>
        <p className="text-xs text-muted">The data is used for this calculation only and is not stored.</p>
      </div>
      {res && !res.ok && <div role="alert" className="card p-5 text-coral">{res.error}</div>}
      {res && res.ok && (
        <>
          <Verdict r={res} />
          <ResultPanel r={res} />
        </>
      )}
    </div>
  );
}
