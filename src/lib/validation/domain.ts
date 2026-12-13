import { z } from "zod";
import { HERO_FACTIONS, HERO_ROLES } from "@/features/heroes/constants";

export const adminPasswordSchema = z.string().min(1).max(256);

export const heroInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  faction: z.enum(HERO_FACTIONS),
  role: z.enum(HERO_ROLES).nullable().optional(),
  releasedAt: z.iso.date().nullable().optional(),
  releaseOrder: z.number().int().nonnegative().nullable().optional(),
  externalReferenceUrl: z.url().refine((value) => value.startsWith("https://") || value.startsWith("http://")).nullable().optional(),
});

export const accountHeroInputSchema = z.object({
  owned: z.boolean(),
  rank: z.enum(["B5", "B6", "B7", "B8", "B9", "B10", "E1", "E2", "E3", "E4", "E5"]).nullable(),
  level: z.number().int().nonnegative().nullable(),
  power: z.number().int().nonnegative().nullable(),
  dupeStock: z.number().int().nonnegative(),
  priority: z.enum(["core", "high", "medium", "low"]).nullable(),
  notes: z.string().max(5000).nullable(),
}).refine((value) => value.owned ? value.rank !== null : value.rank === null && value.dupeStock === 0, {
  message: "Hero yang belum dimiliki harus tanpa rank dan dupe.",
});

export const saveRollInputSchema = z.object({
  name: z.string().trim().min(1).max(160),
  requestKey: z.uuid(),
  results: z.array(z.object({ heroId: z.uuid(), quantity: z.number().int().min(1).max(99999) })).min(1).max(500),
}).refine((value) => new Set(value.results.map((item) => item.heroId)).size === value.results.length, {
  message: "Hero hanya boleh muncul satu kali dalam hasil roll.",
});
