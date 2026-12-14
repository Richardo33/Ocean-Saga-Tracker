import type { HeroFaction, HeroRank, HeroRole } from "@/features/heroes/constants";

export type Hero = {
  id: string;
  name: string;
  slug: string;
  faction: HeroFaction;
  rarity: "SS";
  role: HeroRole | null;
  imageUrl: string | null;
  releasedAt: string | null;
  releaseOrder: number | null;
  externalReferenceUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AccountHero = {
  id: string;
  heroId: string;
  owned: boolean;
  rank: HeroRank | null;
  level: number | null;
  power: number | null;
  dupeStock: number;
  priority: "core" | "high" | "medium" | "low" | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type HakiType = "observation" | "armament" | "overlord";
export type HeroHakiSelection = { id: string; accountHeroId: string; stage: 1 | 2 | 3 | 4 | 5; hakiType: HakiType };
export type HeroEquipment = { id: string; accountHeroId: string; slot: string; name: string | null; rarity: string | null; level: number | null; enhancement: number | null; imageUrl: string | null };
export type HeroArtifact = { id: string; accountHeroId: string; artifactName: string; level: number | null; rank: string | null; imageUrl: string | null };
export type HeroStone = { id: string; accountHeroId: string; slot: number; stoneName: string | null; type: string | null; level: number | null; rarity: string | null };
export type HeroExclusiveEquipment = { id: string; accountHeroId: string; roleLevel: number | null; rankGroupLevel: number | null; notes: string | null };
export type RollEvent = { id: string; name: string; rolledAt: string };
export type RollResult = { id: string; eventId: string; heroId: string; quantity: number };
export type HeroStockTransaction = { id: string; heroId: string; type: "ROLL" | "UPGRADE" | "MANUAL_ADJUSTMENT"; quantity: number; fromRank: HeroRank | null; toRank: HeroRank | null; rollEventId: string | null; createdAt: string };
export type DevilFruit = { id: string; name: string; rarity: string; level: number | null; star: number | null; imageUrl: string | null };
export type Pet = { id: string; name: string; rarity: string | null; level: number | null; rank: string | null; imageUrl: string | null };
export type Ship = { id: string; name: string; level: number | null; rank: string | null; imageUrl: string | null };
export type Team = { id: string; name: string; mode: "main" | "corrida"; shipId: string | null };
export type TeamMember = { id: string; teamId: string; accountHeroId: string; position: "front" | "back"; slot: number };

export type EquipmentSlot = "head" | "armor" | "pants" | "shoes";
export type HeroClass = "SLASHER" | "SHOOTER" | "FIGHTER" | "SUPPORT" | "CAPTAIN";
export type StoneType = "Blue" | "Yellow" | "Purple" | "Green" | "Red" | "Orange" | "Golden";
export type EquipmentStatKey = "ATK_FLAT" | "HP_FLAT" | "ATK_PERCENT" | "HP_PERCENT" | "SKILL_DAMAGE_PERCENT" | "CRIT_PERCENT" | "CRIT_DAMAGE_PERCENT" | "BLOCK_PERCENT" | "ARMOR_BREAK_PERCENT" | "DAMAGE_REDUCTION_PERCENT" | "ACCURACY_PERCENT" | "IMMUNITY_PERCENT" | "SPEED_FLAT";
export type EquipmentStat = { stat: EquipmentStatKey; value: number };
export type EquipmentCatalogItem = {
  id: string; catalogKey: string; name: string; slot: EquipmentSlot; setName: string; classBonusFor: HeroClass | null; rarity: "RED"; starLevel: 6;
  baseStats: EquipmentStat[]; primaryBonuses: EquipmentStat[]; classBonuses: EquipmentStat[]; setBonuses: EquipmentStat[]; setBonusNeedsConfirmation: boolean; dataVerified: boolean;
};
export type ArtifactStarEffect = { star: number; text: string };
export type ArtifactCatalogItem = { id: string; sourceId: number; name: string; quality: number; factionBonusCondition: HeroFaction | null; roleBonusCondition: HeroClass | null; effectsByStar: ArtifactStarEffect[]; sourceStatus: "Released in APK data" | "Unreleased in APK data"; sourceUrl: string };
export type HeroLoadout = { headEquipmentId: string | null; armorEquipmentId: string | null; pantsEquipmentId: string | null; shoesEquipmentId: string | null; artifactId: string | null; artifactStar: number | null; stoneType: StoneType | null; stoneStar: number | null; stoneDescription: string | null; stoneCustomEffect: string | null; stoneUpdatedAt: string | null };
