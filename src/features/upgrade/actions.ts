"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/clients";

const upgradeInputSchema = z.object({ heroId: z.uuid() });

export type UpgradeActionResult =
  | { ok: true; rank: string; dupeStock: number; dupeCost: number }
  | { ok: false; code: "INVALID_INPUT" | "HERO_NOT_OWNED" | "INSUFFICIENT_DUPES" | "MAX_RANK_REACHED" | "UPGRADE_FAILED"; message: string };

export async function upgradeHeroAction(input: unknown): Promise<UpgradeActionResult> {
  const parsed = upgradeInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "INVALID_INPUT", message: "Hero tidak valid." };
  try {
    const supabase = await createAdminSupabaseClient();
    const { data, error } = await supabase.rpc("upgrade_account_hero", { p_hero_id: parsed.data.heroId });
    if (error) {
      if (error.message.includes("INSUFFICIENT_DUPES")) return { ok: false, code: "INSUFFICIENT_DUPES", message: "Dupe hero tidak mencukupi." };
      if (error.message.includes("MAX_RANK_REACHED")) return { ok: false, code: "MAX_RANK_REACHED", message: "Hero sudah mencapai rank E5." };
      if (error.message.includes("HERO_NOT_OWNED")) return { ok: false, code: "HERO_NOT_OWNED", message: "Hero belum memiliki progres rank." };
      return { ok: false, code: "UPGRADE_FAILED", message: "Upgrade gagal. Pastikan migrasi Phase 4 sudah dijalankan." };
    }
    const result = z.object({ rank: z.string(), dupeStock: z.number().int().nonnegative(), dupeCost: z.number().int().nonnegative() }).safeParse(data);
    if (!result.success) return { ok: false, code: "UPGRADE_FAILED", message: "Respons upgrade tidak valid." };
    revalidatePath("/");
    revalidatePath("/admin/upgrades");
    revalidatePath(`/heroes`);
    return { ok: true, ...result.data };
  } catch {
    return { ok: false, code: "UPGRADE_FAILED", message: "Sesi admin tidak aktif atau layanan tidak tersedia." };
  }
}
