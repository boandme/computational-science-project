"use client";

export interface Series {
  label: string;
  color: string;
  points: { t: number; y: number | null }[];
  band?: { t: number; lo: number | null; hi: number | null }[];
  dots?: boolean;
  dashed?: boolean;
  width?: number;
}

const DAY = 86400000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function TimeChart({
  series,
  log = false,
  refLine,
  shadeFrom,
  height = 300,
  yLabel,
  title,
  yMin: yMinIn,
  yMax: yMaxIn,
  compact = false,
}: {
  compact?: boolean;
  series: Series[];
  log?: boolean;
  refLine?: { y: number; label: string };
  shadeFrom?: number;
  height?: number;
  yLabel: string;
  title: string;
  yMin?: number;
  yMax?: number;
}) {
  const W = compact ? 620 : 1000;
  const H = height;
  const M = { l: 58, r: 14, t: 14, b: 34 };
  const all = series.flatMap((s) => [...s.points.map((p) => p.t), ...(s.band?.map((b) => b.t) ?? [])]);
  const t0 = Math.min(...all);
  const t1 = Math.max(...all);
  const f = (y: number) => (log ? Math.log10(y) : y);
  const vals = series.flatMap((s) => [
    ...s.points.map((p) => p.y),
    ...(s.band?.flatMap((b) => [b.lo, b.hi]) ?? []),
  ]).filter((v): v is number => v !== null && Number.isFinite(v) && (!log || v > 0));
  let lo = yMinIn ?? Math.min(...vals.map(f));
  let hi = yMaxIn ?? Math.max(...vals.map(f));
  if (refLine) {
    lo = Math.min(lo, f(refLine.y));
    hi = Math.max(hi, f(refLine.y));
  }
  const pad = (hi - lo) * 0.06 || 1;
  if (yMinIn === undefined) lo -= pad;
  if (yMaxIn === undefined) hi += pad;
  const sx = (t: number) => M.l + ((t - t0) / Math.max(1, t1 - t0)) * (W - M.l - M.r);
  const sy = (y: number) => H - M.b - ((f(y) - lo) / (hi - lo)) * (H - M.t - M.b);
  const path = (pts: { t: number; y: number | null }[]) => {
    let d = "";
    let pen = false;
    for (const p of pts) {
      if (p.y === null || !Number.isFinite(p.y) || (log && p.y <= 0)) {
        pen = false;
        continue;
      }
      d += `${pen ? "L" : "M"}${sx(p.t).toFixed(1)} ${sy(p.y).toFixed(1)}`;
      pen = true;
    }
    return d;
  };
  const bandPath = (b: NonNullable<Series["band"]>) => {
    const ok = b.filter((p) => p.lo !== null && p.hi !== null && Number.isFinite(p.lo) && Number.isFinite(p.hi) && (!log || p.lo! > 0));
    if (!ok.length) return "";
    return ok.map((p, i) => `${i ? "L" : "M"}${sx(p.t).toFixed(1)} ${sy(p.hi!).toFixed(1)}`).join("") + [...ok].reverse().map((p) => `L${sx(p.t).toFixed(1)} ${sy(p.lo!).toFixed(1)}`).join("") + "Z";
  };
  // y ticks
  const yt: number[] = [];
  if (log) {
    for (let e = Math.ceil(lo); e <= Math.floor(hi); e++) yt.push(10 ** e);
  } else {
    const step = niceStep((hi - lo) / 5);
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) yt.push(+v.toFixed(6));
  }
  // month ticks
  const xt: number[] = [];
  const d0 = new Date(t0);
  let m = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + 1, 1)).getTime();
  const spanMonths = (t1 - t0) / (30 * DAY);
  const every = spanMonths > 30 ? 6 : spanMonths > 14 ? 3 : spanMonths > 6 ? 2 : 1;
  while (m <= t1) {
    const dd = new Date(m);
    if (dd.getUTCMonth() % every === 0) xt.push(m);
    m = Date.UTC(dd.getUTCFullYear(), dd.getUTCMonth() + 1, 1);
  }
  const fmtY = (v: number) => (log ? (v >= 1e6 ? `${v / 1e6}M` : v >= 1e3 ? `${v / 1e3}k` : String(v)) : String(v));
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" style={{ fontFamily: "var(--font-mono)" }} role="img" aria-label={title}>
        {shadeFrom !== undefined && shadeFrom < t1 && (
          <g>
            <rect x={sx(Math.max(shadeFrom, t0))} y={M.t} width={sx(t1) - sx(Math.max(shadeFrom, t0))} height={H - M.t - M.b} fill="#d18a00" opacity="0.1" />
            <text x={sx(t1) - 4} y={M.t + 12} textAnchor="end" fontSize="11" fill="#7d5100">provisional</text>
          </g>
        )}
        {yt.map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={sy(v)} y2={sy(v)} stroke="#e4eaed" />
            <text x={M.l - 8} y={sy(v) + 4} textAnchor="end" fontSize="12" fill="#4b5662" className="tabular">{fmtY(v)}</text>
          </g>
        ))}
        {xt.map((t) => {
          const d = new Date(t);
          return (
            <g key={t}>
              <line x1={sx(t)} x2={sx(t)} y1={M.t} y2={H - M.b} stroke="#eef2f4" />
              <text x={sx(t)} y={H - M.b + 18} textAnchor="middle" fontSize="12" fill="#4b5662">
                {MONTHS[d.getUTCMonth()]}{d.getUTCMonth() === 0 || xt[0] === t ? ` ${d.getUTCFullYear()}` : ""}
              </text>
            </g>
          );
        })}
        {refLine && (
          <g>
            <line x1={M.l} x2={W - M.r} y1={sy(refLine.y)} y2={sy(refLine.y)} stroke="#15202b" strokeDasharray="5 4" strokeWidth="1.3" />
            <text x={W - M.r - 6} y={sy(refLine.y) + 16} textAnchor="end" fontSize="12" fill="#15202b" fontWeight="600">{refLine.label}</text>
          </g>
        )}
        {series.map((s) => s.band && <path key={s.label + "b"} d={bandPath(s.band)} fill={s.color} opacity="0.16" />)}
        {series.map((s) =>
          s.dots ? (
            <g key={s.label}>
              {s.points.filter((p) => p.y !== null && (!log || p.y > 0)).map((p) => (
                <circle key={p.t} cx={sx(p.t)} cy={sy(p.y!)} r="2.6" fill={s.color} opacity="0.55" />
              ))}
            </g>
          ) : (
            <path key={s.label} d={path(s.points)} fill="none" stroke={s.color} strokeWidth={s.width ?? 2.2} strokeDasharray={s.dashed ? "6 4" : undefined} />
          ),
        )}
        <text x={14} y={(H - M.b + M.t) / 2} transform={`rotate(-90 14 ${(H - M.b + M.t) / 2})`} textAnchor="middle" fontSize="12" fill="#4b5662">{yLabel}</text>
      </svg>
      <figcaption className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        {series.map((s) => (
          <span key={s.label} className="flex items-center gap-1.5">
            {s.dots ? (
              <svg width="10" height="10" aria-hidden="true"><circle cx="5" cy="5" r="3.5" fill={s.color} opacity="0.6" /></svg>
            ) : (
              <svg width="18" height="8" aria-hidden="true"><path d="M0 4h18" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.dashed ? "5 3" : undefined} /></svg>
            )}
            {s.label}
          </span>
        ))}
        {series.some((s) => s.band) && (
          <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-4 bg-brand/20" />90% bootstrap range</span>
        )}
      </figcaption>
    </figure>
  );
}

function niceStep(raw: number) {
  const p = 10 ** Math.floor(Math.log10(raw));
  const r = raw / p;
  return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * p;
}
