"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Explorer } from "./Explorer";

function Inner() {
  const value = useSearchParams().get("site") ?? undefined;
  return <Explorer initial={value} />;
}

/** Explorer, starting from the ?site= value in the URL when there is one. */
export function ExplorerFromUrl() {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Inner />
    </Suspense>
  );
}
