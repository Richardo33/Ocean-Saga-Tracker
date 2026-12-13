import "server-only";

import { createClient } from "@supabase/supabase-js";
import { requireAdminSession } from "@/features/auth/session";
import { getPublicSupabaseEnv, getServerEnv } from "@/lib/env";

export function createPublicSupabaseClient() {
  const env = getPublicSupabaseEnv();
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/** Keep this service-role client on the server and behind admin session checks. */
export async function createAdminSupabaseClient() {
  await requireAdminSession();
  const env = getServerEnv();
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
