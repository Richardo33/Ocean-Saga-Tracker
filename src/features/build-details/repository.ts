import "server-only";

import { createPublicSupabaseClient } from "@/lib/supabase/clients";
import type { ArtifactCatalogItem, ArtifactStarEffect, EquipmentCatalogItem, EquipmentSlot, EquipmentStat, HakiType, HeroExclusiveEquipment, HeroLoadout, HeroClass, StoneType } from "@/types/domain";
import type { HeroFaction, HeroRank, HeroRole } from "@/features/heroes/constants";

export type PublicBuildDetails = {
  accountHeroId: string | null;
  owned: boolean;
  rank: HeroRank | null;
  level: number | null;
  power: number | null;
  dupeStock: number;
  priority: "core" | "high" | "medium" | "low" | null;
  heroFaction: HeroFaction | null;
  heroRole: HeroRole | null;
  haki: { id: string; accountHeroId: string; stage: 1 | 2 | 3 | 4 | 5; hakiType: HakiType }[];
  loadout: HeroLoadout;
  equipmentCatalog: EquipmentCatalogItem[];
  artifactCatalog: ArtifactCatalogItem[];
  legacyItemsArchived: boolean;
  exclusiveEquipment: HeroExclusiveEquipment | null;
};

const emptyLoadout = (): HeroLoadout => ({ headEquipmentId: null, armorEquipmentId: null, pantsEquipmentId: null, shoesEquipmentId: null, artifactId: null, artifactStar: null, stoneType: null, stoneStar: null, stoneDescription: null, stoneCustomEffect: null, stoneUpdatedAt: null });
const emptyDetails = (heroFaction: HeroFaction | null, heroRole: HeroRole | null): PublicBuildDetails => ({ accountHeroId: null, owned: false, rank: null, level: null, power: null, dupeStock: 0, priority: null, heroFaction, heroRole, haki: [], loadout: emptyLoadout(), equipmentCatalog: [], artifactCatalog: [], legacyItemsArchived: false, exclusiveEquipment: null });
const parseEffects = (value: unknown): ArtifactStarEffect[] => Array.isArray(value) ? value.flatMap((item) => {
  if (!item || typeof item !== "object") return [];
  const candidate = item as Record<string, unknown>;
  return typeof candidate.star === "number" && typeof candidate.text === "string" ? [{ star: candidate.star, text: candidate.text }] : [];
}) : [];
const equipmentStatKeys = ["ATK_FLAT", "HP_FLAT", "ATK_PERCENT", "HP_PERCENT", "SKILL_DAMAGE_PERCENT", "CRIT_PERCENT", "CRIT_DAMAGE_PERCENT", "BLOCK_PERCENT", "ARMOR_BREAK_PERCENT", "DAMAGE_REDUCTION_PERCENT", "ACCURACY_PERCENT", "IMMUNITY_PERCENT", "SPEED_FLAT"] as const;
const parseEquipmentStats = (value: unknown): EquipmentStat[] => Array.isArray(value) ? value.flatMap((entry) => {
  if (!entry || typeof entry !== "object") return [];
  const candidate = entry as Record<string, unknown>;
  return typeof candidate.stat === "string" && equipmentStatKeys.includes(candidate.stat as typeof equipmentStatKeys[number]) && typeof candidate.value === "number" ? [{ stat: candidate.stat as EquipmentStat["stat"], value: candidate.value }] : [];
}) : [];
const parseHeroClass = (value: string | null): HeroClass | null => value === "SLASHER" || value === "SHOOTER" || value === "FIGHTER" || value === "SUPPORT" || value === "CAPTAIN" ? value : null;

