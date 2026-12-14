import type { HeroFaction, HeroRole } from "@/features/heroes/constants";
import type { ArtifactCatalogItem, EquipmentCatalogItem, EquipmentSlot, EquipmentStat } from "@/types/domain";

export type ArtifactEffectBreakdown = { unconditional: string[]; faction: string[]; role: string[]; factionActive: boolean; roleActive: boolean };

export function isEquipmentCompatible(item: EquipmentCatalogItem, slot: EquipmentSlot, heroRole: HeroRole | null): boolean {
  void heroRole;
  return item.slot === slot;
}

export type EquipmentBonusBreakdown = { baseStats: EquipmentStat[]; primaryBonuses: EquipmentStat[]; classBonuses: EquipmentStat[]; setBonuses: EquipmentStat[]; setBonusNeedsConfirmation: boolean; totalBonuses: EquipmentStat[] };
const sumStats = (stats: EquipmentStat[]): EquipmentStat[] => {
  const sums = new Map<EquipmentStat["stat"], number>();
  for (const { stat, value } of stats) sums.set(stat, (sums.get(stat) ?? 0) + value);
  return [...sums].map(([stat, value]) => ({ stat, value }));
};

export function calculateEquipmentBonuses(items: Partial<Record<EquipmentSlot, EquipmentCatalogItem | null>>, heroRole: HeroRole | null): EquipmentBonusBreakdown {
  const selected = (["head", "armor", "pants", "shoes"] as const).flatMap((slot) => {
    const item = items[slot];
    return item && item.slot === slot ? [item] : [];
  });
  const baseStats = selected.flatMap((item) => item.baseStats);
  const primaryBonuses = selected.flatMap((item) => item.primaryBonuses);
  const classBonuses = selected.flatMap((item) => item.classBonusFor?.toLowerCase() === heroRole ? item.classBonuses : []);
  const setBonuses = selected.length === 4 && selected.every((item) => item.setName === "Seagull") ? selected[0].setBonuses : [];
  const summedPrimary = sumStats(primaryBonuses);
  const summedClass = sumStats(classBonuses);
  return { baseStats: sumStats(baseStats), primaryBonuses: summedPrimary, classBonuses: summedClass, setBonuses, setBonusNeedsConfirmation: setBonuses.length > 0 && selected[0].setBonusNeedsConfirmation, totalBonuses: sumStats([...summedPrimary, ...summedClass, ...setBonuses]) };
}

export function getArtifactEffectBreakdown(item: ArtifactCatalogItem | null, star: number | null, faction: HeroFaction | null, role: HeroRole | null): ArtifactEffectBreakdown {
  const result: ArtifactEffectBreakdown = { unconditional: [], faction: [], role: [], factionActive: true, roleActive: true };
  if (!item || star === null) return result;
  const selected = item.effectsByStar.find((effect) => effect.star === star);
  if (!selected) return result;
  result.factionActive = item.factionBonusCondition === null || item.factionBonusCondition === faction;
  result.roleActive = item.roleBonusCondition === null || (!!role && item.roleBonusCondition.toLowerCase() === role);
  let condition: "faction" | "role" | null = null;
  for (const rawLine of selected.text.split("\n")) {
    const line = rawLine.trim();
    if (!line || /^sell price:/i.test(line) || /^client source verified:/i.test(line)) continue;
    if (/^activate with heroes of faction:/i.test(line)) { condition = "faction"; continue; }
    if (/^activate with heroes of class:/i.test(line)) { condition = "role"; continue; }
    if (condition === null) result.unconditional.push(line);
    else if (condition === "faction" && result.factionActive) result.faction.push(line);
    else if (condition === "role" && result.roleActive) result.role.push(line);
  }
  return result;
}
