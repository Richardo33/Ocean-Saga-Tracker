import "server-only";

import { createPublicSupabaseClient } from "@/lib/supabase/clients";
import { getHeroCollection } from "@/features/heroes/repository";
import { HERO_FACTIONS } from "@/features/heroes/constants";

export type RollHistoryItem = { id: string; name: string; rolledAt: string; results: { heroId: string; name: string; slug: string; faction: string; quantity: number }[] };

export async function getRecentRollHistory(): Promise<{ history: RollHistoryItem[]; unavailable: boolean }> {
  try {
    const supabase = createPublicSupabaseClient();
    const { data: events, error: eventError } = await supabase.from("roll_events").select("id,name,rolled_at").order("rolled_at", { ascending: false }).limit(20);
    if (eventError) return { history: [], unavailable: true };
    const eventRows = events ?? [];
    if (eventRows.length === 0) return { history: [], unavailable: false };
    const { data: results, error: resultError } = await supabase.from("roll_results").select("event_id,hero_id,quantity").in("event_id", eventRows.map((event) => event.id));
    if (resultError) return { history: [], unavailable: true };
    const heroIds = [...new Set((results ?? []).map((result) => result.hero_id))];
    const { data: heroRows, error: heroError } = heroIds.length ? await supabase.from("heroes").select("id,name,slug,faction").in("id", heroIds) : { data: [], error: null };
    if (heroError) return { history: [], unavailable: true };
    const heroesById = new Map((heroRows ?? []).map((hero) => [hero.id, hero]));
    const history = eventRows.map((event) => ({
      id: event.id,
      name: event.name,
      rolledAt: event.rolled_at,
      results: (results ?? []).flatMap((result) => {
        if (result.event_id !== event.id) return [];
        const hero = heroesById.get(result.hero_id);
        return hero ? [{ heroId: hero.id, name: hero.name, slug: hero.slug, faction: hero.faction, quantity: result.quantity }] : [];
      }).sort((left, right) => HERO_FACTIONS.indexOf(left.faction as (typeof HERO_FACTIONS)[number]) - HERO_FACTIONS.indexOf(right.faction as (typeof HERO_FACTIONS)[number]) || left.name.localeCompare(right.name)),
    }));
    return { history, unavailable: false };
  } catch {
    return { history: [], unavailable: true };
  }
}

export async function getRollPageData() {
  const [collection, rollHistory] = await Promise.all([getHeroCollection(), getRecentRollHistory()]);
  return { heroes: collection.heroes, configured: collection.configured, unavailable: "unavailable" in collection ? collection.unavailable || rollHistory.unavailable : rollHistory.unavailable, history: rollHistory.history };
}
