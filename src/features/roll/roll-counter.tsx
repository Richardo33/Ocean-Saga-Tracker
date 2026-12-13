"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, ChevronDown, History, Minus, Plus, Search, Waves } from "lucide-react";
import { FACTION_LABELS, HERO_FACTIONS, type HeroFaction } from "@/features/heroes/constants";
import type { Hero } from "@/types/domain";
import type { RollHistoryItem } from "./repository";
import { saveRollAction } from "./actions";

export function RollCounter({ heroes, configured, unavailable, history }: { heroes: Hero[]; configured: boolean; unavailable: boolean; history: RollHistoryItem[] }) {
  const [faction, setFaction] = useState<HeroFaction>(HERO_FACTIONS[0]);
  const [query, setQuery] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [eventName, setEventName] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();
  const [requestKey, setRequestKey] = useState<string | null>(null);
  const requestKeyRef = useRef<string | null>(null);
  const router = useRouter();
  const hasUnsaved = Object.values(counts).some((value) => value > 0);
  const selected = useMemo(() => heroes.filter((hero) => hero.faction === faction && hero.name.toLocaleLowerCase().includes(query.toLocaleLowerCase())).sort((a, b) => a.name.localeCompare(b.name)), [heroes, faction, query]);
  const summary = useMemo(() => heroes.filter((hero) => (counts[hero.id] ?? 0) > 0).sort((a, b) => HERO_FACTIONS.indexOf(a.faction) - HERO_FACTIONS.indexOf(b.faction) || a.name.localeCompare(b.name)), [heroes, counts]);
  const totalCount = Object.values(counts).reduce((sum, value) => sum + value, 0);

  useEffect(() => {
    if (!hasUnsaved) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsaved]);

  function updateCount(heroId: string, change: number) {
    setCounts((current) => {
      const next = Math.min(99999, Math.max(0, (current[heroId] ?? 0) + change));
      if (next === 0) { const rest = { ...current }; delete rest[heroId]; return rest; }
      return { ...current, [heroId]: next };
    });
  }

  function saveRoll() {
    const key = requestKeyRef.current ?? crypto.randomUUID();
    requestKeyRef.current = key;
    setRequestKey(key);
    startTransition(async () => {
      const result = await saveRollAction({ name: eventName, requestKey: key, results: summary.map((hero) => ({ heroId: hero.id, quantity: counts[hero.id] })) });
      if (!result.ok) { setNotice(result.message); return; }
      requestKeyRef.current = null;
      setRequestKey(null);
      setCounts({}); setEventName(""); setReviewOpen(false); setNotice("Roll berhasil disimpan. Stok dupe dan histori akun sudah diperbarui.");
      router.refresh();
    });
  }

  return <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-8">
    <Link href="/" onClick={(event) => { if (hasUnsaved && !window.confirm("Roll belum disimpan. Tinggalkan halaman dan buang hitungan ini?")) event.preventDefault(); }} className="inline-flex items-center gap-2 text-sm font-semibold text-sky-900"><ArrowLeft size={16}/>Dashboard</Link>
    <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-sky-800">Recruit session</p><h1 className="mt-1 text-3xl font-semibold tracking-tight">Roll Counter</h1><p className="mt-2 text-sm text-slate-600">Pilih jumlah hasil roll per hero. Hitungan baru masuk ke akun setelah ditinjau dan disimpan.</p></div><div className="flex items-center gap-2 rounded-xl border bg-white px-4 py-3 shadow-sm"><Waves className="text-sky-800" size={18}/><div><span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Current session</span><span className="font-semibold tabular-nums">{totalCount} {totalCount === 1 ? "copy" : "copies"}</span></div></div></div>

    {(!configured || unavailable) && <div role="status" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{!configured ? "Supabase belum terhubung." : "Data roll tidak dapat dimuat. Periksa koneksi database dan migrasi."}</div>}
    {configured && !unavailable && heroes.length === 0 && <div className="mt-6 rounded-xl border border-dashed bg-white p-8 text-center text-sm text-slate-600">Belum ada hero. Tambahkan hero melalui koleksi sebelum mencatat roll.</div>}
    {heroes.length > 0 && <>
      <div className="sticky top-[57px] z-10 -mx-4 mt-6 border-y border-slate-200 bg-[#f3fbfd]/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:px-3"><div className="flex gap-2 overflow-x-auto">{HERO_FACTIONS.map((item) => <button key={item} aria-pressed={faction === item} onClick={() => setFaction(item)} className={`min-h-11 min-w-14 rounded-full px-4 text-xs font-bold tracking-wide transition ${faction === item ? "bg-sky-950 text-white shadow-sm" : "bg-white text-slate-600 hover:bg-sky-50"}`}>{FACTION_LABELS[item]}</button>)}</div></div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><label className="relative block flex-1 sm:max-w-sm"><Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari hero dalam faksi ini…" className="h-11 w-full rounded-full border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none focus:border-sky-700 focus:ring-2 focus:ring-sky-700/15"/></label><span className="text-xs font-medium text-slate-500">Urut alfabetis · {selected.length} hero</span></div>
      {selected.length === 0 ? <div className="mt-4 rounded-xl border border-dashed bg-white p-8 text-center text-sm text-slate-600">Tidak ada hero dalam hasil pencarian.</div> : <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">{selected.map((hero) => <article key={hero.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><Link href={`/heroes/${hero.slug}`} onClick={(event) => { if (hasUnsaved && !window.confirm("Roll belum disimpan. Tinggalkan halaman dan buang hitungan ini?")) event.preventDefault(); }} className="group block"><div className="relative aspect-[4/3.6] bg-gradient-to-br from-sky-100 to-slate-100">{hero.imageUrl ? <Image src={hero.imageUrl} alt={hero.name} fill sizes="(max-width:640px) 50vw,(max-width:1024px) 33vw,25vw" className="object-cover transition group-hover:scale-[1.03]"/> : <Waves size={32} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-sky-900/35"/>}</div><div className="p-3 pb-1"><h2 className="truncate text-sm font-semibold">{hero.name}</h2></div></Link><div className="flex items-center justify-between gap-2 p-3 pt-2"><button aria-label={`Kurangi ${hero.name}`} onClick={() => updateCount(hero.id, -1)} disabled={!counts[hero.id]} className="grid size-12 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35"><Minus size={18}/></button><output aria-label={`Jumlah ${hero.name}`} className="min-w-8 text-center text-lg font-bold tabular-nums">{counts[hero.id] ?? 0}</output><button aria-label={`Tambah ${hero.name}`} onClick={() => updateCount(hero.id, 1)} className="grid size-12 shrink-0 place-items-center rounded-xl bg-sky-800 text-white shadow-sm hover:bg-sky-700 active:scale-95"><Plus size={19}/></button></div></article>)}</div>}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_rgba(15,23,42,.08)] backdrop-blur sm:static sm:mt-6 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none"><button disabled={!hasUnsaved} onClick={() => { setNotice(""); setReviewOpen(true); }} className="mx-auto flex min-h-12 w-full max-w-6xl items-center justify-center gap-2 rounded-xl bg-sky-950 px-5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:bg-slate-300 sm:w-auto sm:min-w-48"><Check size={18}/>Review Roll{hasUnsaved && <span className="rounded-full bg-white/20 px-2 py-0.5 tabular-nums">{totalCount}</span>}</button></div>
    </>}

    {notice && <p role="status" className="mt-5 rounded-lg bg-sky-50 p-3 text-sm text-sky-950">{notice}</p>}
    <section className="mt-12"><div className="flex items-center gap-2"><History size={18} className="text-sky-800"/><h2 className="text-xl font-semibold">Roll History</h2></div><p className="mt-1 text-sm text-slate-600">Event terbaru ditampilkan dengan hasil berdasarkan faksi dan nama hero.</p>{history.length === 0 ? <div className="mt-4 rounded-xl border border-dashed bg-white p-6 text-sm text-slate-500">Belum ada roll yang tersimpan.</div> : <div className="mt-4 space-y-3">{history.map((event) => <details key={event.id} className="group rounded-2xl border border-slate-200 bg-white"><summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3"><span><span className="block font-semibold">{event.name}</span><span className="mt-1 block text-xs text-slate-500">{new Date(event.rolledAt).toISOString().replace("T", " ").slice(0, 16)} UTC · {event.results.reduce((sum, result) => sum + result.quantity, 0)} copies</span></span><ChevronDown size={17} className="shrink-0 transition group-open:rotate-180"/></summary><div className="border-t px-4 py-3">{event.results.map((result) => <div key={result.heroId} className="flex items-center justify-between py-1.5 text-sm"><span className="flex items-center gap-2"><span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold">{FACTION_LABELS[result.faction as HeroFaction] ?? result.faction}</span>{result.name}</span><span className="font-semibold tabular-nums">+{result.quantity}</span></div>)}</div></details>)}</div>}</section>

    {reviewOpen && <div role="presentation" className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !pending && !requestKey) setReviewOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="review-title" className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-sky-700">Periksa sebelum simpan</p><h2 id="review-title" className="mt-1 text-2xl font-semibold">Review Roll</h2></div><button disabled={pending || Boolean(requestKey)} aria-label="Tutup review" onClick={() => setReviewOpen(false)} className="grid size-10 place-items-center rounded-full hover:bg-slate-100">×</button></div><label className="mt-5 block text-sm font-semibold">Nama event roll<input required autoFocus disabled={pending || Boolean(requestKey)} value={eventName} onChange={(event) => setEventName(event.target.value)} maxLength={160} placeholder="Contoh: Recruit Session – Dec 2026" className="mt-1.5 h-11 w-full rounded-lg border px-3 text-sm font-normal outline-none focus:border-sky-700"/></label><div className="mt-4 max-h-[38dvh] overflow-y-auto rounded-xl border px-3">{summary.map((hero) => <div key={hero.id} className="flex items-center justify-between border-b py-2.5 last:border-0"><span className="flex items-center gap-2 text-sm"><span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold">{FACTION_LABELS[hero.faction]}</span>{hero.name}</span><span className="font-bold tabular-nums">{counts[hero.id]}</span></div>)}</div><div className="mt-3 flex justify-between text-sm"><span className="text-slate-500">Total copies</span><strong>{totalCount}</strong></div>{notice && <p role="alert" className="mt-3 text-sm text-red-700">{notice}</p>}<div className="mt-5 grid grid-cols-2 gap-3"><button disabled={pending || Boolean(requestKey)} onClick={() => setReviewOpen(false)} className="min-h-12 rounded-xl border px-4 text-sm font-semibold">Kembali</button><button disabled={pending || !eventName.trim() || summary.length === 0} onClick={saveRoll} className="min-h-12 rounded-xl bg-sky-950 px-4 text-sm font-bold text-white disabled:opacity-50">{pending ? "Menyimpan…" : requestKey ? "Coba simpan lagi" : "Save Roll"}</button></div></section></div>}
  </div>;
}
