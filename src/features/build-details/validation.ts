import { z } from "zod";

const nullableText = (max: number) => z.string().trim().max(max).nullable();
const nullableNumber = (max = 2_147_483_647) => z.number().int().min(0).max(max).nullable();
const nullableCatalogId = z.uuid().nullable();

export const buildDetailsSchema = z.object({
  accountHeroId: z.uuid(),
  haki: z.array(z.object({ stage: z.number().int().min(1).max(5), hakiType: z.enum(["observation", "armament", "overlord"]) })).max(5),
  loadout: z.object({
    headEquipmentId: nullableCatalogId,
    armorEquipmentId: nullableCatalogId,
    pantsEquipmentId: nullableCatalogId,
    shoesEquipmentId: nullableCatalogId,
    artifactId: nullableCatalogId,
    artifactStar: z.number().int().min(1).max(6).nullable(),
    stoneType: z.enum(["Blue", "Yellow", "Purple", "Green", "Red", "Orange", "Golden"]).nullable(),
    stoneStar: z.number().int().min(1).max(6).nullable(),
    stoneDescription: nullableText(2000),
    stoneCustomEffect: nullableText(2000),
  }).strict(),
  exclusiveEquipment: z.object({ roleLevel: nullableNumber(), rankGroupLevel: nullableNumber(), notes: nullableText(2000) }).nullable(),
}).strict().superRefine((value, context) => {
  if (new Set(value.haki.map((item) => item.stage)).size !== value.haki.length) context.addIssue({ code: "custom", path: ["haki"], message: "Setiap stage Haki hanya boleh dipilih satu kali." });
  if ((value.loadout.artifactId === null) !== (value.loadout.artifactStar === null)) context.addIssue({ code: "custom", path: ["loadout", "artifactStar"], message: "Pilih bintang artifact yang dipasang." });
  if (value.loadout.stoneType === null && (value.loadout.stoneStar !== null || value.loadout.stoneDescription !== null || value.loadout.stoneCustomEffect !== null)) context.addIssue({ code: "custom", path: ["loadout", "stoneType"], message: "Detail stone memerlukan stone type." });
});

export type BuildDetailsInput = z.infer<typeof buildDetailsSchema>;
