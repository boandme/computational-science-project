import { describe, expect, it } from "vitest";
import { doublingDays, generationPmf, growthRate } from "@/lib/kernels";
import { renewalR } from "@/lib/pipeline";

describe("growth rate from Rₑ", () => {
  const w = generationPmf("ganyani-sg");
  it("is zero at R = 1", () => {
    expect(growthRate(1, w)!).toBeCloseTo(0, 6);
  });
  it("inverts the renewal equation on an exponential epidemic", () => {
    for (const r of [0.07, -0.05]) {
      const I = Array.from({ length: 120 }, (_, t) => 100 * Math.exp(r * t));
      const R = renewalR(I, w)[100];
      expect(growthRate(R, w)!).toBeCloseTo(r, 3);
    }
  });
  it("gives doubling and halving times", () => {
    expect(doublingDays(Math.LN2 / 10)).toBeCloseTo(10, 6);
    expect(doublingDays(-Math.LN2 / 14)).toBeCloseTo(14, 6);
    expect(doublingDays(0)).toBeNull();
    expect(growthRate(NaN, w)).toBeNull();
  });
});
