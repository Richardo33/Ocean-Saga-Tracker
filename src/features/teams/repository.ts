import "server-only";

import { createPublicSupabaseClient } from "@/lib/supabase/clients";
import { getPublicSupabaseEnv } from "@/lib/env";
import type { Ship, Team, TeamMember } from "@/types/domain";
import type { HeroFaction } from "@/features/heroes/constants";

export type TeamHeroOption = { accountHeroId: string; heroId: string; name: string; slug: string; imageUrl: string | null; faction: HeroFaction };
export type TeamWithMembers = Team & { ship: Ship | null; members: (TeamMember & { hero: TeamHeroOption })[] };
export type TeamLineupData = { configured: boolean; unavailable?: boolean; teams: TeamWithMembers[]; ownedHeroes: TeamHeroOption[]; ships: Ship[] };

export async function getTeamLineups(): Promise<TeamLineupData> {
  try { getPublicSupabaseEnv(); } catch { return { configured: false, teams: [], ownedHeroes: [], ships: [] }; }
  try {
    const client = createPublicSupabaseClient();
    const [teamsResult, ownedResult, shipsResult] = await Promise.all([
      client.from("teams").select("id,name,mode,ship_id,created_at,updated_at").order("mode").order("name"),
      client.from("account_heroes").select("id,hero_id").eq("owned", true),
      client.from("ships").select("id,name,level,rank,image_url").order("name"),
    ]);
    if (teamsResult.error || ownedResult.error || shipsResult.error) return { configured: true, unavailable: true, teams: [], ownedHeroes: [], ships: [] };

    const accountHeroes = ownedResult.data ?? [];
    const heroIds = [...new Set(accountHeroes.map((item) => item.hero_id))];
    const [heroesResult, membersResult] = await Promise.all([
      heroIds.length ? client.from("heroes").select("id,name,slug,image_url,faction").in("id", heroIds) : Promise.resolve({ data: [], error: null }),
      teamsResult.data?.length ? client.from("team_members").select("id,team_id,account_hero_id,position,slot").in("team_id", teamsResult.data.map((team) => team.id)).order("slot") : Promise.resolve({ data: [], error: null }),
    ]);
    if (heroesResult.error || membersResult.error) return { configured: true, unavailable: true, teams: [], ownedHeroes: [], ships: [] };

    const heroesById = new Map((heroesResult.data ?? []).map((hero) => [hero.id, hero]));
    const options: TeamHeroOption[] = accountHeroes.flatMap((accountHero) => {
      const hero = heroesById.get(accountHero.hero_id);
      return hero ? [{ accountHeroId: accountHero.id, heroId: hero.id, name: hero.name, slug: hero.slug, imageUrl: hero.image_url, faction: hero.faction as HeroFaction }] : [];
    }).sort((a, b) => a.name.localeCompare(b.name));
    const optionsByAccountId = new Map(options.map((hero) => [hero.accountHeroId, hero]));
    const membersByTeam = new Map<string, TeamWithMembers["members"]>();
    for (const row of membersResult.data ?? []) {
      const hero = optionsByAccountId.get(row.account_hero_id);
      if (!hero) continue;
      const list = membersByTeam.get(row.team_id) ?? [];
      list.push({ id: row.id, teamId: row.team_id, accountHeroId: row.account_hero_id, position: row.position, slot: row.slot, hero });
      membersByTeam.set(row.team_id, list);
    }
    const ships: Ship[] = (shipsResult.data ?? []).map((ship) => ({ id: ship.id, name: ship.name, level: ship.level, rank: ship.rank, imageUrl: ship.image_url }));
    const shipsById = new Map(ships.map((ship) => [ship.id, ship]));
    return { configured: true, teams: (teamsResult.data ?? []).map((team) => ({ id: team.id, name: team.name, mode: team.mode, shipId: team.ship_id, ship: team.ship_id ? shipsById.get(team.ship_id) ?? null : null, createdAt: team.created_at, updatedAt: team.updated_at, members: membersByTeam.get(team.id) ?? [] })), ownedHeroes: options, ships };
  } catch { return { configured: true, unavailable: true, teams: [], ownedHeroes: [], ships: [] }; }
}
