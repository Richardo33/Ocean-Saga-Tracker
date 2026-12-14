import { Suspense } from "react";
import { PublicRollHistory } from "@/features/roll/public-history";
import { FruitPetInventoryLoader } from "@/features/inventory/loader";
import { TeamLineupsLoader } from "@/features/teams/loader";
import { TrackerShell } from "@/features/navigation/tracker-shell";

export default function Home() {
  return <TrackerShell activeTab="lineup">
    <Suspense fallback={<section className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-10"><div className="h-40 animate-pulse rounded-2xl bg-slate-100" /></section>}><TeamLineupsLoader /></Suspense>
    <Suspense fallback={<section className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-10"><div className="h-28 animate-pulse rounded-2xl bg-slate-100" /></section>}><PublicRollHistory /></Suspense>
    <Suspense fallback={<section className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-10"><div className="h-40 animate-pulse rounded-2xl bg-slate-100" /></section>}><FruitPetInventoryLoader /></Suspense>
  </TrackerShell>;
}
