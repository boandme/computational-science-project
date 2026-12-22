import { describe, expect, it } from "vitest";
import { parseCsv } from "@/lib/csv";

describe("CSV parsing", () => {
  it("skips headers and invalid rows and pads dates", () => {
    const r = parseCsv("date,value\n2024-1-2,10\n2024-01-05;20\nbad,1\n2024-01-09,-3\n");
    expect(r.rows).toEqual([["2024-01-02", 10], ["2024-01-05", 20]]);
    expect(r.skipped).toBe(3);
  });
});
