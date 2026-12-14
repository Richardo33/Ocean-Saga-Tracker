import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, Waves } from "lucide-react";
import { getHeroBySlug } from "@/features/heroes/repository";
import { FACTION_LABELS } from "@/features/heroes/constants";
import { hasAdminSession } from "@/features/auth/session";
import { getPublicBuildDetails } from "@/features/build-details/repository";
import { BuildDetailsPanel } from "@/features/build-details/build-details-panel";
import { HeroManagementDialog } from "@/features/heroes/hero-management-dialog";

async function HeroDetailContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { hero } = await getHeroBySlug(slug);
  if (!hero) notFound();
  const [details, admin] = await Promise.all([getPublicBuildDetails(hero.id, hero.faction, hero.role), hasAdminSession()]);
  return <main className="min-h-screen bg-[#f3fbfd] px-5 py-8 text-slate-950 sm:px-10"><div className="mx-auto max-w-5xl"><Link href="/collection#collection" className="inline-flex items-center gap-2 text-sm font-semibold text-sky-900"><ArrowLeft size={16}/>Kembali ke koleksi</Link><article className="mt-6 grid overflow-hidden rounded-3xl border bg-white shadow-sm md:grid-cols-2"><div className="relative min-h-[360px] bg-gradient-to-br from-sky-100 to-slate-100 md:min-h-[560px]">{hero.imageUrl ? <Image src={hero.imageUrl} alt={hero.name} fill priority sizes="(max-width: 768px) 100vw, 50vw" className="object-cover"/> : <Waves className="absolute left-1/2 top-1/2 size-16 -translate-x-1/2 -translate-y-1/2 text-sky-900/30"/>}</div><div className="flex flex-col justify-center p-7 sm:p-10"><div className="flex items-center gap-2"><span className="w-fit rounded-full bg-sky-100 px-3 py-1 text-xs font-bold tracking-widest text-sky-950">{FACTION_LABELS[hero.faction]}</span><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-black tracking-widest text-amber-950">{hero.rarity}</span></div><h1 className="mt-5 text-4xl font-semibold tracking-tight">{hero.name}</h1><p className="mt-3 text-slate-600">{hero.role || "Ocean Saga hero"}</p><dl className="mt-8 divide-y rounded-xl border px-4"><div className="flex justify-between py-3 text-sm"><dt className="text-slate-500">Faksi</dt><dd className="font-semibold">{FACTION_LABELS[hero.faction]}</dd></div>{details.owned && <div className="flex justify-between py-3 text-sm"><dt className="text-slate-500">Rank akun</dt><dd className="font-semibold">{details.rank}</dd></div>}{hero.releasedAt && <div className="flex justify-between py-3 text-sm"><dt className="text-slate-500">Tanggal rilis</dt><dd className="font-semibold">{hero.releasedAt}</dd></div>}{hero.releaseOrder !== null && <div className="flex justify-between py-3 text-sm"><dt className="text-slate-500">Urutan rilis</dt><dd className="font-semibold">{hero.releaseOrder}</dd></div>}</dl>{hero.externalReferenceUrl && <a href={hero.externalReferenceUrl} target="_blank" rel="noreferrer" className="mt-6 text-sm font-semibold text-sky-800 underline">Referensi hero</a>}{admin && <HeroManagementDialog hero={hero} account={details}/>}</div></article><BuildDetailsPanel details={details} admin={admin}/></div></main>;
}

export default function HeroDetail({ params }: { params: Promise<{ slug: string }> }) {
  return <Suspense fallback={<main className="min-h-screen bg-[#f3fbfd] p-8"><div className="mx-auto h-[560px] max-w-5xl animate-pulse rounded-3xl bg-slate-100" /></main>}><HeroDetailContent params={params} /></Suspense>;
}
