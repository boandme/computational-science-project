import { NextResponse } from "next/server";
import { analyze, type Obs } from "@/lib/pipeline";
import { SITES } from "@/lib/sites";
import { GENERATION, SHEDDING } from "@/lib/kernels";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export async function POST(req: Request) {
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Request body must be JSON." }, { status: 400 });
  }
  let series: Obs[] | null = null;
  let site = null;
  if (typeof b.siteId === "string") {
    site = SITES.find((s) => s.id === b.siteId) ?? null;
    if (!site) return NextResponse.json({ ok: false, error: "Unknown site." }, { status: 404 });
    series = site.series;
  } else if (Array.isArray(b.series)) {
    if (b.series.length > 5000) return NextResponse.json({ ok: false, error: "At most 5000 rows." }, { status: 400 });
    series = [];
    for (const r of b.series) {
      if (!Array.isArray(r) || typeof r[0] !== "string" || !ISO.test(r[0].slice(0, 10)) || typeof r[1] !== "number" || !Number.isFinite(r[1]))
        return NextResponse.json({ ok: false, error: "Each row must be [\"YYYY-MM-DD\", number]." }, { status: 400 });
      series.push([r[0].slice(0, 10), r[1]]);
    }
  } else return NextResponse.json({ ok: false, error: "Send a siteId or a series." }, { status: 400 });
  const opt = (v: unknown) => (typeof v === "string" && ISO.test(v) ? v : undefined);
  const shedding = SHEDDING.some((k) => k.key === b.shedding) ? (b.shedding as string) : undefined;
  const generation = GENERATION.some((k) => k.key === b.generation) ? (b.generation as string) : undefined;
  const result = analyze(series, { from: opt(b.from), to: opt(b.to), shedding, generation });
  return NextResponse.json(
    result.ok ? { ...result, site: site ? { id: site.id, label: site.label, population: site.population, normalization: site.normalization } : null } : result,
    { status: result.ok ? 200 : 422 },
  );
}
