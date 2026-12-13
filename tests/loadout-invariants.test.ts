import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { buildDetailsSchema } from "../src/features/build-details/validation.ts";
import { getArtifactEffectBreakdown, isEquipmentCompatible } from "../src/features/build-details/loadout-invariants.ts";
import type { ArtifactCatalogItem, EquipmentCatalogItem } from "../src/types/domain.ts";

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

test("role-bound equipment is unavailable to other hero classes", () => {
  const item: EquipmentCatalogItem = { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", name: "Pakaian Camar Enhanced", slot: "head", variant: "enhanced", roleRestriction: "SLASHER", rarity: "RED", starLevel: 6, stats: null, bonusEffect: null, dataVerified: false };
  assert.equal(isEquipmentCompatible(item, "head", "slasher"), true);
  assert.equal(isEquipmentCompatible(item, "armor", "slasher"), false);
  assert.equal(isEquipmentCompatible(item, "head", "fighter"), false);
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
