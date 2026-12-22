import { NextResponse } from "next/server";
import { siteSummaries, SOURCE } from "@/lib/sites";

export async function GET() {
  return NextResponse.json({ source: SOURCE, sites: siteSummaries() });
}
