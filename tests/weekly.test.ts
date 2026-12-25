import { describe, expect, it } from "vitest";
import { callOf, streak, weeklyCalls } from "@/lib/weekly";
import { dayIndex, isoOf, type DayPoint } from "@/lib/pipeline";

const mk = (start: string, Rs: number[], provTail = 0): DayPoint[] =>
  Rs.map((R, i) => ({
    date: isoOf(dayIndex(start) + i), smooth: 1, incidence: 1, incLo: 1, incHi: 1,
    R, rLo: R - 0.05, rHi: R + 0.05, provisional: i >= Rs.length - provTail,
  }));

describe("weekly calls", () => {
  it("uses the verdict rule on the 90% range", () => {
    expect(callOf(1.01, 1.2)).toBe("growing");
    expect(callOf(0.8, 0.99)).toBe("shrinking");
    expect(callOf(0.95, 1.05)).toBe("uncertain");
  });
  it("steps back 7 days from the last settled day and skips provisional days", () => {
    const days = mk("2025-01-01", Array.from({ length: 70 }, (_, i) => (i < 35 ? 0.8 : 1.2)), 10);
    const calls = weeklyCalls(days, 8);
    expect(calls[0].date).toBe(isoOf(dayIndex("2025-01-01") + 59));
    expect(calls[1].date).toBe(isoOf(dayIndex("2025-01-01") + 52));
    expect(calls).toHaveLength(8);
    expect(calls[0].call).toBe("growing");
    expect(calls[7].call).toBe("shrinking");
  });
  it("counts how many weeks in a row the newest call has held", () => {
    const days = mk("2025-01-01", Array.from({ length: 70 }, (_, i) => (i < 35 ? 0.8 : 1.2)), 10);
    const calls = weeklyCalls(days, 8);
    expect(streak(calls)).toBe(4); // days 59, 52, 45, 38 are growing; day 31 is shrinking
    expect(streak([])).toBe(0);
  });
});
