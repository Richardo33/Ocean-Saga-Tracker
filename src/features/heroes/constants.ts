export const HERO_FACTIONS = ["agility", "strength", "dexterity", "vitality", "intelligence", "psycho"] as const;
export type HeroFaction = (typeof HERO_FACTIONS)[number];

export const HERO_ROLES = ["fighter", "captain", "shooter", "support", "slasher"] as const;
export type HeroRole = (typeof HERO_ROLES)[number];
export const HERO_ROLE_LABELS: Record<HeroRole, string> = { fighter: "Fighter", captain: "Captain", shooter: "Shooter", support: "Support", slasher: "Slasher" };

export const FACTION_LABELS: Record<HeroFaction, string> = {
  agility: "AGI",
  strength: "STR",
  dexterity: "DEX",
  vitality: "VIT",
  intelligence: "INT",
  psycho: "PSY",
};

export const HERO_RANKS = ["B5", "B6", "B7", "B8", "B9", "B10", "E1", "E2", "E3", "E4", "E5"] as const;
export type HeroRank = (typeof HERO_RANKS)[number];

export const HERO_UPGRADE_RULES = {
  B5: { nextRank: "B6", dupeCost: 1 },
  B6: { nextRank: "B7", dupeCost: 0 },
  B7: { nextRank: "B8", dupeCost: 0 },
  B8: { nextRank: "B9", dupeCost: 1 },
  B9: { nextRank: "B10", dupeCost: 2 },
  B10: { nextRank: "E1", dupeCost: 2 },
  E1: { nextRank: "E2", dupeCost: 3 },
  E2: { nextRank: "E3", dupeCost: 3 },
  E3: { nextRank: "E4", dupeCost: 3 },
  E4: { nextRank: "E5", dupeCost: 5 },
} as const satisfies Record<Exclude<HeroRank, "E5">, { nextRank: HeroRank; dupeCost: number }>;
