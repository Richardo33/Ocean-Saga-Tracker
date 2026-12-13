import type { HeroFaction, HeroRole } from "@/features/heroes/constants";
import type { ArtifactCatalogItem, EquipmentCatalogItem, EquipmentSlot } from "@/types/domain";

export type ArtifactEffectBreakdown = { unconditional: string[]; faction: string[]; role: string[]; factionActive: boolean; roleActive: boolean };

export function isEquipmentCompatible(item: EquipmentCatalogItem, slot: EquipmentSlot, heroRole: HeroRole | null): boolean {
  return item.slot === slot && (item.roleRestriction === null || (!!heroRole && item.roleRestriction.toLowerCase() === heroRole));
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
