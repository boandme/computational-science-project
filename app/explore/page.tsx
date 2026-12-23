import type { Metadata } from "next";
import { ExplorerFromUrl } from "@/components/ExplorerFromUrl";

export const metadata: Metadata = { title: "Explore a plant · SewerSignal" };

export default function ExplorePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="text-3xl font-semibold tracking-tight">Explore a treatment plant</h1>
      <p className="mt-2 max-w-3xl text-muted">
        From raw wastewater measurements to when people were infected, and whether infections were growing. Every step is
        recalculated each time you change a setting.
      </p>
      <div className="mt-6">
        <ExplorerFromUrl />
      </div>
    </div>
  );
}
