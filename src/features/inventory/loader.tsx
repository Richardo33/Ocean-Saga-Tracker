import { hasAdminSession } from "@/features/auth/session";
import { getInventory } from "./repository";
import { FruitPetInventory } from "./fruit-pet-inventory";

export async function FruitPetInventoryLoader() {
  const [inventory, admin] = await Promise.all([getInventory(), hasAdminSession()]);
  return <FruitPetInventory {...inventory} admin={admin}/>;
}
