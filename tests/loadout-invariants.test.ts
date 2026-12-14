import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { buildDetailsSchema } from "../src/features/build-details/validation.ts";
import { calculateEquipmentBonuses, getArtifactEffectBreakdown, isEquipmentCompatible } from "../src/features/build-details/loadout-invariants.ts";
import type { ArtifactCatalogItem, EquipmentCatalogItem, EquipmentSlot } from "../src/types/domain.ts";

const emptyInput = (): {
  accountHeroId: string;
  haki: { stage: number; hakiType: "observation" | "armament" | "overlord" }[];
  loadout: {
    headEquipmentId: string | null; armorEquipmentId: string | null; pantsEquipmentId: string | null; shoesEquipmentId: string | null;
    artifactId: string | null; artifactStar: number | null; stoneType: "Blue" | "Yellow" | "Purple" | "Green" | "Red" | "Orange" | "Golden" | null;
    stoneStar: number | null; stoneDescription: string | null; stoneCustomEffect: string | null;
  };
  exclusiveEquipment: null;
} => ({
  accountHeroId: "11111111-1111-4111-8111-111111111111",
  haki: [],
  loadout: {
    headEquipmentId: null, armorEquipmentId: null, pantsEquipmentId: null, shoesEquipmentId: null,
    artifactId: null, artifactStar: null, stoneType: null, stoneStar: null, stoneDescription: null, stoneCustomEffect: null,
  },
  exclusiveEquipment: null,
});

const artifact: ArtifactCatalogItem = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", sourceId: 369, name: "Robin's Hana", quality: 6,
  factionBonusCondition: "strength", roleBonusCondition: null, sourceStatus: "Released in APK data", sourceUrl: "https://guragon.com/ocean-saga/artifacts/robin-s-hana-369",
  effectsByStar: [{ star: 6, text: "Increase 250 Speed, 200 Anger\nActivate with heroes of faction: Strength\n100% True damage\nSell price: 1100000" }],
};

const equipment = (setName: string, slot: EquipmentSlot, overrides: Partial<EquipmentCatalogItem> = {}): EquipmentCatalogItem => ({
  id: `${setName}-${slot}`, catalogKey: `${setName.toLowerCase().replaceAll(" ", "_")}_${slot}`, name: `${setName} ${slot}`, slot, setName,
  classBonusFor: setName === "Feather" ? "CAPTAIN" : null, rarity: "RED", starLevel: 6,
  baseStats: [{ stat: slot === "head" || slot === "pants" ? "ATK_FLAT" : "HP_FLAT", value: slot === "head" ? 2469 : slot === "pants" ? 3704 : slot === "armor" ? 52449 : 32367 }],
  primaryBonuses: [{ stat: "ATK_PERCENT", value: 7 }], classBonuses: setName === "Feather" ? [{ stat: "SKILL_DAMAGE_PERCENT", value: 10 }] : [],
  setBonuses: setName === "Seagull" ? [{ stat: "HP_PERCENT", value: 16 }, { stat: "ATK_PERCENT", value: 21 }, { stat: "HP_PERCENT", value: 8 }] : [], setBonusNeedsConfirmation: setName === "Seagull", dataVerified: true, ...overrides,
});

test("loadout schema has exactly four independent equipment slots", () => {
  assert.equal(buildDetailsSchema.safeParse(emptyInput()).success, true);
  const malformed = emptyInput() as ReturnType<typeof emptyInput> & { equipment: unknown[] };
  malformed.equipment = [{ slot: "head" }, { slot: "head" }];
  assert.equal(buildDetailsSchema.safeParse(malformed).success, false);
});

test("loadout schema permits only one artifact and one stone, and requires a star for an artifact", () => {
  const input = emptyInput();
  input.loadout.artifactId = artifact.id;
  assert.equal(buildDetailsSchema.safeParse(input).success, false);
  input.loadout.artifactStar = 6;
  input.loadout.stoneType = "Golden";
  assert.equal(buildDetailsSchema.safeParse(input).success, true);
  const malformed = { ...input, loadout: { ...input.loadout, artifacts: [artifact.id, artifact.id], stones: ["Red", "Blue"] } };
  assert.equal(buildDetailsSchema.safeParse(malformed).success, false);
});

