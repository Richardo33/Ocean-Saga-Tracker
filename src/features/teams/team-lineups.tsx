"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Shield, Waves } from "lucide-react";
import { FACTION_LABELS } from "@/features/heroes/constants";
import { saveTeamLineupAction } from "./actions";
import type { TeamLineupData, TeamWithMembers } from "./repository";

type Props = TeamLineupData & { admin: boolean };
type TeamSlots = Record<number, string>;
const slots = [1, 2, 3, 4, 5, 6] as const;

export function TeamLineups({ configured, unavailable, teams, ownedHeroes, ships, admin }: Props) {
  const [editingId, setEditingId] = useState("");
  const [selections, setSelections] = useState<Record<string, TeamSlots>>({});
  const [shipSelections, setShipSelections] = useState<Record<string, string>>({});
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

  function save(team: TeamWithMembers) {
    const values = selections[team.id] ?? {};
    const members = slots.flatMap((slot) => values[slot] ? [{ accountHeroId: values[slot], slot, position: slot <= 3 ? "front" as const : "back" as const }] : []);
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
          <div className="grid grid-cols-3 gap-2">
            {slots.filter((slot) => (slot <= 3 ? "front" : "back") === position).map((slot) => {
              const selectedId = isEditing ? selection[slot] ?? "" : memberBySlot.get(slot)?.accountHeroId ?? "";
              const selectedHero = ownedHeroes.find((hero) => hero.accountHeroId === selectedId);
              return <div key={slot} className="min-w-0">
                {isEditing ? <label className="sr-only" htmlFor={`${team.id}-slot-${slot}`}>{position === "front" ? "Depan" : "Belakang"}, slot {slot <= 3 ? slot : slot - 3}</label> : null}
                {isEditing ? <select id={`${team.id}-slot-${slot}`} value={selectedId} onChange={(event) => setSelections((current) => ({ ...current, [team.id]: { ...(current[team.id] ?? {}), [slot]: event.target.value } }))} className="h-11 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100 sm:px-3 sm:text-sm">
                  <option value="">Slot {slot <= 3 ? slot : slot - 3} · kosong</option>
                  {ownedHeroes.map((hero) => <option key={hero.accountHeroId} value={hero.accountHeroId} disabled={Object.entries(selection).some(([otherSlot, id]) => Number(otherSlot) !== slot && id === hero.accountHeroId)}>{hero.name} · {FACTION_LABELS[hero.faction]}</option>)}
                </select> : selectedHero ? <Link href={`/heroes/${selectedHero.slug}`} className="group flex min-h-16 items-center gap-2 rounded-xl border border-sky-100 bg-sky-50/70 p-2 hover:border-sky-300 sm:gap-3 sm:p-3"><span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-white sm:size-12">{selectedHero.imageUrl ? <Image src={selectedHero.imageUrl} alt="" fill sizes="48px" className="object-cover"/> : <Waves size={18} className="text-sky-700/50"/>}</span><span className="min-w-0"><span className="block truncate text-xs font-semibold text-slate-900 sm:text-sm">{selectedHero.name}</span><span className="text-[10px] text-slate-500 sm:text-xs">{FACTION_LABELS[selectedHero.faction]}</span></span></Link> : <div className="grid min-h-16 place-items-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">Slot {slot <= 3 ? slot : slot - 3}</div>}
              </div>;
            })}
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
      {admin && ownedHeroes.length === 0 && <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">Tandai hero sebagai dimiliki terlebih dahulu agar bisa dimasukkan ke lineup. <Link href="/#collection" className="font-semibold underline">Buka koleksi hero</Link></p>}
    </>}
  </section>;
}
