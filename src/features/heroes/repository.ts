import "server-only";

import { createPublicSupabaseClient } from "@/lib/supabase/clients";
import { getPublicSupabaseEnv } from "@/lib/env";
import type { Hero } from "@/types/domain";
import { HERO_FACTIONS, type HeroFaction } from "./constants";

type HeroRow = { id: string; name: string; slug: string; faction: HeroFaction; rarity: "SS"; role: Hero["role"]; image_url: string | null; released_at: string | null; release_order: number | null; external_reference_url: string | null; created_at: string; updated_at: string };
const mapHero = (row: HeroRow): Hero => ({ id: row.id, name: row.name, slug: row.slug, faction: row.faction, rarity: row.rarity, role: row.role, imageUrl: row.image_url, releasedAt: row.released_at, releaseOrder: row.release_order, externalReferenceUrl: row.external_reference_url, createdAt: row.created_at, updatedAt: row.updated_at });

export async function getHeroCollection() {
  try { getPublicSupabaseEnv(); } catch { return { configured: false as const, heroes: [] as Hero[] }; }
  try {
    const { data, error } = await createPublicSupabaseClient().from("heroes").select("id,name,slug,faction,rarity,role,image_url,released_at,release_order,external_reference_url,created_at,updated_at").order("name", { ascending: true });
    if (error) return { configured: true as const, heroes: [] as Hero[], unavailable: true as const };
    return { configured: true as const, heroes: (data as HeroRow[]).map(mapHero) };
  } catch { return { configured: true as const, heroes: [] as Hero[], unavailable: true as const }; }
}

export async function getHeroBySlug(slug: string) {
  const collection = await getHeroCollection();
  return { ...collection, hero: collection.heroes.find((hero) => hero.slug === slug) ?? null };
}

export const factions = HERO_FACTIONS;
