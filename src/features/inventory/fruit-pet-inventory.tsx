"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Waves } from "lucide-react";
import type { DevilFruit, Pet, Ship } from "@/types/domain";
import { ImageUploadField } from "@/features/heroes/image-upload-field";
import { deleteDevilFruitAction, deletePetAction, deleteShipAction, saveDevilFruitAction, savePetAction, saveShipAction } from "./actions";

type Props = { configured: boolean; unavailable?: boolean; devilFruits: DevilFruit[]; pets: Pet[]; ships: Ship[]; admin: boolean };
type Kind = "fruit" | "pet" | "ship";
type InventoryItem = DevilFruit | Pet | Ship;

export function FruitPetInventory({ configured, unavailable, devilFruits, pets, ships, admin }: Props) {
  const [adding, setAdding] = useState<Kind | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, startTransition] = useTransition();
  const router = useRouter();

  async function save(form: HTMLFormElement, kind: Kind) {
    const data = new FormData(form);
    const result = kind === "fruit" ? await saveDevilFruitAction(data) : kind === "pet" ? await savePetAction(data) : await saveShipAction(data);
    setNotice(result.message);
    if (result.ok) { form.reset(); setAdding(null); router.refresh(); }
  }

  async function remove(id: string, kind: Kind) {
    const label = kind === "fruit" ? "Devil Fruit" : kind === "pet" ? "Pet" : "Ship";
    if (!window.confirm(`Hapus ${label} ini dari inventaris?`)) return;
    const form = new FormData(); form.set("id", id);
    const result = kind === "fruit" ? await deleteDevilFruitAction(form) : kind === "pet" ? await deletePetAction(form) : await deleteShipAction(form);
    setNotice(result.message);
    if (result.ok) router.refresh();
  }

  function itemForm(kind: Kind, item?: InventoryItem) {
    const fruit = kind === "fruit";
    const ship = kind === "ship";
    const rarity = item && "rarity" in item ? item.rarity ?? "" : "";
    const rank = item && "rank" in item ? item.rank ?? "" : "";
    const star = item && "star" in item ? item.star ?? "" : "";
    const label = fruit ? "Devil Fruit" : kind === "pet" ? "Pet" : "Ship";
    return <form key={`${kind}-${item?.id ?? "new"}`} onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; startTransition(() => void save(form, kind)); }} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-3">
      {item && <input type="hidden" name="id" value={item.id}/>}
      <label className="text-xs font-semibold text-slate-600">Nama<input name="name" required maxLength={120} defaultValue={item?.name ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"/></label>
      {!ship && <label className="text-xs font-semibold text-slate-600">Rarity<input name="rarity" required={fruit} maxLength={80} defaultValue={rarity} placeholder={fruit ? "Contoh: S" : "Opsional"} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"/></label>}
      <label className="text-xs font-semibold text-slate-600">Level<input name="level" type="number" min="0" placeholder="-" defaultValue={item?.level ?? ""} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"/></label>
      {fruit ? <label className="text-xs font-semibold text-slate-600">Bintang<input name="star" type="number" min="0" placeholder="-" defaultValue={star} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"/></label> : <label className="text-xs font-semibold text-slate-600">Rank<input name="rank" maxLength={32} placeholder="Opsional" defaultValue={rank} className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"/></label>}
      <div className="sm:col-span-2 lg:col-span-3"><ImageUploadField entityLabel={label} existingImage={item?.imageUrl}/></div>
      <button disabled={busy} className="min-h-10 rounded-lg bg-sky-950 px-4 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-2 lg:col-span-3">{busy ? "Menyimpan..." : item ? "Simpan perubahan" : `Tambah ${label}`}</button>
    </form>;
  }

  function itemCard(item: InventoryItem, kind: Kind) {
    const label = kind === "fruit" ? "Devil Fruit" : kind === "pet" ? "Pet" : "Ship";
    const rarity = "rarity" in item ? item.rarity : null;
    const rank = "rank" in item ? item.rank : null;
    const star = "star" in item ? item.star : null;
    return <article key={item.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-sky-50">{item.imageUrl ? <Image src={item.imageUrl} alt={item.name} fill sizes="64px" className="object-cover"/> : <Waves className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-sky-700/40"/>}</div>
      <div className="min-w-0 flex-1"><h4 className="truncate text-sm font-semibold">{item.name}</h4><p className="mt-1 text-xs text-slate-500">{rarity || label}{item.level !== null ? ` · Lv. ${item.level}` : ""}{star !== null ? ` · ${star} bintang` : ""}{rank ? ` · Rank ${rank}` : ""}</p></div>
      {admin && <div className="flex shrink-0 gap-1"><details className="relative"><summary className="cursor-pointer list-none rounded-lg border px-3 py-2 text-xs font-semibold text-sky-900">Edit</summary><div className="absolute right-0 z-20 mt-2 w-[min(88vw,700px)] rounded-2xl border bg-white p-3 shadow-xl">{itemForm(kind, item)}</div></details><button type="button" disabled={busy} onClick={() => void remove(item.id, kind)} aria-label={`Hapus ${item.name}`} className="grid size-9 place-items-center rounded-lg border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-50"><Trash2 size={15}/></button></div>}
    </article>;
  }

  function addButton(kind: Kind, label: string, primary = false) {
    return <button type="button" onClick={() => setAdding(adding === kind ? null : kind)} className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold ${primary ? "bg-sky-950 text-white" : "border border-sky-200 bg-white text-sky-900"}`}><Plus size={16}/>{label}</button>;
  }

  function section<T extends InventoryItem>(title: string, kind: Kind, items: T[], empty: string) {
    return <section><div className="mb-3 flex items-center justify-between"><h3 className="text-lg font-semibold">{title}</h3><span className="text-xs text-slate-500">{items.length} item</span></div>{items.length ? <div className="space-y-2">{items.map((item) => itemCard(item, kind))}</div> : <p className="rounded-xl border border-dashed bg-white p-5 text-sm text-slate-500">{empty}</p>}</section>;
  }

  return <section id="inventory" className="relative z-10 mx-auto w-full max-w-6xl px-5 py-10 sm:px-10">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-5"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-800">Account inventory</p><h2 className="mt-2 text-3xl font-semibold tracking-tight">Devil Fruit, Pet & Ship</h2><p className="mt-2 text-sm text-slate-600">Catat progres item akun dan gambar koleksinya.</p></div>{admin && <div className="flex flex-wrap gap-2">{addButton("fruit", "Devil Fruit", true)}{addButton("pet", "Pet")}{addButton("ship", "Ship")}</div>}</div>
    {notice && <p role="status" className="mb-4 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-950">{notice}</p>}
    {!configured || unavailable ? <div className="rounded-2xl border border-dashed bg-white p-8 text-center text-sm text-slate-600">{configured ? "Inventaris belum dapat dimuat. Pastikan migrasi database sudah dijalankan." : "Hubungkan Supabase untuk memuat inventaris."}</div> : <>
      {adding && admin && <div className="mb-6">{itemForm(adding)}</div>}
      <div className="grid gap-8 lg:grid-cols-3">
        {section("Devil Fruit", "fruit", devilFruits, "Belum ada Devil Fruit.")}
        {section("Pet", "pet", pets, "Belum ada Pet. Tambahkan setelah data Pet akun tersedia.")}
        {section("Ship", "ship", ships, "Belum ada Ship. Tambahkan kapal untuk dipasangkan ke tim.")}
      </div>
    </>}
  </section>;
}
