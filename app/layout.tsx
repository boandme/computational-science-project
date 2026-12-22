import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import "./globals.css";

export const metadata: Metadata = {
  title: "SewerSignal: infections and Rₑ from wastewater",
  description:
    "Turn SARS-CoV-2 wastewater measurements from US treatment plants into a reconstructed infection curve and the effective reproduction number, with uncertainty, sensitivity checks and a validation lab.",
};
export const viewport: Viewport = { themeColor: "#0f6e7a", width: "device-width", initialScale: 1 };

const NAV = [
  ["/explore", "Explore"],
  ["/lab", "Validation lab"],
  ["/upload", "Your data"],
  ["/method", "Method"],
] as const;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 bg-white px-3 py-2 rounded z-50">Skip to content</a>
        <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
          <nav aria-label="Main" className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
            <Link href="/" className="flex shrink-0 items-center gap-2 text-lg font-semibold tracking-tight">
              <Logo />
              <span className="hidden sm:inline">SewerSignal</span>
            </Link>
            <ul className="flex items-center gap-0.5 overflow-x-auto text-sm sm:gap-1 sm:text-[15px]">
              {NAV.map(([href, label]) => (
                <li key={href} className="shrink-0"><Link className="rounded-md px-2 py-1.5 hover:bg-brand-soft sm:px-3" href={href}>{label}</Link></li>
              ))}
            </ul>
          </nav>
        </header>
        <main id="main" className="flex-1">{children}</main>
        <footer className="border-t border-line bg-white">
          <div className="mx-auto max-w-7xl space-y-1 px-4 py-6 text-sm text-muted">
            <p>
              Wastewater data: CDC National Wastewater Surveillance System (NWSS), public SARS-CoV-2 concentration dataset on data.cdc.gov
              (archived September 2025). SewerSignal is an independent research and teaching tool, not an official CDC product.
            </p>
            <p>Estimates are relative (an index, not case counts) and the most recent ~10 days are provisional.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
