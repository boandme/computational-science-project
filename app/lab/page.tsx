import type { Metadata } from "next";
import { Lab } from "@/components/Lab";
import { ClinicalCheck } from "@/components/ClinicalCheck";
import { RealtimeCheck } from "@/components/RealtimeCheck";

export const metadata: Metadata = { title: "Validation lab · SewerSignal" };

export default function LabPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="text-4xl">Validation lab</h1>
      <p className="mt-2 max-w-3xl text-muted">
        Three checks. Real data has no answer key, so first the estimates are compared with hospital admissions in the same states, then the calls the app would have made at the time are replayed. Then, below,
        an epidemic with a chosen R is simulated with the renewal equation, passed through the shedding kernel, sampled with noise and analysed
        by exactly the same pipeline; the dashed brown lines are the truth.
      </p>
      <div className="mt-8">
        <ClinicalCheck />
      </div>
      <div className="mt-12">
        <RealtimeCheck />
      </div>
      <h2 className="mt-14 text-2xl">Simulated epidemics with a known answer</h2>
      <div className="mt-4">
        <Lab />
      </div>
    </div>
  );
}
