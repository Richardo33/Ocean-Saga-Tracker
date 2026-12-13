import { AdminAccessButton } from "@/features/auth/admin-access-button";
import { hasAdminSession } from "@/features/auth/session";

export async function AdminAccessStatus() {
  const isAdmin = await hasAdminSession();
  return <AdminAccessButton isAdmin={isAdmin} />;
}
