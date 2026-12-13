import { hasAdminSession } from "@/features/auth/session";
import { getTeamLineups } from "./repository";
import { TeamLineups } from "./team-lineups";

export async function TeamLineupsLoader() {
  const [data, admin] = await Promise.all([getTeamLineups(), hasAdminSession()]);
  return <TeamLineups {...data} admin={admin}/>;
}
