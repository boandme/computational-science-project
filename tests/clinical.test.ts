import { describe, expect, it } from "vitest";
import { directionAgreement, laggedCorrelation, logGrowth, weekly } from "@/lib/clinical";

describe("clinical comparison helpers", () => {
  it("averages days into weeks ending on the given date", () => {
    const days = Array.from({ length: 14 }, (_, i) => ({ date: `2024-01-${String(i + 1).padStart(2, "0")}`, v: i < 7 ? 1 : 3 }));
    expect(weekly(days, ["2024-01-07", "2024-01-14", "2024-01-21"])).toEqual([1, 3, null]);
  });
  it("finds the lag at which one series leads another", () => {
    const x = Array.from({ length: 60 }, (_, i) => Math.sin(i / 3));
    const y = [0, 0, ...x.slice(0, 58)]; // y is x delayed by 2 weeks
    const best = [0, 1, 2, 3, 4].map((k) => laggedCorrelation(x, y, k).r);
    expect(best.indexOf(Math.max(...best))).toBe(2);
    expect(best[2]).toBeCloseTo(1, 6);
  });
  it("scores direction only on weeks with a clear change", () => {
    const g = logGrowth([100, 130, 131, 100, 70]); // +26%, +0.8% (ignored), -27%, -36%
    expect(directionAgreement([1, 1, 1, 1, -1], g, 0)).toEqual({ share: 2 / 3, n: 3 });
  });
});
