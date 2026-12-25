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
  if (!r) return <div className="figure flex h-[320px] items-center justify-center text-sm text-muted">Analysing Dane County, WI…</div>;
  const sm = r.days.filter((d) => d.smooth !== null);
  const mx = Math.max(...sm.map((d) => d.smooth!));
  const prov = r.days.find((d) => d.provisional);
  return (
    <div className="figure">
      <p className="font-head text-lg font-semibold">{r.site.label}: reconstructed infections and the wastewater signal</p>
      <p className="text-sm text-muted">Real samples from CDC&apos;s National Wastewater Surveillance System</p>
      <TimeChart
        title="Reconstructed infections and wastewater signal"
        height={300}
        compact
        yLabel="index (peak = 100)"
        shadeFrom={prov ? T(prov.date) : undefined}
        series={[
          { label: "infections (reconstructed)", color: "#1f4e79", width: 2.8, points: r.days.map((d) => ({ t: T(d.date), y: d.incidence })), band: r.days.map((d) => ({ t: T(d.date), lo: d.incLo, hi: d.incHi })) },
          { label: "wastewater (smoothed)", color: "#8c96a0", dashed: true, points: sm.map((d) => ({ t: T(d.date), y: (d.smooth! / mx) * 100 })) },
        ]}
      />
      {r.latest && (
        <p className="mt-3 border-t border-line pt-3">
          Latest settled Rₑ <strong className="tabular">{r.latest.R.toFixed(2)}</strong> (90% range <span className="tabular">{r.latest.rLo.toFixed(2)} to {r.latest.rHi.toFixed(2)}</span>), infections around{" "}
          {new Date(T(r.latest.date)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}.
        </p>
      )}
      <PaceLine r={r} />
    </div>
  );
}
