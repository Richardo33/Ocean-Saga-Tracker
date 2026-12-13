import { readFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';

const catalogText = await readFile(new URL('../src/data/guragon-artifacts.json', import.meta.url), 'utf8');
const catalog = JSON.parse(catalogText.replace(/^\uFEFF/, ''));
const factionMap = { Agility: 'agility', Strength: 'strength', Dexterity: 'dexterity', Vitality: 'vitality', Intelligence: 'intelligence', Psycho: 'psycho' };
const roleMap = { Slasher: 'SLASHER', Shooter: 'SHOOTER', Fighter: 'FIGHTER', Support: 'SUPPORT', Captain: 'CAPTAIN' };
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  console.error('Seeder perlu NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.local.');
  process.exit(1);
}

const redArtifacts = catalog.filter((item) => item.quality === 6);
const seeds = redArtifacts.map((item) => {
  if (item.fetchError || !item.effects?.length) throw new Error(`Data artifact ${item.sourceId} belum lengkap.`);
  if (item.quality !== 6) throw new Error(`Artifact ${item.sourceId} bukan quality RED.`);
  if (!['Released in APK data', 'Unreleased in APK data'].includes(item.releaseStatus)) throw new Error(`Status rilis artifact ${item.sourceId} tidak dikenal.`);
  return {
    source_id: item.sourceId,
    name: item.name,
    quality: item.quality,
    faction_bonus_condition: factionMap[item.factionRestriction] ?? null,
    role_bonus_condition: roleMap[item.roleRestriction] ?? null,
    effects_by_star: item.effects.map(({ star, text }) => ({ star, text })),
    source_status: item.releaseStatus,
    source_url: item.sourceUrl,
  };
});

const releasedRedArtifacts = seeds.filter((item) => item.source_status === 'Released in APK data');
const client = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
for (let index = 0; index < releasedRedArtifacts.length; index += 50) {
  const batch = releasedRedArtifacts.slice(index, index + 50);
  const { error } = await client.from('artifact_catalog').upsert(batch, { onConflict: 'source_id' });
  if (error) {
    console.error(`Seeder artifact gagal (${error.code ?? 'DB_ERROR'}): ${error.message}`);
    process.exit(1);
  }
}
console.log(`${releasedRedArtifacts.length} artifact RED berstatus rilis Guragon di-upsert. Catalog lama dan loadout hero tidak dihapus.`);
