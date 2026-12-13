import { hasAdminSession } from "@/features/auth/session";
import { getHeroCollection } from "@/features/heroes/repository";
import { HeroCollection } from "./collection";

export async function HeroCollectionLoader() {
  const [collection, admin] = await Promise.all([getHeroCollection(), hasAdminSession()]);
  return <HeroCollection heroes={collection.heroes} configured={collection.configured} unavailable={"unavailable" in collection && collection.unavailable} admin={admin} />;
}