export async function getPublicBuildDetails(heroId: string, heroFaction: HeroFaction, heroRole: HeroRole | null): Promise<PublicBuildDetails> {
  const client = createPublicSupabaseClient();
  try {
    const { data: accountHero, error: accountError } = await client.from("account_heroes")
      .select("id,owned,rank,level,power,dupe_stock,priority").eq("hero_id", heroId).maybeSingle();
    if (accountError || !accountHero) return emptyDetails(heroFaction, heroRole);
    if (!accountHero.owned) return { ...emptyDetails(heroFaction, heroRole), accountHeroId: accountHero.id, owned: false, rank: accountHero.rank, level: accountHero.level, power: accountHero.power, dupeStock: accountHero.dupe_stock, priority: accountHero.priority };

    const [hakiResult, loadoutResult, equipmentResult, artifactResult, exclusiveResult, legacyResult] = await Promise.all([
      client.from("hero_haki_selections").select("id,account_hero_id,stage,haki_type").eq("account_hero_id", accountHero.id).order("stage"),
      client.from("hero_loadouts").select("head_equipment_id,armor_equipment_id,pants_equipment_id,shoes_equipment_id,artifact_id,artifact_star,stone_type,stone_star,stone_description,stone_custom_effect,stone_updated_at").eq("account_hero_id", accountHero.id).maybeSingle(),
      client.from("equipment_catalog").select("id,catalog_key,name,slot,set_name,class_bonus_for,rarity,star_level,base_stats,primary_bonuses,class_bonuses,set_bonuses,set_bonus_needs_confirmation,data_verified").eq("rarity", "RED").order("name"),
      client.from("artifact_catalog").select("id,source_id,name,quality,faction_bonus_condition,role_bonus_condition,effects_by_star,source_status,source_url").eq("quality", 6).eq("source_status", "Released in APK data").order("name"),
      client.from("hero_exclusive_equipment").select("id,account_hero_id,role_level,rank_group_level,notes").eq("account_hero_id", accountHero.id).maybeSingle(),
      client.from("hero_loadout_legacy_archive").select("has_legacy_items").eq("account_hero_id", accountHero.id).maybeSingle(),
    ]);
    const hasError = [hakiResult.error, loadoutResult.error, equipmentResult.error, artifactResult.error, exclusiveResult.error, legacyResult.error].some(Boolean);
    if (hasError) return { ...emptyDetails(heroFaction, heroRole), accountHeroId: accountHero.id, owned: accountHero.owned, rank: accountHero.rank };

    const row = loadoutResult.data;
    const loadout: HeroLoadout = row ? {
      headEquipmentId: row.head_equipment_id, armorEquipmentId: row.armor_equipment_id, pantsEquipmentId: row.pants_equipment_id, shoesEquipmentId: row.shoes_equipment_id,
      artifactId: row.artifact_id, artifactStar: row.artifact_star, stoneType: row.stone_type as StoneType | null, stoneStar: row.stone_star,
      stoneDescription: row.stone_description, stoneCustomEffect: row.stone_custom_effect, stoneUpdatedAt: row.stone_updated_at,
    } : emptyLoadout();
    const equipmentCatalog: EquipmentCatalogItem[] = (equipmentResult.data ?? []).map((item) => ({
      id: item.id, catalogKey: item.catalog_key, name: item.name, slot: item.slot as EquipmentSlot, setName: item.set_name, classBonusFor: parseHeroClass(item.class_bonus_for),
      rarity: "RED", starLevel: 6, baseStats: parseEquipmentStats(item.base_stats), primaryBonuses: parseEquipmentStats(item.primary_bonuses), classBonuses: parseEquipmentStats(item.class_bonuses), setBonuses: parseEquipmentStats(item.set_bonuses), setBonusNeedsConfirmation: item.set_bonus_needs_confirmation, dataVerified: item.data_verified,
    }));
    const artifactCatalog: ArtifactCatalogItem[] = (artifactResult.data ?? []).map((item) => ({
      id: item.id, sourceId: item.source_id, name: item.name, quality: item.quality, factionBonusCondition: item.faction_bonus_condition as HeroFaction | null,
      roleBonusCondition: parseHeroClass(item.role_bonus_condition), effectsByStar: parseEffects(item.effects_by_star), sourceStatus: item.source_status, sourceUrl: item.source_url,
    }));
    const legacy = legacyResult.data as { has_legacy_items: boolean } | null;
    return {
      accountHeroId: accountHero.id, owned: accountHero.owned, rank: accountHero.rank, level: accountHero.level, power: accountHero.power, dupeStock: accountHero.dupe_stock, priority: accountHero.priority,
      heroFaction, heroRole, loadout, equipmentCatalog, artifactCatalog,
      haki: (hakiResult.data ?? []).map((item) => ({ id: item.id, accountHeroId: item.account_hero_id, stage: item.stage as 1 | 2 | 3 | 4 | 5, hakiType: item.haki_type })),
      legacyItemsArchived: legacy?.has_legacy_items ?? false,
      exclusiveEquipment: exclusiveResult.data ? { id: exclusiveResult.data.id, accountHeroId: exclusiveResult.data.account_hero_id, roleLevel: exclusiveResult.data.role_level, rankGroupLevel: exclusiveResult.data.rank_group_level, notes: exclusiveResult.data.notes } : null,
    };
  } catch { return emptyDetails(heroFaction, heroRole); }
}