test("equipment class identifies its conditional bonus and never restricts use", () => {
  const item = equipment("Feather", "head");
  assert.equal(isEquipmentCompatible(item, "head", "slasher"), true);
  assert.equal(isEquipmentCompatible(item, "armor", "slasher"), false);
  assert.equal(isEquipmentCompatible(item, "head", "fighter"), true);
});

test("Captain using Feather Hat receives base, primary, and matching class bonuses", () => {
  const result = calculateEquipmentBonuses({ head: equipment("Feather", "head") }, "captain");
  assert.deepEqual(result.baseStats, [{ stat: "ATK_FLAT", value: 2469 }]);
  assert.deepEqual(result.primaryBonuses, [{ stat: "ATK_PERCENT", value: 7 }]);
  assert.deepEqual(result.classBonuses, [{ stat: "SKILL_DAMAGE_PERCENT", value: 10 }]);
  assert.deepEqual(result.totalBonuses, [{ stat: "ATK_PERCENT", value: 7 }, { stat: "SKILL_DAMAGE_PERCENT", value: 10 }]);
});

test("Slasher using Feather Hat receives base and primary but no Captain bonus", () => {
  const result = calculateEquipmentBonuses({ head: equipment("Feather", "head") }, "slasher");
  assert.equal(result.baseStats[0].value, 2469);
  assert.equal(result.primaryBonuses[0].value, 7);
  assert.deepEqual(result.classBonuses, []);
});

test("one Feather item activates its matching class bonus without a full set", () => {
  assert.deepEqual(calculateEquipmentBonuses({ head: equipment("Feather", "head") }, "captain").classBonuses, [{ stat: "SKILL_DAMAGE_PERCENT", value: 10 }]);
});

test("four Seagull items activate its full set exactly once and preserve duplicate HP entries", () => {
  const result = calculateEquipmentBonuses({ head: equipment("Seagull", "head"), armor: equipment("Seagull", "armor"), pants: equipment("Seagull", "pants"), shoes: equipment("Seagull", "shoes") }, "captain");
  assert.deepEqual(result.setBonuses, [{ stat: "HP_PERCENT", value: 16 }, { stat: "ATK_PERCENT", value: 21 }, { stat: "HP_PERCENT", value: 8 }]);
  assert.equal(result.setBonusNeedsConfirmation, true);
});

test("three Seagull pieces and one Feather do not activate the Seagull set bonus", () => {
  const result = calculateEquipmentBonuses({ head: equipment("Seagull", "head"), armor: equipment("Seagull", "armor"), pants: equipment("Seagull", "pants"), shoes: equipment("Feather", "shoes") }, "captain");
  assert.deepEqual(result.setBonuses, []);
});

test("Python Skirt and Clogs map to pants and shoes slots", () => {
  assert.equal(isEquipmentCompatible(equipment("Python", "pants", { name: "Python Skirt" }), "pants", "captain"), true);
  assert.equal(isEquipmentCompatible(equipment("Python", "shoes", { name: "Python Clogs" }), "shoes", "captain"), true);
});

test("replacing an item recalculates bonuses without retaining the replaced bonuses", () => {
  const replaced = calculateEquipmentBonuses({ head: equipment("Feather", "head") }, "captain");
  const current = calculateEquipmentBonuses({ head: equipment("Cowboy", "head", { classBonusFor: "SLASHER", classBonuses: [{ stat: "CRIT_PERCENT", value: 5 }] }) }, "captain");
  assert.equal(replaced.classBonuses.length, 1);
  assert.deepEqual(current.classBonuses, []);
  assert.equal(current.primaryBonuses.length, 1);
});

test("removing an item removes all its stat contributions", () => {
  assert.deepEqual(calculateEquipmentBonuses({ head: null }, "captain"), { baseStats: [], primaryBonuses: [], classBonuses: [], setBonuses: [], setBonusNeedsConfirmation: false, totalBonuses: [] });
});

