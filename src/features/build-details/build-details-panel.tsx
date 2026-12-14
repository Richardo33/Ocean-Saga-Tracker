"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { saveBuildDetailsAction } from "./actions";
import type { PublicBuildDetails } from "./repository";
import type { EquipmentSlot, HeroLoadout } from "@/types/domain";
import { calculateEquipmentBonuses, getArtifactEffectBreakdown, isEquipmentCompatible } from "./loadout-invariants";

const slots: { key: "headEquipmentId" | "armorEquipmentId" | "pantsEquipmentId" | "shoesEquipmentId"; slot: EquipmentSlot; label: string }[] = [
  { key: "headEquipmentId", slot: "head", label: "Head - Topi" },
  { key: "armorEquipmentId", slot: "armor", label: "Armor - Baju" },
  { key: "pantsEquipmentId", slot: "pants", label: "Pants - Celana" },
  { key: "shoesEquipmentId", slot: "shoes", label: "Shoes - Sepatu" },
];
const hakiNames = { observation: "Observation", armament: "Armament", overlord: "Overlord" } as const;
const maxArtifactStar = (effects: { star: number }[]) => Math.max(0, ...effects.map((effect) => effect.star));
export function BuildDetailsPanel({ details, admin }: { details: PublicBuildDetails; admin: boolean }) {
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, startTransition] = useTransition();
  const router = useRouter();
  const maxStage = details.rank === "E5" ? 5 : details.rank?.startsWith("E") ? Number(details.rank.slice(1)) : 0;
  const [haki, setHaki] = useState<Record<number, string>>(() => Object.fromEntries(details.haki.map((item) => [item.stage, item.hakiType])));
  const [loadout, setLoadout] = useState<HeroLoadout>(details.loadout);
  const [artifactSearch, setArtifactSearch] = useState("");
  const [artifactPickerOpen, setArtifactPickerOpen] = useState(!details.loadout.artifactId);
  const [changingEquipment, setChangingEquipment] = useState<EquipmentSlot | null>(null);
  const [roleLevel, setRoleLevel] = useState(details.exclusiveEquipment?.roleLevel === null || details.exclusiveEquipment?.roleLevel === undefined ? "" : String(details.exclusiveEquipment.roleLevel));
  const [rankGroupLevel, setRankGroupLevel] = useState(details.exclusiveEquipment?.rankGroupLevel === null || details.exclusiveEquipment?.rankGroupLevel === undefined ? "" : String(details.exclusiveEquipment.rankGroupLevel));
  const [exclusiveNotes, setExclusiveNotes] = useState(details.exclusiveEquipment?.notes ?? "");
  const equipmentById = useMemo(() => new Map(details.equipmentCatalog.map((item) => [item.id, item])), [details.equipmentCatalog]);
  const artifactById = useMemo(() => new Map(details.artifactCatalog.map((item) => [item.id, item])), [details.artifactCatalog]);
  const artifactOptions = useMemo(() => details.artifactCatalog.filter((item) => `${item.name} ${item.quality} ${item.sourceId}`.toLowerCase().includes(artifactSearch.toLowerCase())), [details.artifactCatalog, artifactSearch]);
  const selectedArtifact = loadout.artifactId ? artifactById.get(loadout.artifactId) : undefined;
  const selectedEffectBreakdown = getArtifactEffectBreakdown(selectedArtifact ?? null, loadout.artifactStar, details.heroFaction, details.heroRole);
  const equipmentBonuses = calculateEquipmentBonuses({
    head: loadout.headEquipmentId ? equipmentById.get(loadout.headEquipmentId) ?? null : null,
    armor: loadout.armorEquipmentId ? equipmentById.get(loadout.armorEquipmentId) ?? null : null,
    pants: loadout.pantsEquipmentId ? equipmentById.get(loadout.pantsEquipmentId) ?? null : null,
    shoes: loadout.shoesEquipmentId ? equipmentById.get(loadout.shoesEquipmentId) ?? null : null,
  }, details.heroRole);

  function save() {
    if (!details.accountHeroId) return;
    setNotice("");
    startTransition(async () => {
      const result = await saveBuildDetailsAction({
        accountHeroId: details.accountHeroId,
        haki: Object.entries(haki).filter(([, type]) => type).map(([stage, hakiType]) => ({ stage: Number(stage), hakiType })),
        loadout,
        exclusiveEquipment: roleLevel.trim() || rankGroupLevel.trim() || exclusiveNotes.trim() ? { roleLevel: roleLevel.trim() ? Number(roleLevel) : null, rankGroupLevel: rankGroupLevel.trim() ? Number(rankGroupLevel) : null, notes: exclusiveNotes.trim() || null } : null,
      });
      setNotice(result.ok ? "Loadout dan build tersimpan." : result.message);
      if (result.ok) { setEditing(false); setChangingEquipment(null); router.refresh(); }
    });
  }

  function selectArtifact(id: string) {
    const item = artifactById.get(id);
    setLoadout((current) => ({ ...current, artifactId: id || null, artifactStar: item ? maxArtifactStar(item.effectsByStar) || null : null }));
  }

  function setEquipment(key: typeof slots[number]["key"], id: string) {
    setLoadout((current) => ({ ...current, [key]: id || null }));
  }

  function renderEquipmentSlot(key: typeof slots[number]["key"], slot: EquipmentSlot, label: string) {
    const itemId = loadout[key];
    const item = itemId ? equipmentById.get(itemId) : undefined;
    const compatible = details.equipmentCatalog.filter((candidate) => isEquipmentCompatible(candidate, slot, details.heroRole));
    const canChoose = !item || changingEquipment === slot;
    return <div key={slot} className="rounded-xl border bg-slate-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-semibold">{label}</h4>{item && editing && <div className="flex gap-2"><button type="button" onClick={() => setChangingEquipment(slot)} className="rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold text-sky-900">Ganti</button><button type="button" onClick={() => { setEquipment(key, ""); setChangingEquipment(null); }} className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700">Lepas</button></div>}</div>
      {canChoose && editing ? <select aria-label={`Pilih equipment ${label}`} value={itemId ?? ""} onChange={(event) => { setEquipment(key, event.target.value); setChangingEquipment(null); }} className="mt-3 h-11 w-full rounded-lg border bg-white px-3 text-sm"><option value="">Tidak memakai</option>{compatible.map((option) => <option key={option.id} value={option.id}>{option.name} · {option.rarity} ★{option.starLevel}</option>)}</select> : item ? <p className="mt-3 text-sm font-medium">{item.name} · {item.rarity} ★{item.starLevel}</p> : <p className="mt-3 text-sm text-slate-500">Tidak dipasang</p>}
      {item && <div className="mt-2 space-y-1 text-xs leading-5 text-slate-600">{item.baseStats.map(({ stat, value }, index) => <span key={`base-${stat}-${index}`} className="mr-2">{stat}: {value}</span>)}{item.primaryBonuses.map(({ stat, value }, index) => <span key={`primary-${stat}-${index}`} className="mr-2">{stat}: {value}</span>)}{item.classBonusFor && <p className={details.heroRole === item.classBonusFor.toLowerCase() ? "font-medium text-emerald-700" : "text-slate-400"}>Bonus {item.classBonusFor}: {item.classBonuses.map(({ stat, value }) => `${stat} ${value}`).join(", ")} · {details.heroRole === item.classBonusFor.toLowerCase() ? "aktif" : "nonaktif untuk class ini"}</p>}</div>}
    </div>;
  }

  return <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-800">Build Details</p><h2 className="mt-1 text-xl font-semibold">Hero loadout</h2></div>{admin && details.owned && details.accountHeroId && <button onClick={() => setEditing((value) => !value)} className="min-h-10 rounded-lg border border-sky-200 px-4 text-sm font-semibold text-sky-900">{editing ? "Tutup editor" : "Edit loadout"}</button>}</div>
    {!details.owned ? <p className="mt-4 text-sm text-slate-600">Loadout belum dicatat karena hero ini belum ditandai dimiliki.</p> : <>
      {notice && <p role="status" className="mt-3 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-950">{notice}</p>}
      {details.legacyItemsArchived && <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">Data equipment, artifact, dan stone lama tetap tersimpan sebagai arsip. Atur slot loadout baru untuk melanjutkan.</p>}
      {editing && admin ? <div className="mt-5 space-y-6">
        <section><h3 className="font-semibold">Haki <span className="text-xs font-normal text-slate-500"> -  tersedia sampai {maxStage ? `E${maxStage}` : "rank E1"}</span></h3>{maxStage === 0 ? <p className="mt-2 text-sm text-slate-500">Haki terbuka mulai rank E1.</p> : <div className="mt-3 grid gap-2 sm:grid-cols-2">{Array.from({ length: maxStage }, (_, index) => index + 1).map((stage) => <label key={stage} className="text-xs font-semibold text-slate-600">Stage {stage}<select value={haki[stage] ?? ""} onChange={(event) => setHaki((current) => ({ ...current, [stage]: event.target.value }))} className="mt-1 min-h-11 w-full rounded-lg border px-3 text-sm"><option value="">Belum dipilih</option>{Object.entries(hakiNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>)}</div>}</section>
        <section><h3 className="font-semibold">Equipment RED ★6</h3><p className="mt-1 text-xs text-slate-500">Satu item per slot. Bonus class aktif per item untuk class yang sesuai.</p><div className="mt-3 grid gap-3 sm:grid-cols-2">{slots.map(({ key, slot, label }) => renderEquipmentSlot(key, slot, label))}</div><BonusSummary title="Base stats equipment" stats={equipmentBonuses.baseStats}/><BonusSummary title="Total bonus per atribut (tanpa formula stat hero)" stats={equipmentBonuses.totalBonuses}/><BonusSummary title="Primary bonuses" stats={equipmentBonuses.primaryBonuses}/><BonusSummary title="Class bonuses aktif" stats={equipmentBonuses.classBonuses}/><BonusSummary title="Seagull full-set bonuses (data sumber)" stats={equipmentBonuses.setBonuses}/>{equipmentBonuses.setBonusNeedsConfirmation && <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">Bonus Seagull mencantumkan HP +16% dan HP +8% sebagai dua entri terpisah. Angka dipertahankan sesuai sumber dan ditandai untuk konfirmasi.</p>}</section>
        <section className="rounded-xl border p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">Artifact</h3><p className="mt-1 text-xs text-slate-500">Satu artifact aktif; bonus faksi dan role dihitung hanya bila cocok.</p></div>{loadout.artifactId && <div className="flex gap-2"><button type="button" onClick={() => setArtifactPickerOpen(true)} className="rounded-lg border px-3 py-1.5 text-xs font-semibold text-sky-900">Ganti</button><button type="button" onClick={() => { selectArtifact(""); setArtifactPickerOpen(true); }} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700">Lepas</button></div>}</div>
          {selectedArtifact && !artifactPickerOpen ? <div className="mt-3"><p className="text-sm font-semibold">{selectedArtifact.name} · RED</p><label className="mt-3 block text-xs font-semibold text-slate-600">Bintang artifact<select value={loadout.artifactStar ?? ""} onChange={(event) => setLoadout((current) => ({ ...current, artifactStar: event.target.value ? Number(event.target.value) : null }))} className="mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm">{selectedArtifact.effectsByStar.map(({ star }) => <option key={star} value={star}>{star} bintang</option>)}</select></label></div> : <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600">Cari artifact RED<input type="search" value={artifactSearch} onChange={(event) => setArtifactSearch(event.target.value)} placeholder="Cari nama atau faksi..." className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"/></label><label className="text-xs font-semibold text-slate-600">Pilih artifact RED<select value={loadout.artifactId ?? ""} onChange={(event) => selectArtifact(event.target.value)} className="mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm"><option value="">Tidak memakai</option>{artifactOptions.map((item) => <option key={item.id} value={item.id}>{item.name} · RED{item.factionBonusCondition ? ` · ${item.factionBonusCondition.toUpperCase()}` : ""}{item.roleBonusCondition ? ` · ${item.roleBonusCondition}` : ""}</option>)}</select></label></div>}
          {selectedArtifact && <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-700"><p className="font-semibold">Efek terverifikasi dari Guragon</p>{selectedArtifact.factionBonusCondition && <p className={!selectedEffectBreakdown.factionActive ? "text-slate-400" : ""}>Bonus faksi {selectedArtifact.factionBonusCondition.toUpperCase()}: {selectedEffectBreakdown.factionActive ? "aktif" : "tidak aktif untuk hero ini"}</p>}{selectedArtifact.roleBonusCondition && <p className={!selectedEffectBreakdown.roleActive ? "text-slate-400" : ""}>Bonus role {selectedArtifact.roleBonusCondition}: {selectedEffectBreakdown.roleActive ? "aktif" : "tidak aktif untuk hero ini"}</p>}{[...selectedEffectBreakdown.unconditional, ...selectedEffectBreakdown.faction, ...selectedEffectBreakdown.role].map((line, index) => <p key={`${line}-${index}`}>{line}</p>)}</div>}
        </section>
        <section className="rounded-xl border p-4"><h3 className="font-semibold">Stone</h3><p className="mt-1 text-xs text-slate-500">Satu stone aktif. Efek custom hanya dicatat sebagai teks dan tidak dikonversi ke angka.</p><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600">Tipe / rarity<select value={loadout.stoneType ?? ""} onChange={(event) => setLoadout((current) => ({ ...current, stoneType: (event.target.value || null) as HeroLoadout["stoneType"], stoneStar: event.target.value ? current.stoneStar : null, stoneDescription: event.target.value ? current.stoneDescription : null, stoneCustomEffect: event.target.value ? current.stoneCustomEffect : null }))} className="mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm"><option value="">Tidak memakai</option>{["Blue", "Yellow", "Purple", "Green", "Red", "Orange", "Golden"].map((type) => <option key={type} value={type}>{type} Stone</option>)}</select></label>{loadout.stoneType && <label className="text-xs font-semibold text-slate-600">Bintang (opsional)<select value={loadout.stoneStar ?? ""} onChange={(event) => setLoadout((current) => ({ ...current, stoneStar: event.target.value ? Number(event.target.value) : null }))} className="mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm"><option value="">Belum ditentukan</option>{[1, 2, 3, 4, 5, 6].map((star) => <option key={star} value={star}>{star} bintang</option>)}</select></label>}{loadout.stoneType && <><label className="text-xs font-semibold text-slate-600 sm:col-span-2">Deskripsi<textarea value={loadout.stoneDescription ?? ""} onChange={(event) => setLoadout((current) => ({ ...current, stoneDescription: event.target.value || null }))} rows={2} maxLength={2000} placeholder="Contoh: stone yang sedang dipakai" className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"/></label><label className="text-xs font-semibold text-slate-600 sm:col-span-2">Efek atau stat custom<textarea value={loadout.stoneCustomEffect ?? ""} onChange={(event) => setLoadout((current) => ({ ...current, stoneCustomEffect: event.target.value || null }))} rows={2} maxLength={2000} placeholder="Tulis efek aktual stone" className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"/></label></>}</div></section>
        <section><h3 className="font-semibold">Exclusive Equipment</h3><p className="mt-1 text-xs text-slate-500">Progress ini dicatat untuk hero ini saja.</p><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs">Role level<input type="number" min="0" value={roleLevel} onChange={(event) => setRoleLevel(event.target.value)} placeholder="0" className="mt-1 h-10 w-full rounded border px-3 text-sm"/></label><label className="text-xs">Rank group level<input type="number" min="0" value={rankGroupLevel} onChange={(event) => setRankGroupLevel(event.target.value)} placeholder="0" className="mt-1 h-10 w-full rounded border px-3 text-sm"/></label><label className="text-xs sm:col-span-2">Catatan<textarea value={exclusiveNotes} onChange={(event) => setExclusiveNotes(event.target.value)} maxLength={2000} rows={3} className="mt-1 w-full rounded border px-3 py-2 text-sm"/></label></div></section>
        <button type="button" onClick={save} disabled={busy} className="min-h-12 w-full rounded-xl bg-sky-950 px-4 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Menyimpan..." : "Simpan loadout"}</button>
      </div> : <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <ReadSection title="Haki">{details.haki.length ? details.haki.map((item) => <p key={item.id} className="text-sm">E{item.stage}: {hakiNames[item.hakiType]}</p>) : <p className="text-sm text-slate-500">Belum dicatat</p>}</ReadSection>
        <ReadSection title="Equipment">{slots.map(({ key, label }) => { const item = loadout[key] ? equipmentById.get(loadout[key] as string) : undefined; return <p key={key} className="text-sm"><span className="font-medium">{label}:</span> {item ? `${item.name} - ${item.rarity} star ${item.starLevel}` : <span className="text-slate-500">Tidak dipasang</span>}{item && !item.dataVerified && <span className="text-xs text-amber-700"> - Stat belum terverifikasi</span>}</p>; })}<BonusSummary title="Total base stats equipment" stats={equipmentBonuses.baseStats}/><BonusSummary title="Total bonus equipment" stats={equipmentBonuses.totalBonuses}/>{equipmentBonuses.setBonuses.length > 0 && <BonusSummary title="Seagull full-set (data sumber)" stats={equipmentBonuses.setBonuses}/>}</ReadSection>
        <ReadSection title="Artifact">{selectedArtifact ? <><p className="text-sm font-medium">{selectedArtifact.name} - Quality {selectedArtifact.quality} - {loadout.artifactStar} bintang</p>{[...selectedEffectBreakdown.unconditional, ...selectedEffectBreakdown.faction, ...selectedEffectBreakdown.role].map((line, index) => <p key={`${line}-${index}`} className="text-sm text-slate-600">{line}</p>)}{selectedArtifact.factionBonusCondition && <p className="text-xs text-slate-500">Bonus faksi {selectedArtifact.factionBonusCondition}: {selectedEffectBreakdown.factionActive ? "aktif" : "tidak aktif"}</p>}{selectedArtifact.roleBonusCondition && <p className="text-xs text-slate-500">Bonus role {selectedArtifact.roleBonusCondition}: {selectedEffectBreakdown.roleActive ? "aktif" : "tidak aktif"}</p>}</> : <p className="text-sm text-slate-500">Tidak dipasang</p>}</ReadSection>
        <ReadSection title="Stone">{loadout.stoneType ? <><p className="text-sm font-medium">{loadout.stoneType} Stone{loadout.stoneStar ? ` - ${loadout.stoneStar} bintang` : ""}</p>{loadout.stoneDescription && <p className="whitespace-pre-wrap text-sm text-slate-600">{loadout.stoneDescription}</p>}{loadout.stoneCustomEffect && <p className="whitespace-pre-wrap text-sm text-slate-600">Efek: {loadout.stoneCustomEffect}</p>}<p className="text-xs text-slate-500">Deskripsi dan efek stone disimpan sebagai catatan untuk analisis; tidak dikonversi menjadi angka.</p>{loadout.stoneUpdatedAt && <p className="text-xs text-slate-500">Terakhir diperbarui: {loadout.stoneUpdatedAt}</p>}</> : <p className="text-sm text-slate-500">Tidak dipasang</p>}</ReadSection>
        <ReadSection title="Exclusive Equipment">{details.exclusiveEquipment ? <><p className="text-sm">Role level: {details.exclusiveEquipment.roleLevel ?? "-"}</p><p className="text-sm">Rank group level: {details.exclusiveEquipment.rankGroupLevel ?? "-"}</p>{details.exclusiveEquipment.notes && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{details.exclusiveEquipment.notes}</p>}</> : <p className="text-sm text-slate-500">Belum dicatat</p>}</ReadSection>
      </div>}
    </>}
    {admin && !details.owned && <p className="mt-3 text-xs text-slate-500">Tandai hero sebagai dimiliki dan atur rank melalui pengelolaan hero sebelum mengisi build.</p>}
  </section>;
}

function ReadSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rounded-xl border bg-slate-50/70 p-4"><h3 className="mb-2 text-sm font-semibold">{title}</h3><div className="space-y-1.5">{children}</div></section>;
}

function BonusSummary({ title, stats }: { title: string; stats: { stat: string; value: number }[] }) {
  return <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-700"><p className="font-semibold">{title}</p>{stats.length ? stats.map((item, index) => <span key={`${item.stat}-${index}`} className="mr-3">{item.stat}: {item.value}{item.stat.endsWith("_FLAT") ? "" : "%"}</span>) : <span className="text-slate-400">Tidak ada</span>}</div>;
}
