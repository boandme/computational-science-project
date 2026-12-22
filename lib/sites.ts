import data from "@/data/sites.json";
import type { Obs } from "./pipeline";

export interface Site {
  id: string;
  key: string;
  label: string;
  state: string;
  population: number | null;
  normalization: string | null;
  sampleLocation: string | null;
  series: Obs[];
}

export const SITES: Site[] = (data as unknown as { sites: Site[] }).sites;
export const SOURCE = (data as unknown as { source: string }).source;

export function siteSummaries() {
  return SITES.map(({ series, ...s }) => ({ ...s, samples: series.length, first: series[0]?.[0], last: series[series.length - 1]?.[0] }));
}
