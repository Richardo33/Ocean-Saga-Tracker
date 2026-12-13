import { createClient } from "@supabase/supabase-js";
import roster from "../src/data/ss-heroes.json" with { type: "json" };
import roles from "../src/data/ss-hero-roles.json" with { type: "json" };

const factionMap = { STR: "strength", DEX: "dexterity", VIT: "vitality", AGI: "agility", INT: "intelligence", PSY: "psycho" };

function createSeedId(faction, name) {
  const normalizedName = name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${faction.toLowerCase()}-${normalizedName}`;
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  console.error("Seeder perlu NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.");
  process.exit(1);
}

const seeds = Object.entries(roster).flatMap(([faction, names]) =>
  names.map((name) => {
    const seedId = createSeedId(faction, name);
    return { seed_id: seedId, slug: seedId, name, faction: factionMap[faction], rarity: "SS", role: roles[name] };
  }),
);

const supabase = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
const { error } = await supabase.from("heroes").upsert(seeds, { onConflict: "seed_id" });

if (error) {
  console.error(`Seeder hero gagal (${error.code ?? "DB_ERROR"}): ${error.message}`);
  process.exit(1);
}

console.log(`${seeds.length} hero SS berhasil di-upsert. Data kepemilikan dan progres akun tidak diubah.`);
