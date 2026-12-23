import { siteSummaries, SOURCE } from "@/lib/sites";

export async function GET() {
  return Response.json({ source: SOURCE, sites: siteSummaries() });
}
