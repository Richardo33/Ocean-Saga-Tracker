"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, History, Waves } from "lucide-react";
import { FACTION_LABELS, HERO_FACTIONS, HERO_UPGRADE_RULES, type HeroFaction, type HeroRank } from "@/features/heroes/constants";
import { upgradeHeroAction } from "./actions";
import type { UpgradeHero, UpgradeTransaction } from "./repository";

type Props = { configured: boolean; unavailable?: boolean; heroes: UpgradeHero[]; transactions: UpgradeTransaction[] };

export function UpgradeManager({ configured, unavailable, heroes, transactions }: Props) {
  const [faction, setFaction] = useState<HeroFaction | "all">("all");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  const [busy, startTransition] = useTransition();
  const router = useRouter();
  const filtered = useMemo(() => heroes.filter((hero) => faction === "all" || hero.faction === faction).sort((a, b) => a.name.localeCompare(b.name)), [heroes, faction]);
  const heroById = useMemo(() => new Map(heroes.map((hero) => [hero.heroId, hero])), [heroes]);

  function upgrade(hero: UpgradeHero) {
    const rule = HERO_UPGRADE_RULES[hero.rank as Exclude<HeroRank, "E5">];
    if (!rule || hero.dupeStock < rule.dupeCost || busy) return;
    if (!window.confirm(`Upgrade ${hero.name} dari ${hero.rank} ke ${rule.nextRank}?`)) return;
    setNotice("");
    setBusyId(hero.heroId);
    startTransition(async () => {
      const result = await upgradeHeroAction({ heroId: hero.heroId });
      setNotice(result.ok ? `${hero.name} berhasil di-upgrade ke ${result.rank}.` : result.message);
      setBusyId("");
      if (result.ok) router.refresh();
    });
  }

  return <main className="min-h-screen bg-[#f3fbfd] px-4 py-6 text-slate-950 sm:px-8">
    <div className="mx-auto max-w-6xl">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3"><div><Link href="/" className="text-sm font-semibold text-sky-900">← Kembali ke koleksi</Link><p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-sky-800">Phase 4 · Rank progression</p><h1 className="mt-1 text-3xl font-semibold tracking-tight">Hero Upgrade</h1><p className="mt-2 max-w-2xl text-sm text-slate-600">Upgrade selalu berurutan. Biaya dupe dihitung dan diperiksa lagi di database sebelum rank maupun stok berubah.</p></div><span className="rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800">Admin only</span></header>
      {!configured || unavailable ? <div className="rounded-2xl border border-dashed bg-white p-8 text-center text-sm text-slate-600">{configured ? "Data upgrade belum dapat dimuat. Pastikan migrasi Phase 4 sudah dijalankan." : "Koneksi database belum dikonfigurasi."}</div> : <>
        {notice && <p role="status" className="mb-4 rounded-xl border border-sky-200 bg-white p-3 text-sm text-sky-950">{notice}</p>}
        <div className="mb-5 flex gap-2 overflow-x-auto pb-2">{(["all", ...HERO_FACTIONS] as const).map((item) => <button key={item} onClick={() => setFaction(item)} className={`min-h-11 shrink-0 rounded-full px-4 text-xs font-bold ${faction === item ? "bg-sky-950 text-white" : "border bg-white text-slate-600"}`}>{item === "all" ? "ALL" : FACTION_LABELS[item]}</button>)}</div>
        {filtered.length === 0 ? <div className="rounded-2xl border border-dashed bg-white p-8 text-center text-sm text-slate-600">Belum ada hero yang dimiliki dengan rank untuk di-upgrade.</div> : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{filtered.map((hero) => {
          const rule = hero.rank === "E5" ? null : HERO_UPGRADE_RULES[hero.rank as Exclude<HeroRank, "E5">];
          const remaining = rule ? Math.max(0, rule.dupeCost - hero.dupeStock) : 0;
          const ready = !!rule && remaining === 0;
          const heroHistory = transactions.filter((transaction) => transaction.heroId === hero.heroId);
          return <article key={hero.heroId} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex gap-3 p-4"><Link href={`/heroes/${hero.slug}`} className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-sky-50">{hero.imageUrl ? <Image src={hero.imageUrl} alt={hero.name} fill sizes="80px" className="object-cover"/> : <Waves className="text-sky-800/50"/>}</Link><div className="min-w-0 flex-1"><Link href={`/heroes/${hero.slug}`} className="font-semibold hover:text-sky-800">{hero.name}</Link><p className="mt-1 text-xs text-slate-500">{FACTION_LABELS[hero.faction]} · {hero.rank}</p><p className="mt-3 text-sm font-medium">Dupe tersedia: <span className="tabular-nums">{hero.dupeStock}</span></p></div></div>
            <div className="border-t bg-slate-50/70 p-4">{rule ? <><div className="flex items-center justify-between text-sm"><span className="text-slate-600">Rank berikutnya</span><span className="inline-flex items-center gap-1 font-bold">{hero.rank} <ArrowRight size={14}/> {rule.nextRank}</span></div><div className="mt-2 flex items-center justify-between text-sm"><span className="text-slate-600">Kebutuhan dupe</span><span className="font-semibold">{hero.dupeStock} / {rule.dupeCost}{rule.dupeCost === 0 ? " · tanpa SS dupe" : ""}</span></div>{rule.dupeCost > 0 && <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-sky-700 transition-all" style={{ width: `${Math.min(100, hero.dupeStock / rule.dupeCost * 100)}%` }}/></div>}<button onClick={() => upgrade(hero)} disabled={!ready || busy} className="mt-4 min-h-12 w-full rounded-xl bg-sky-950 px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300">{busy && busyId === hero.heroId ? "Memproses…" : ready ? `Upgrade ke ${rule.nextRank}` : `Butuh ${remaining} dupe lagi`}</button>{rule.dupeCost === 0 && <p className="mt-2 text-center text-[11px] text-slate-500">Material fodder game lain tidak dicatat di tracker.</p>}</> : <div className="flex items-center justify-center gap-2 rounded-xl bg-emerald-50 py-3 text-sm font-semibold text-emerald-800"><Check size={17}/>Rank maksimum E5</div>}</div>
            {heroHistory.length > 0 && <details className="border-t px-4 py-3"><summary className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600"><History size={14}/>Riwayat upgrade ({heroHistory.length})</summary><div className="mt-2 space-y-2">{heroHistory.map((transaction) => <div key={transaction.id} className="flex items-center justify-between gap-2 text-xs"><span>{transaction.fromRank} → {transaction.toRank}</span><span className="text-slate-500">{transaction.quantity === 0 ? "0 dupe" : `${transaction.quantity} dupe`}</span></div>)}</div></details>}
          </article>;
        })}</div>}
        {transactions.length > 0 && <section className="mt-10"><h2 className="text-lg font-semibold">Riwayat upgrade terbaru</h2><div className="mt-3 divide-y rounded-2xl border bg-white px-4">{transactions.slice(0, 20).map((transaction) => <div key={transaction.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="font-medium">{heroById.get(transaction.heroId)?.name ?? "Hero"}</span><span className="text-slate-600">{transaction.fromRank} → {transaction.toRank}</span><span className="text-xs text-slate-500">{new Date(transaction.createdAt).toLocaleString("id-ID")}</span></div>)}</div></section>}
      </>}
    </div>
  </main>;
}
