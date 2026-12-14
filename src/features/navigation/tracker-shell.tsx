import type { ReactNode } from "react";
import Link from "next/link";
import { Waves } from "lucide-react";
import { Suspense } from "react";
import { AdminAccessStatus } from "@/features/auth/admin-access-status";

export function TrackerShell({ activeTab, children }: { activeTab: "lineup" | "collection"; children: ReactNode }) {
  return <main className="relative flex min-h-screen flex-col overflow-hidden bg-[#f3fbfd] text-slate-950">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-15%,rgba(14,165,233,0.16),transparent_58%),linear-gradient(180deg,#f3fbfd_0%,#f9fcfd_52%,#eef8fa_100%)]" />
    <header className="relative z-10 flex items-center justify-between border-b border-sky-950/10 px-5 py-4 sm:px-10">
      <Link href="/" className="flex items-center gap-3" aria-label="Ocean Saga Account Tracker home">
        <span className="grid size-10 place-items-center rounded-xl bg-sky-950 text-cyan-100"><Waves aria-hidden="true" size={21} /></span>
        <span><span className="block text-sm font-bold tracking-tight sm:text-base">Ocean Saga</span><span className="block text-[11px] font-medium uppercase tracking-[0.18em] text-slate-500">Account Tracker</span></span>
      </Link>
      <Suspense fallback={<span aria-hidden="true" className="h-9 w-28 animate-pulse rounded-full bg-slate-200" />}><AdminAccessStatus /></Suspense>
    </header>

    <nav aria-label="Navigasi utama" className="relative z-10 mx-auto flex w-full max-w-6xl gap-2 px-5 pt-5 sm:px-10">
      <Link href="/" aria-current={activeTab === "lineup" ? "page" : undefined} className={`rounded-full border px-5 py-2 text-sm font-semibold transition ${activeTab === "lineup" ? "border-sky-950 bg-sky-950 text-white" : "border-slate-200 bg-white/75 text-slate-600 hover:bg-white"}`}>Lineup</Link>
      <Link href="/collection" aria-current={activeTab === "collection" ? "page" : undefined} className={`rounded-full border px-5 py-2 text-sm font-semibold transition ${activeTab === "collection" ? "border-sky-950 bg-sky-950 text-white" : "border-slate-200 bg-white/75 text-slate-600 hover:bg-white"}`}>Hero Collection</Link>
    </nav>

    <section className="relative z-10 mx-auto flex w-full max-w-6xl flex-col justify-center px-5 py-12 sm:px-10 sm:py-16">
      <div className="max-w-2xl">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-sky-900/10 bg-white/70 px-3 py-1.5 text-xs font-semibold text-sky-950 shadow-sm"><span className="size-2 rounded-full bg-emerald-500" /> Public · Read only</div>
        <h1 className="max-w-xl text-4xl font-semibold leading-[1.08] tracking-[-0.04em] text-slate-950 sm:text-6xl">Your account, <span className="text-sky-800">charted.</span></h1>
        <p className="mt-5 max-w-lg text-base leading-7 text-slate-600 sm:text-lg">A home for your Ocean Saga collection and account progress. Browse the roster and keep your account details in one place.</p>
        <div className="mt-8 flex flex-wrap gap-3 text-sm text-slate-600"><span className="rounded-full border border-slate-200 bg-white/75 px-4 py-2">Hero collection</span><span className="rounded-full border border-slate-200 bg-white/75 px-4 py-2">Roll history</span><span className="rounded-full border border-slate-200 bg-white/75 px-4 py-2">Team progress</span><span className="rounded-full border border-slate-200 bg-white/75 px-4 py-2">Devil Fruit &amp; Pet</span></div>
      </div>
    </section>

    {children}
    <footer className="relative z-10 border-t border-sky-950/10 px-5 py-4 text-center text-xs text-slate-500 sm:px-10">Account progress only · Hero mechanics and build references belong to their original sources.</footer>
  </main>;
}
