import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { IBM_Plex_Mono, IBM_Plex_Sans, IBM_Plex_Sans_Condensed } from "next/font/google";
import "./globals.css";

const text = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-text", display: "swap" });
const cond = IBM_Plex_Sans_Condensed({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-cond", display: "swap" });
const num = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-num", display: "swap" });

export const metadata: Metadata = {
  title: "SewerSignal: infections and Rₑ from wastewater",
  description:
    "Turn SARS-CoV-2 wastewater measurements from US treatment plants into a reconstructed infection curve and the effective reproduction number, with uncertainty, sensitivity checks and a validation lab.",
};
export const viewport: Viewport = { themeColor: "#1f4e79", width: "device-width", initialScale: 1 };

const NAV = [
  ["/explore", "Explore", "Explore"],
  ["/lab", "Validation lab", "Checks"],
  ["/upload", "Your data", "Your data"],
  ["/method", "Method", "Method"],
] as const;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${text.variable} ${cond.variable} ${num.variable}`}>
      <body className="min-h-screen flex flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 bg-white px-3 py-2 rounded z-50">Skip to content</a>
        <header className="border-b-[3px] border-rule bg-white">
          <nav aria-label="Main" className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
            <Link href="/" className="flex shrink-0 items-center gap-2 font-head text-xl font-bold">
              <Logo />
              <span className="sr-only sm:not-sr-only">SewerSignal</span>
            </Link>
            <ul className="flex items-center gap-0.5 overflow-x-auto text-[15px] sm:gap-1 sm:text-base">
              {NAV.map(([href, label, short]) => (
                <li key={href} className="shrink-0"><Link className="block px-2 py-2 underline-offset-4 hover:text-brand-dark hover:underline sm:px-3" href={href}><span className="sm:hidden">{short}</span><span className="hidden sm:inline">{label}</span></Link></li>
              ))}
            </ul>
          </nav>
        </header>
        <main id="main" className="flex-1">{children}</main>
        <footer className="border-t-2 border-rule bg-paper">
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
