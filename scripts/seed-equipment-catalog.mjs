import { createClient } from '@supabase/supabase-js';

const slots = [
  { slot: 'head', flat: ['ATK_FLAT', 2469] },
  { slot: 'armor', flat: ['HP_FLAT', 52449] },
  { slot: 'pants', flat: ['ATK_FLAT', 3704] },
  { slot: 'shoes', flat: ['HP_FLAT', 32367] },
];
const stat = (key, value) => ({ stat: key, value });
const percent = (key, value) => stat(`${key}_PERCENT`, value);
const roleSets = [
  { name: 'Feather', role: 'CAPTAIN', primary: { head: [percent('ATK', 7)], armor: [percent('HP', 7)], pants: [percent('ATK', 7)], shoes: [percent('HP', 7)] }, extra: { head: [percent('ATK', 6), percent('SKILL_DAMAGE', 10)], armor: [percent('HP', 6), percent('ACCURACY', 10)], pants: [percent('ATK', 6), percent('CRIT', 5)], shoes: [percent('HP', 6), stat('SPEED_FLAT', 20)] } },
  { name: 'Cowboy', role: 'SLASHER', primary: { head: [percent('ATK', 7)], armor: [percent('HP', 7)], pants: [percent('ATK', 7)], shoes: [percent('HP', 7)] }, extra: { head: [percent('ATK', 6), percent('CRIT', 5)], armor: [percent('HP', 6), percent('ARMOR_BREAK', 5)], pants: [percent('ATK', 6), percent('CRIT', 5)], shoes: [percent('HP', 6), stat('SPEED_FLAT', 20)] } },
  { name: 'Royal', role: 'SHOOTER', primary: { head: [percent('ATK', 7)], armor: [percent('HP', 7)], pants: [percent('ATK', 7)], shoes: [percent('HP', 7)] }, extra: { head: [percent('ATK', 6), percent('DAMAGE_REDUCTION', 5)], armor: [percent('HP', 6), percent('BLOCK', 10)], pants: [percent('ATK', 6), percent('CRIT', 5)], shoes: [percent('HP', 6), stat('SPEED_FLAT', 20)] } },
  { name: 'Python', role: 'SUPPORT', primary: { head: [percent('ATK', 7)], armor: [percent('HP', 7)], pants: [percent('ATK', 7)], shoes: [percent('HP', 7)] }, extra: { head: [percent('ATK', 6), percent('SKILL_DAMAGE', 5)], armor: [percent('HP', 6), percent('DAMAGE_REDUCTION', 5)], pants: [percent('ATK', 6), percent('ATK', 7)], shoes: [percent('HP', 6), stat('SPEED_FLAT', 20)] } },
  { name: 'Bull King', role: 'FIGHTER', primary: { head: [percent('ATK', 7)], armor: [percent('HP', 7)], pants: [percent('ATK', 7)], shoes: [percent('HP', 7)] }, extra: { head: [percent('ATK', 6), percent('IMMUNITY', 5)], armor: [percent('HP', 6), percent('DAMAGE_REDUCTION', 5)], pants: [percent('ATK', 6), percent('BLOCK', 10)], shoes: [percent('HP', 6), stat('SPEED_FLAT', 20)] } },
];
const seagullSetBonuses = [percent('HP', 16), percent('ATK', 21), percent('HP', 8)];
const seagullPrimary = { head: [percent('SKILL_DAMAGE', 5)], armor: [percent('DAMAGE_REDUCTION', 2)], pants: [percent('CRIT_DAMAGE', 5)], shoes: [percent('BLOCK', 4)] };
const slotNames = { head: 'Hat', armor: 'Top', pants: 'Pants', shoes: 'Boots' };
const records = slots.map(({ slot, flat }) => ({
  catalog_key: `seagull_${slot}`, set_name: 'Seagull', name: `Seagull ${slotNames[slot]}`, slot, variant: 'standard', class_bonus_for: null,
  rarity: 'RED', star_level: 6, base_stats: [stat(flat[0], flat[1])], primary_bonuses: seagullPrimary[slot], class_bonuses: [], set_bonuses: seagullSetBonuses, set_bonus_needs_confirmation: true, data_verified: true,
}));
for (const set of roleSets) {
  for (const { slot, flat } of slots) records.push({
    catalog_key: `${set.name.toLowerCase().replaceAll(' ', '_')}_${slot}`, set_name: set.name,
    name: `${set.name} ${set.name === 'Python' && slot === 'pants' ? 'Skirt' : set.name === 'Python' && slot === 'shoes' ? 'Clogs' : slotNames[slot]}`,
    slot, variant: 'enhanced', class_bonus_for: set.role, rarity: 'RED', star_level: 6,
    base_stats: [stat(flat[0], flat[1])], primary_bonuses: set.primary[slot], class_bonuses: set.extra[slot], set_bonuses: [], set_bonus_needs_confirmation: false, data_verified: true,
  });
}
if (records.length !== 24 || new Set(records.map((item) => item.catalog_key)).size !== 24) throw new Error('Equipment catalog must contain exactly 24 unique entries.');

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceRoleKey) {
  console.error('Seeder perlu NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.local.');
  process.exit(1);
}
const supabase = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
const { error } = await supabase.from('equipment_catalog').upsert(records, { onConflict: 'catalog_key' });
if (error) {
  console.error(`Seeder equipment gagal (${error.code ?? 'DB_ERROR'}): ${error.message}`);
  process.exit(1);
}
console.log('24 equipment RED ★6 di-upsert. Catalog IDs dan loadout hero tetap dipertahankan.');
