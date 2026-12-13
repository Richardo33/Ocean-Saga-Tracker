import "server-only";

import { createPublicSupabaseClient } from "@/lib/supabase/clients";
import { getPublicSupabaseEnv } from "@/lib/env";
import type { HeroFaction, HeroRank } from "@/features/heroes/constants";

export type UpgradeHero = {
  accountHeroId: string;
  heroId: string;
  name: string;
  slug: string;
  faction: HeroFaction;
  imageUrl: string | null;
  rank: HeroRank;
  dupeStock: number;
};

export type UpgradeTransaction = {
  id: string;
  heroId: string;
  quantity: number;
  fromRank: HeroRank | null;
  toRank: HeroRank | null;
  createdAt: string;
};

type AccountHeroRow = {
  id: string;
  hero_id: string;
  rank: HeroRank;
  dupe_stock: number;
  heroes: { id: string; name: string; slug: string; faction: HeroFaction; image_url: string | null };
};

export async function getUpgradePageData() {
  try { getPublicSupabaseEnv(); } catch { return { configured: false as const, heroes: [] as UpgradeHero[], transactions: [] as UpgradeTransaction[] }; }
  try {
    const client = createPublicSupabaseClient();
    const { data, error } = await client.from("account_heroes")
      .select("id,hero_id,rank,dupe_stock,heroes!inner(id,name,slug,faction,image_url)")
      .eq("owned", true)
      .not("rank", "is", null)
      .order("hero_id", { ascending: true });
    if (error) return { configured: true as const, unavailable: true as const, heroes: [] as UpgradeHero[], transactions: [] as UpgradeTransaction[] };
    const rows = (data ?? []) as unknown as AccountHeroRow[];
    const heroes: UpgradeHero[] = rows.map((row) => ({
      accountHeroId: row.id, heroId: row.hero_id, name: row.heroes.name,
      slug: row.heroes.slug, faction: row.heroes.faction,
      imageUrl: row.heroes.image_url, rank: row.rank, dupeStock: row.dupe_stock,
    }));
    const heroIds = heroes.map((hero) => hero.heroId);
    if (heroIds.length === 0) return { configured: true as const, heroes, transactions: [] as UpgradeTransaction[] };
    const { data: transactionRows, error: transactionError } = await client.from("hero_stock_transactions")
      .select("id,hero_id,quantity,from_rank,to_rank,created_at")
      .eq("type", "UPGRADE")
      .in("hero_id", heroIds)
      .order("created_at", { ascending: false })
      .limit(100);
    if (transactionError) return { configured: true as const, unavailable: true as const, heroes, transactions: [] as UpgradeTransaction[] };
    const transactions: UpgradeTransaction[] = (transactionRows ?? []).map((row) => ({
      id: row.id, heroId: row.hero_id, quantity: row.quantity,
      fromRank: row.from_rank, toRank: row.to_rank, createdAt: row.created_at,
    }));
    return { configured: true as const, heroes, transactions };
  } catch {
    return { configured: true as const, unavailable: true as const, heroes: [] as UpgradeHero[], transactions: [] as UpgradeTransaction[] };
  }
}
