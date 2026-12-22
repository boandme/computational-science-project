import type { Metadata } from "next";
import { Upload } from "@/components/Upload";

export const metadata: Metadata = { title: "Your own data · SewerSignal" };

export default function UploadPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-semibold tracking-tight">Analyse your own wastewater data</h1>
      <p className="mt-2 max-w-3xl text-muted">
        For a utility or health department with its own SARS-CoV-2 measurements. Any consistent unit works, because the method only uses the
        shape of the curve.
      </p>
      <div className="mt-6">
        <Upload />
      </div>
    </div>
  );
}
