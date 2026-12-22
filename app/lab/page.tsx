import type { Metadata } from "next";
import { Lab } from "@/components/Lab";

export const metadata: Metadata = { title: "Validation lab · SewerSignal" };

export default function LabPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="text-3xl font-semibold tracking-tight">Validation lab</h1>
      <p className="mt-2 max-w-3xl text-muted">
        Real data has no answer key, so here the answer is known. An epidemic with a chosen R is simulated with the renewal equation,
        passed through the shedding kernel, sampled with noise, and then analysed by exactly the same pipeline. The dashed red lines
        are the truth.
      </p>
      <div className="mt-6">
        <Lab />
      </div>
    </div>
  );
}
