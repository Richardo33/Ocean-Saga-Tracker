"use client";

import { useMemo, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search, Waves } from "lucide-react";
import { createHeroAction } from "./actions";
import { ImageUploadField } from "./image-upload-field";
import { FACTION_LABELS, HERO_FACTIONS, HERO_ROLES, HERO_ROLE_LABELS, type HeroFaction } from "./constants";
import type { Hero } from "@/types/domain";

export function HeroCollection({ heroes, configured, unavailable, admin }: { heroes: Hero[]; configured: boolean; unavailable?: boolean; admin: boolean }) {
  const [faction, setFaction] = useState<HeroFaction | "all">("all");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, startTransition] = useTransition();
  const router = useRouter();
  const filtered = useMemo(() => heroes.filter((hero) => (faction === "all" || hero.faction === faction) && hero.name.toLowerCase().includes(query.toLowerCase())), [heroes, faction, query]);
  async function submitCreate(form: HTMLFormElement) { const data = await createHeroAction(new FormData(form)); setNotice("success" in data ? "Hero berhasil ditambahkan." : data.error); if ("success" in data) { form.reset(); setAdding(false); router.refresh(); } }
  return <section id="collection" className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-16 sm:px-10">
    <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-sky-800">Collection</p><h2 className="mt-2 text-3xl font-semibold tracking-tight">Hero collection</h2><p className="mt-2 text-sm text-slate-600">Katalog publik Ã‚Â· dikelola secara privat oleh admin</p></div>
      {admin && <button onClick={() => setAdding((value) => !value)} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-sky-950 px-4 text-sm font-semibold text-white hover:bg-sky-800"><Plus size={17}/>{adding ? "Tutup form" : "Tambah hero"}</button>}
    </div>
    {!configured || unavailable ? <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white/70 p-10 text-center"><Waves className="mx-auto text-sky-700"/><h3 className="mt-3 font-semibold">{configured ? "Koleksi belum dapat dimuat" : "Koleksi belum terhubung"}</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">{configured ? "Periksa migrasi database dan koneksi Supabase. Data hero akan muncul setelah layanan tersedia." : "Hubungkan project Supabase dan jalankan migrasi database untuk menampilkan koleksi."}</p></div> : <>
      {adding && admin && <form onSubmit={(event) => { event.preventDefault(); startTransition(() => void submitCreate(event.currentTarget)); }} className="mt-6 grid gap-3 rounded-2xl border border-sky-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-xs font-semibold text-slate-600">Nama hero<input required name="name" maxLength={120} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"/></label>
        <label className="text-xs font-semibold text-slate-600">Faksi<select name="faction" className="mt-1 h-10 w-full rounded-lg border px-3 text-sm">{HERO_FACTIONS.map((item)=><option key={item} value={item}>{FACTION_LABELS[item]}</option>)}</select></label>
        <label className="text-xs font-semibold text-slate-600">Role (opsional)<select name="role" defaultValue="" className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"><option value="">Pilih role</option>{HERO_ROLES.map((role) => <option key={role} value={role}>{HERO_ROLE_LABELS[role]}</option>)}</select></label>
        <div className="text-xs font-semibold text-slate-600"><p className="mb-2">Gambar hero ? wajib ? maks 5 MB</p><ImageUploadField key={adding ? "new-hero-image" : "closed-hero-form"} required/></div>
        <button disabled={busy} className="h-10 rounded-lg bg-sky-800 px-4 text-sm font-semibold text-white disabled:opacity-50">{busy ? "MenyimpanÃ¢â‚¬Â¦" : "Simpan hero"}</button>
      </form>}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex gap-2 overflow-x-auto pb-1"><button onClick={()=>setFaction("all")} className={`rounded-full px-4 py-2 text-xs font-bold ${faction==="all"?"bg-sky-950 text-white":"bg-white text-slate-600"}`}>ALL</button>{HERO_FACTIONS.map((item)=><button key={item} onClick={()=>setFaction(item)} className={`rounded-full px-4 py-2 text-xs font-bold ${faction===item?"bg-sky-950 text-white":"bg-white text-slate-600"}`}>{FACTION_LABELS[item]}</button>)}</div><label className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Cari heroÃ¢â‚¬Â¦" className="h-10 w-full rounded-full border bg-white pl-9 pr-4 text-sm sm:w-56"/></label></div>
      {notice && <p role="status" className="mt-3 text-sm text-sky-900">{notice}</p>}
      {filtered.length === 0 ? <div className="mt-8 rounded-2xl border border-dashed bg-white/70 p-10 text-center text-sm text-slate-600">Belum ada hero pada koleksi ini.</div> : <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">{filtered.map((hero)=><article key={hero.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><Link href={`/heroes/${hero.slug}`} className="group block"><div className="relative aspect-[4/4.6] bg-gradient-to-br from-sky-100 to-slate-100">{hero.imageUrl ? <Image src={hero.imageUrl} alt={hero.name} fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover transition duration-300 group-hover:scale-[1.03]"/> : <Waves className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-sky-800/40"/>}<span className="absolute left-3 top-3 rounded-full bg-slate-950/75 px-2.5 py-1 text-[10px] font-bold tracking-wider text-white">{FACTION_LABELS[hero.faction]}</span><span className="absolute right-3 top-3 rounded-full bg-amber-300 px-2.5 py-1 text-[10px] font-black tracking-wider text-amber-950">{hero.rarity}</span></div><div className="p-3.5"><h3 className="truncate font-semibold">{hero.name}</h3><p className="mt-1 text-xs text-slate-500">{hero.role || "Hero"}</p></div></Link></article>)}</div>}
    </>}
  </section>;
}
