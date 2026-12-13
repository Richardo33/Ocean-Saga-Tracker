"use server";

import { revalidatePath } from "next/cache";
import { createAdminSupabaseClient } from "@/lib/supabase/clients";
import { saveRollInputSchema } from "@/lib/validation/domain";

export type RollActionResult =
  | { ok: true; eventId: string }
  | { ok: false; code: "INVALID_INPUT" | "SAVE_FAILED"; message: string };

export async function saveRollAction(input: unknown): Promise<RollActionResult> {
  const parsed = saveRollInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "INVALID_INPUT", message: "Periksa nama event dan hasil roll." };

  try {
    const supabase = await createAdminSupabaseClient();
    const { data, error } = await supabase.rpc("save_roll_event", {
      p_name: parsed.data.name,
      p_results: parsed.data.results.map((item) => ({ heroId: item.heroId, quantity: item.quantity })),
      p_request_key: parsed.data.requestKey,
    });
    if (error || typeof data !== "string") return { ok: false, code: "SAVE_FAILED", message: "Roll gagal disimpan. Pastikan migrasi Phase 3 sudah dijalankan." };
    revalidatePath("/");
    revalidatePath("/admin/roll");
    return { ok: true, eventId: data };
  } catch {
    return { ok: false, code: "SAVE_FAILED", message: "Sesi admin tidak aktif atau layanan tidak tersedia." };
  }
}