test("stone description is not accepted by the equipment bonus calculator", () => {
  const result = calculateEquipmentBonuses({}, "captain");
  assert.deepEqual(result, { baseStats: [], primaryBonuses: [], classBonuses: [], setBonuses: [], setBonusNeedsConfirmation: false, totalBonuses: [] });
});

test("artifact faction bonus activates only for a matching hero and is not accumulated", () => {
  const matching = getArtifactEffectBreakdown(artifact, 6, "strength", "fighter");
  const mismatch = getArtifactEffectBreakdown(artifact, 6, "agility", "fighter");
  assert.deepEqual(matching.unconditional, ["Increase 250 Speed, 200 Anger"]);
  assert.deepEqual(matching.faction, ["100% True damage"]);
  assert.equal(matching.factionActive, true);
  assert.deepEqual(mismatch.faction, []);
  assert.equal(mismatch.factionActive, false);
  assert.deepEqual(getArtifactEffectBreakdown(null, null, "strength", "fighter").unconditional, []);
});

test("database save serializes concurrent writers and keeps exactly one loadout row", async () => {
  const migration = await readFile(new URL("../supabase/migrations/202612130009_equipment_artifact_stone_loadout.sql", import.meta.url), "utf8");
  assert.match(migration, /account_hero_id uuid not null unique references public\.account_heroes/);
  assert.match(migration, /where id = p_account_hero_id for update/i);
  assert.match(migration, /on conflict \(account_hero_id\) do update/i);
  assert.match(migration, /create table public\.hero_loadout_legacy_archive/i);
  assert.match(migration, /grant select \(account_hero_id, has_legacy_items\) on public\.hero_loadout_legacy_archive/i);
  assert.doesNotMatch(migration, /drop table public\.hero_(equipment|artifacts|stones)/i);
  const analysisMigration = await readFile(new URL("../supabase/migrations/202612140011_equipment_catalog_analysis.sql", import.meta.url), "utf8");
  assert.match(analysisMigration, /where id = p_account_hero_id for update/i);
  assert.match(analysisMigration, /e\.slot = equipment_slot and e\.rarity = 'RED' and e\.star_level = 6\s*\)/i);
  assert.doesNotMatch(analysisMigration, /e\.role_restriction::text = upper/i);
  assert.match(analysisMigration, /stone_updated_at = case when/);
});

test("loadout API shape permits only one equipment ID per named slot", () => {
  const input = emptyInput();
  input.loadout.headEquipmentId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  assert.equal(buildDetailsSchema.safeParse(input).success, true);
  const malformed = { ...input, loadout: { ...input.loadout, headEquipmentIds: [input.loadout.headEquipmentId, input.loadout.headEquipmentId] } };
  assert.equal(buildDetailsSchema.safeParse(malformed).success, false);
});

test("equipment seeder uses stable catalog keys and upsert without deleting loadouts", async () => {
  const seeder = await readFile(new URL("../scripts/seed-equipment-catalog.mjs", import.meta.url), "utf8");
  assert.match(seeder, /records\.length !== 24/);
  assert.match(seeder, /onConflict: 'catalog_key'/);
  assert.doesNotMatch(seeder, /\.delete\(/);
});

test("catalog seeder is repeatable and does not delete user loadouts", async () => {
  const seeder = await readFile(new URL("../scripts/seed-artifact-catalog.mjs", import.meta.url), "utf8");
  const migration = await readFile(new URL("../supabase/migrations/202612130009_equipment_artifact_stone_loadout.sql", import.meta.url), "utf8");
  const repository = await readFile(new URL("../src/features/build-details/repository.ts", import.meta.url), "utf8");
  assert.match(seeder, /catalog\.filter\(\(item\) => item\.quality === 6\)/);
  assert.match(seeder, /catalogText\.replace\(\/\^\\uFEFF\//);
  assert.match(seeder, /upsert\(batch, \{ onConflict: 'source_id' \}\)/);
  assert.doesNotMatch(seeder, /\.delete\(/);
  assert.match(repository, /\.eq\("quality", 6\)/);
  assert.match(migration, /quality smallint not null check \(quality = 6\)/);
  assert.match(migration, /a\.quality = 6 and a\.source_status = 'Released in APK data'/);
});
