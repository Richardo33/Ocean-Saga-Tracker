"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Settings2, X } from "lucide-react";
import { HERO_FACTIONS, HERO_RANKS, HERO_ROLE_LABELS, FACTION_LABELS } from "./constants";
import type { Hero } from "@/types/domain";
import type { PublicBuildDetails } from "@/features/build-details/repository";
import { deleteHeroAction, updateAccountHeroAction, updateHeroAction } from "./actions";
import { ImageUploadField } from "./image-upload-field";

export function HeroManagementDialog({ hero, account }: { hero: Hero; account: PublicBuildDetails }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [notice, setNotice] = useState("");
  const [busy, startTransition] = useTransition();
  const router = useRouter();

  function submitHero(form: HTMLFormElement) {
    setNotice("");
    startTransition(async () => {
      const result = await updateHeroAction(new FormData(form));
      setNotice("success" in result ? "Data hero dan gambar berhasil disimpan." : result.error);
      if ("success" in result) {
        const imageInput = form.querySelector<HTMLInputElement>('input[name="image"]');
        if (imageInput) imageInput.value = "";
        router.refresh();
      }
    });
  }

  function submitAccount(form: HTMLFormElement) {
    setNotice("");
    startTransition(async () => {
      const result = await updateAccountHeroAction(new FormData(form));
      setNotice("success" in result ? "Progres akun tersimpan." : result.error);
      if ("success" in result) router.refresh();
    });
  }

  function removeHero(form: HTMLFormElement) {
    if (!window.confirm(`Hapus ${hero.name} beserta data akun terkait?`)) return;
    startTransition(async () => {
      const result = await deleteHeroAction(new FormData(form));
      if ("success" in result) router.push("/collection#collection");
      else setNotice(result.error);
    });
  }

  return <>
    <button type="button" onClick={() => dialogRef.current?.showModal()} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-sky-950 px-4 text-sm font-semibold text-white hover:bg-sky-800"><Settings2 size={16}/>Kelola Hero & Akun</button>
    <dialog ref={dialogRef} aria-labelledby="hero-management-title" className="m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-950 shadow-2xl backdrop:bg-slate-950/50" onClose={() => router.refresh()}>
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b bg-white/95 p-5 backdrop-blur sm:p-6"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-800">Admin | Hero Management</p><h2 id="hero-management-title" className="mt-1 text-xl font-semibold">{hero.name}</h2></div><button type="button" onClick={() => dialogRef.current?.close()} aria-label="Tutup pengelolaan hero" className="grid size-10 shrink-0 place-items-center rounded-full border text-slate-500 hover:bg-slate-50"><X size={18}/></button></div>
      <div className="space-y-6 p-5 sm:p-6">
        {notice && <p role="status" className="rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-950">{notice}</p>}
        <form onSubmit={(event) => { event.preventDefault(); submitHero(event.currentTarget); }} className="space-y-4">
          <h3 className="font-semibold">Data hero</h3><input type="hidden" name="heroId" value={hero.id}/>
          <label className="block text-xs font-semibold text-slate-600">Nama hero<input name="name" defaultValue={hero.name} required maxLength={120} className="mt-1 h-11 w-full rounded-lg border px-3 text-sm"/></label>
          <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600">Faksi<select name="faction" defaultValue={hero.faction} className="mt-1 h-11 w-full rounded-lg border px-3 text-sm">{HERO_FACTIONS.map((item) => <option key={item} value={item}>{FACTION_LABELS[item]}</option>)}</select></label><div className="text-xs font-semibold text-slate-600"><span>Role tetap · Guragon</span><p className="mt-1 flex h-11 items-center rounded-lg border bg-slate-50 px-3 text-sm font-normal text-slate-800">{hero.role ? HERO_ROLE_LABELS[hero.role] : "Data role belum tersedia"}</p></div></div>
          <ImageUploadField key={`${hero.updatedAt}-${hero.imageUrl ?? "no-image"}`} existingImage={hero.imageUrl}/>
          <button disabled={busy} className="min-h-11 w-full rounded-lg bg-sky-900 px-4 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Menyimpan..." : "Simpan data hero"}</button>
        </form>

        <form onSubmit={(event) => { event.preventDefault(); submitAccount(event.currentTarget); }} className="space-y-4 border-t pt-5">
          <h3 className="font-semibold">Progres akun</h3><input type="hidden" name="heroId" value={hero.id}/>
          <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" name="owned" defaultChecked={account.owned} className="size-4 accent-sky-900"/>Hero dimiliki</label>
          <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600">Rank<select name="rank" defaultValue={account.rank ?? ""} className="mt-1 h-11 w-full rounded-lg border px-3 text-sm"><option value="">Pilih rank</option>{HERO_RANKS.map((rank) => <option key={rank} value={rank}>{rank}</option>)}</select></label><label className="text-xs font-semibold text-slate-600">Priority<select name="priority" defaultValue={account.priority ?? ""} className="mt-1 h-11 w-full rounded-lg border px-3 text-sm"><option value="">Pilih prioritas</option><option value="core">Core</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label><label className="text-xs font-semibold text-slate-600">Level<input type="number" min="0" name="level" defaultValue={account.level || ""} placeholder="0" className="mt-1 h-11 w-full rounded-lg border px-3 text-sm"/></label><label className="text-xs font-semibold text-slate-600">Power<input type="number" min="0" name="power" defaultValue={account.power || ""} placeholder="0" className="mt-1 h-11 w-full rounded-lg border px-3 text-sm"/></label><label className="text-xs font-semibold text-slate-600 sm:col-span-2">Dupe stock<input type="number" min="0" name="dupeStock" defaultValue={account.dupeStock || ""} placeholder="0" className="mt-1 h-11 w-full rounded-lg border px-3 text-sm"/></label></div>
          <button disabled={busy} className="min-h-11 w-full rounded-lg border border-sky-200 bg-sky-50 px-4 text-sm font-semibold text-sky-950 disabled:opacity-50">{busy ? "Menyimpan..." : "Simpan progres akun"}</button>
        </form>

        <form onSubmit={(event) => { event.preventDefault(); removeHero(event.currentTarget); }} className="border-t pt-4"><input type="hidden" name="heroId" value={hero.id}/><button disabled={busy} className="min-h-10 w-full rounded-lg border border-red-200 px-4 text-sm font-semibold text-red-700 disabled:opacity-50">Hapus hero</button></form>
      </div>
    </dialog>
  </>;
}
