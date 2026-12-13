import "server-only";

import { createPublicSupabaseClient } from "@/lib/supabase/clients";
import { getPublicSupabaseEnv } from "@/lib/env";
import type { DevilFruit, Pet, Ship } from "@/types/domain";

export type InventoryData = { configured: boolean; unavailable?: boolean; devilFruits: DevilFruit[]; pets: Pet[]; ships: Ship[] };

export async function getInventory(): Promise<InventoryData> {
  try { getPublicSupabaseEnv(); } catch { return { configured: false, devilFruits: [], pets: [], ships: [] }; }
  try {
    const client = createPublicSupabaseClient();
    const [fruitResult, petResult, shipsResult] = await Promise.all([
      client.from("devil_fruits").select("id,name,rarity,level,star,image_url").order("name"),
      client.from("pets").select("id,name,rarity,level,rank,image_url").order("name"),
      client.from("ships").select("id,name,level,rank,image_url").order("name"),
    ]);
    if (fruitResult.error || petResult.error || shipsResult.error) return { configured: true, unavailable: true, devilFruits: [], pets: [], ships: [] };
    return {
      configured: true,
      devilFruits: (fruitResult.data ?? []).map((item) => ({ id: item.id, name: item.name, rarity: item.rarity, level: item.level, star: item.star, imageUrl: item.image_url })),
      pets: (petResult.data ?? []).map((item) => ({ id: item.id, name: item.name, rarity: item.rarity, level: item.level, rank: item.rank, imageUrl: item.image_url })),
      ships: (shipsResult.data ?? []).map((item) => ({ id: item.id, name: item.name, level: item.level, rank: item.rank, imageUrl: item.image_url })),
    };
  } catch { return { configured: true, unavailable: true, devilFruits: [], pets: [], ships: [] }; }
}
