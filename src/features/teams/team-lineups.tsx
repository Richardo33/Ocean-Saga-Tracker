"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Shield, Waves, X } from "lucide-react";
import { FACTION_LABELS, HERO_FACTIONS, type HeroFaction } from "@/features/heroes/constants";
import { saveTeamLineupAction } from "./actions";
import type { TeamLineupData, TeamWithMembers } from "./repository";

type Props = TeamLineupData & { admin: boolean };
type TeamSlots = Record<number, string>;
const slots = [1, 2, 3, 4, 5, 6] as const;

export function TeamLineups({ configured, unavailable, teams, ownedHeroes, ships, admin }: Props) {
  const [editingId, setEditingId] = useState("");
  const [selections, setSelections] = useState<Record<string, TeamSlots>>({});
  const [shipSelections, setShipSelections] = useState<Record<string, string>>({});
  const [picker, setPicker] = useState<{ teamId: string; slot: number } | null>(null);
  const [pickerFaction, setPickerFaction] = useState<HeroFaction | "all">("all");
  const [notice, setNotice] = useState("");
  const [busy, startTransition] = useTransition();
  const router = useRouter();
  const mainTeams = useMemo(() => teams.filter((team) => team.mode === "main"), [teams]);
  const corridaTeams = useMemo(() => teams.filter((team) => team.mode === "corrida"), [teams]);

  function beginEdit(team: TeamWithMembers) {
    const initial: TeamSlots = {};
    for (const member of team.members) initial[member.slot] = member.accountHeroId;
    setSelections((current) => ({ ...current, [team.id]: initial }));
    setShipSelections((current) => ({ ...current, [team.id]: team.shipId ?? "" }));
    setNotice("");
    setEditingId(team.id);
  }

  function openSlotPicker(team: TeamWithMembers, slot: number) {
    if (!admin || busy) return;
    if (editingId !== team.id) beginEdit(team);
    setPickerFaction("all");
    setPicker({ teamId: team.id, slot });
  }

  function chooseHero(accountHeroId: string) {
    if (!picker) return;
    setSelections((current) => ({ ...current, [picker.teamId]: { ...(current[picker.teamId] ?? {}), [picker.slot]: accountHeroId } }));
    setPicker(null);
  }

  function save(team: TeamWithMembers) {
    const values = selections[team.id] ?? {};
    const members = slots.flatMap((slot) => values[slot] ? [{ accountHeroId: values[slot], slot, position: slot <= 2 ? "front" as const : "back" as const }] : []);
    setNotice("");
    startTransition(async () => {
      const result = await saveTeamLineupAction({ teamId: team.id, shipId: shipSelections[team.id] || null, members });
      setNotice(result.ok ? `${team.name} berhasil disimpan.` : result.message);
      if (result.ok) {
        setEditingId("");
        router.refresh();
      }
    });
  }

  function renderTeam(team: TeamWithMembers) {
    const isEditing = editingId === team.id;
    const selection = selections[team.id] ?? {};
    const memberBySlot = new Map(team.members.map((member) => [member.slot, member]));
    function renderSlot(slot: number, position: "front" | "back") {
      const selectedId = isEditing ? selection[slot] ?? "" : memberBySlot.get(slot)?.accountHeroId ?? "";
      const selectedHero = ownedHeroes.find((hero) => hero.accountHeroId === selectedId);
      const content = <>
        <span className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-gradient-to-br from-sky-100 to-slate-100">{selectedHero?.imageUrl ? <Image src={selectedHero.imageUrl} alt="" fill sizes="(max-width: 640px) 50vw, 20vw" className="object-cover"/> : <Waves size={25} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-sky-800/40"/>}<span className="absolute left-2 top-2 rounded-full bg-slate-950/75 px-2 py-1 text-[10px] font-bold text-white">{position === "front" ? "FRONT" : "BACK"} · {position === "front" ? slot : slot - 2}</span></span>
        <span className="block min-w-0 p-3 text-left"><span className="block truncate text-sm font-semibold text-slate-950">{selectedHero?.name ?? "Pilih hero"}</span><span className="mt-1 block text-xs text-slate-500">{selectedHero ? FACTION_LABELS[selectedHero.faction] : "Slot kosong"}</span></span>
      </>;
      const cardClass = `w-full overflow-hidden rounded-2xl border bg-white text-left shadow-sm transition ${admin ? "cursor-pointer hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md" : ""} ${selectedHero ? "border-slate-200" : "border-dashed border-slate-300"}`;
      return admin ? <button key={slot} type="button" onClick={() => openSlotPicker(team, slot)} disabled={busy} aria-label={`${selectedHero ? `Ganti ${selectedHero.name}` : "Pilih hero"} untuk ${position === "front" ? "baris depan" : "baris belakang"}, slot ${position === "front" ? slot : slot - 2}`} className={cardClass}>{content}</button> : <div key={slot} className={cardClass}>{content}</div>;
    }
    return <article key={team.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-800">{team.mode === "main" ? "Main team" : "Corrida"}</p><h3 className="mt-1 text-lg font-semibold">{team.name}</h3></div>
        {admin && !isEditing && <button type="button" onClick={() => beginEdit(team)} className="min-h-10 rounded-lg border border-sky-200 bg-sky-50 px-4 text-sm font-semibold text-sky-950 hover:bg-sky-100">Atur lineup</button>}
      </div>
      <div className="grid gap-4 p-5">
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-sky-100 bg-sky-50/60 p-3">
          {isEditing ? <label className="min-w-52 flex-1 text-xs font-semibold text-slate-600">Ship tim<select value={shipSelections[team.id] ?? ""} onChange={(event) => setShipSelections((current) => ({ ...current, [team.id]: event.target.value }))} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="">Tanpa ship</option>{ships.map((ship) => <option key={ship.id} value={ship.id}>{ship.name}{ship.rank ? ` - ${ship.rank}` : ""}</option>)}</select></label> : team.ship ? <><span className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-white">{team.ship.imageUrl ? <Image src={team.ship.imageUrl} alt="" fill sizes="48px" className="object-cover"/> : <Waves size={18} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-sky-700/50"/>}</span><span><span className="block text-[10px] font-bold uppercase tracking-wider text-sky-800">Ship</span><span className="text-sm font-semibold">{team.ship.name}{team.ship.rank ? ` - ${team.ship.rank}` : ""}{team.ship.level !== null ? ` · Lv. ${team.ship.level}` : ""}</span></span></> : <p className="text-sm text-slate-500">Ship belum dipilih.</p>}
          {isEditing && ships.length === 0 && <p className="text-xs text-amber-800">Tambahkan Ship ke inventaris terlebih dahulu.</p>}
        </div>
        {(["front", "back"] as const).map((position) => <div key={position}>
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{position === "front" ? "Baris depan" : "Baris belakang"}</p>
          <div className={`grid gap-3 ${position === "front" ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4"}`}>
            {slots.filter((slot) => (slot <= 2 ? "front" : "back") === position).map((slot) => renderSlot(slot, position))}
          </div>
        </div>)}
        {isEditing && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" disabled={busy} onClick={() => setEditingId("")} className="min-h-10 rounded-lg border px-4 text-sm font-semibold text-slate-600 disabled:opacity-50">Batal</button><button type="button" disabled={busy} onClick={() => save(team)} className="min-h-10 rounded-lg bg-sky-950 px-4 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Menyimpan..." : "Simpan lineup"}</button></div>}
      </div>
    </article>;
  }

  return <section id="teams" className="relative z-10 mx-auto w-full max-w-6xl px-5 py-10 sm:px-10">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-5"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-sky-800">Account strategy</p><h2 className="mt-2 text-3xl font-semibold tracking-tight">Team lineup</h2><p className="mt-2 text-sm text-slate-600">Susun hero yang dimiliki ke baris depan dan belakang.</p></div>{admin && <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1.5 text-xs font-semibold text-sky-950"><Shield size={13}/> Admin</span>}</div>
    {!configured || unavailable ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-8 text-center text-sm text-slate-600">{configured ? "Data lineup belum dapat dimuat. Pastikan tabel tim sudah tersedia." : "Hubungkan Supabase untuk menampilkan lineup."}</div> : teams.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">Belum ada tim. Jalankan seed data tim terlebih dahulu.</div> : <>
      {notice && <p role="status" className="mb-4 rounded-xl border border-sky-200 bg-white p-3 text-sm text-sky-950">{notice}</p>}
      <section className="mb-8"><h3 className="mb-3 text-lg font-semibold">Main team</h3><div className="grid gap-4">{mainTeams.map(renderTeam)}</div></section>
      {corridaTeams.length > 0 && <section><h3 className="mb-3 text-lg font-semibold">Corrida teams</h3><div className="grid gap-4 lg:grid-cols-2">{corridaTeams.map(renderTeam)}</div></section>}
      {admin && ownedHeroes.length === 0 && <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">Tandai hero sebagai dimiliki terlebih dahulu agar bisa dimasukkan ke lineup. <Link href="/collection#collection" className="font-semibold underline">Buka koleksi hero</Link></p>}
    </>}
    {picker && (() => {
      const team = teams.find((candidate) => candidate.id === picker.teamId);
      const selectedId = selections[picker.teamId]?.[picker.slot] ?? "";
      const availableHeroes = ownedHeroes.filter((hero) => (pickerFaction === "all" || hero.faction === pickerFaction) && !Object.entries(selections[picker.teamId] ?? {}).some(([otherSlot, id]) => Number(otherSlot) !== picker.slot && id === hero.accountHeroId));
      return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) setPicker(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="lineup-picker-title" className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
          <header className="flex items-start justify-between border-b border-slate-200 p-5 sm:p-6"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-800">Pilih hero · {team?.name}</p><h2 id="lineup-picker-title" className="mt-1 text-xl font-semibold">{selectedId ? "Ganti hero" : "Pilih hero untuk lineup"}</h2></div><button type="button" onClick={() => setPicker(null)} aria-label="Tutup pemilih hero" className="grid size-10 shrink-0 place-items-center rounded-full border text-slate-500 hover:bg-slate-50"><X size={18}/></button></header>
          <div className="overflow-y-auto p-5 sm:p-6">
            <div className="mb-5 flex gap-2 overflow-x-auto pb-1"><button type="button" onClick={() => setPickerFaction("all")} aria-pressed={pickerFaction === "all"} className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold ${pickerFaction === "all" ? "bg-sky-950 text-white" : "bg-slate-100 text-slate-600"}`}>ALL</button>{HERO_FACTIONS.map((faction) => <button key={faction} type="button" onClick={() => setPickerFaction(faction)} aria-pressed={pickerFaction === faction} className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold ${pickerFaction === faction ? "bg-sky-950 text-white" : "bg-slate-100 text-slate-600"}`}>{FACTION_LABELS[faction]}</button>)}</div>
            {selectedId && <button type="button" onClick={() => chooseHero("")} className="mb-4 rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">Kosongkan slot</button>}
            {availableHeroes.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{availableHeroes.map((hero) => <button key={hero.accountHeroId} type="button" onClick={() => chooseHero(hero.accountHeroId)} className={`overflow-hidden rounded-2xl border bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md ${selectedId === hero.accountHeroId ? "border-sky-700 ring-2 ring-sky-200" : "border-slate-200"}`}><span className="relative block aspect-[4/4.6] bg-gradient-to-br from-sky-100 to-slate-100">{hero.imageUrl ? <Image src={hero.imageUrl} alt={hero.name} fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover"/> : <Waves className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-sky-800/40"/>}<span className="absolute left-2 top-2 rounded-full bg-slate-950/75 px-2 py-1 text-[10px] font-bold tracking-wider text-white">{FACTION_LABELS[hero.faction]}</span></span><span className="block truncate p-3 text-sm font-semibold text-slate-950">{hero.name}</span></button>)}</div> : <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Tidak ada hero dimiliki pada faksi ini, atau semua heronya sudah dipakai di lineup ini.</p>}
          </div>
        </section>
      </div>;
    })()}
  </section>;
}
