"use client";
import { apiFetch } from "@/lib/api-client";
import { useEffect, useState } from "react";
import { TimeChart } from "./TimeChart";
import type { AnalyzeResult } from "@/lib/pipeline";
import { PaceLine } from "./ResultPanel";

const T = (iso: string) => Date.parse(iso + "T00:00:00Z");

export function HeroDemo() {
  const [r, setR] = useState<(AnalyzeResult & { site: { label: string } }) | null>(null);
  useEffect(() => {
    apiFetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ siteId: "wi-231" }) })
      .then((x) => x.json())
      .then((d) => d.ok && setR(d));
  }, []);
  if (!r) return <div className="card flex h-[320px] items-center justify-center text-sm text-muted">Analysing Dane County, WI…</div>;
  const sm = r.days.filter((d) => d.smooth !== null);
  const mx = Math.max(...sm.map((d) => d.smooth!));
  const prov = r.days.find((d) => d.provisional);
  return (
    <div className="card p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{r.site.label} · real NWSS data</p>
      <TimeChart
        title="Reconstructed infections and wastewater signal"
        height={300}
        compact
        yLabel="index (peak = 100)"
        shadeFrom={prov ? T(prov.date) : undefined}
        series={[
          { label: "infections (reconstructed)", color: "#0f6e7a", width: 2.8, points: r.days.map((d) => ({ t: T(d.date), y: d.incidence })), band: r.days.map((d) => ({ t: T(d.date), lo: d.incLo, hi: d.incHi })) },
          { label: "wastewater (smoothed)", color: "#9aa8ae", dashed: true, points: sm.map((d) => ({ t: T(d.date), y: (d.smooth! / mx) * 100 })) },
        ]}
      />
      {r.latest && (
        <p className="mt-2 text-sm">
          Latest settled Rₑ: <strong className="tabular">{r.latest.R.toFixed(2)}</strong> ({r.latest.rLo.toFixed(2)}–{r.latest.rHi.toFixed(2)}), infections around{" "}
          {new Date(T(r.latest.date)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}.
        </p>
      )}
      <PaceLine r={r} />
    </div>
  );
}
