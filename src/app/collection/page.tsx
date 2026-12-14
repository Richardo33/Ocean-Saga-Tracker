import { Suspense } from "react";
import { HeroCollectionLoader } from "@/features/heroes/collection-loader";
import { TrackerShell } from "@/features/navigation/tracker-shell";

export default function CollectionPage() {
  return <TrackerShell activeTab="collection">
    <Suspense fallback={<section className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-10"><div className="h-40 animate-pulse rounded-2xl bg-slate-100" /></section>}><HeroCollectionLoader /></Suspense>
  </TrackerShell>;
}
