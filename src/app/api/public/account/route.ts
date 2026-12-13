import { NextResponse } from "next/server";
import { createPublicSupabaseClient } from "@/lib/supabase/clients";
import { getPublicSupabaseEnv } from "@/lib/env";

const unavailable = () => NextResponse.json({ error: "account_unavailable", message: "Data akun belum dapat dimuat." }, { status: 503, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  try { getPublicSupabaseEnv(); } catch { return unavailable(); }
  try {
    const client = createPublicSupabaseClient();
    const [heroResult, progressResult, fruitResult, petResult, shipResult, teamResult] = await Promise.all([
      client.from("heroes").select("id,name,slug,faction,rarity,role,image_url").order("name"),
      client.from("account_heroes").select("id,hero_id,owned,rank,level,power,dupe_stock,priority"),
      client.from("devil_fruits").select("id,name,rarity,level,star,image_url").order("name"),
      client.from("pets").select("id,name,rarity,level,rank,image_url").order("name"),
      client.from("ships").select("id,name,level,rank,image_url").order("name"),
      client.from("teams").select("id,name,mode,ship_id").order("mode").order("name"),
    ]);
    if ([heroResult, progressResult, fruitResult, petResult, shipResult, teamResult].some((result) => result.error)) return unavailable();

    const teams = teamResult.data ?? [];
    const memberResult = teams.length
      ? await client.from("team_members").select("id,team_id,account_hero_id,position,slot").in("team_id", teams.map((team) => team.id)).order("slot")
      : { data: [], error: null };
    if (memberResult.error) return unavailable();

    const progressByHero = new Map((progressResult.data ?? []).map((row) => [row.hero_id, {
      accountHeroId: row.id,
      owned: row.owned,
      rank: row.rank,
      level: row.level,
      power: row.power,
      dupeStock: row.dupe_stock,
      priority: row.priority,
    }]));
    const membersByTeam = new Map<string, { accountHeroId: string; position: string; slot: number }[]>();
    for (const row of memberResult.data ?? []) {
      const members = membersByTeam.get(row.team_id) ?? [];
      members.push({ accountHeroId: row.account_hero_id, position: row.position, slot: row.slot });
      membersByTeam.set(row.team_id, members);
    }

    return NextResponse.json({
      exportedAt: new Date().toISOString(),
      heroes: (heroResult.data ?? []).map((hero) => ({
        id: hero.id, name: hero.name, slug: hero.slug, faction: hero.faction, rarity: hero.rarity,
        role: hero.role, imageUrl: hero.image_url, progress: progressByHero.get(hero.id) ?? null,
      })),
      devilFruits: (fruitResult.data ?? []).map((item) => ({ id: item.id, name: item.name, rarity: item.rarity, level: item.level, star: item.star, imageUrl: item.image_url })),
      pets: (petResult.data ?? []).map((item) => ({ id: item.id, name: item.name, rarity: item.rarity, level: item.level, rank: item.rank, imageUrl: item.image_url })),
      ships: (shipResult.data ?? []).map((item) => ({ id: item.id, name: item.name, level: item.level, rank: item.rank, imageUrl: item.image_url })),
      teams: teams.map((team) => ({ id: team.id, name: team.name, mode: team.mode, shipId: team.ship_id, members: membersByTeam.get(team.id) ?? [] })),
    }, { headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=60" } });
  } catch { return unavailable(); }
}
