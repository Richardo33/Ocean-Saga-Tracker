"use server";

import { revalidatePath } from "next/cache";
import { createAdminSupabaseClient } from "@/lib/supabase/clients";
import { buildDetailsSchema } from "./validation";

export type BuildDetailsActionResult = { ok: true } | { ok: false; message: string };

export async function saveBuildDetailsAction(input: unknown): Promise<BuildDetailsActionResult> {
  const parsed = buildDetailsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Data build tidak valid. Periksa slot equipment, artifact, stone, dan Haki." };
  try {
    const supabase = await createAdminSupabaseClient();
    const data = parsed.data;
    const { error } = await supabase.rpc("save_hero_build_details", {
      p_account_hero_id: data.accountHeroId,
      p_haki: data.haki.map((item) => ({ stage: item.stage, haki_type: item.hakiType })),
      p_loadout: data.loadout,
      p_exclusive_equipment: data.exclusiveEquipment ? { role_level: data.exclusiveEquipment.roleLevel, rank_group_level: data.exclusiveEquipment.rankGroupLevel, notes: data.exclusiveEquipment.notes } : null,
    });
    if (error) {
      if (error.message.includes("HAKI_STAGE_LOCKED")) return { ok: false, message: "Stage Haki melebihi rank hero saat ini." };
      if (error.message.includes("HERO_NOT_OWNED")) return { ok: false, message: "Build hanya dapat diubah untuk hero yang sudah dimiliki." };
      if (error.message.includes("EQUIPMENT_NOT_COMPATIBLE")) return { ok: false, message: "Equipment tidak cocok dengan slot atau role hero." };
      if (error.message.includes("ARTIFACT_NOT_COMPATIBLE")) return { ok: false, message: "Artifact harus RED, sudah dirilis, dan memiliki bintang tersebut." };
      return { ok: false, message: "Build gagal disimpan. Jalankan migration refactor loadout terlebih dahulu." };
    }
    revalidatePath("/");
    revalidatePath("/heroes", "page");
    return { ok: true };
  } catch { return { ok: false, message: "Sesi admin tidak aktif atau layanan tidak tersedia." }; }
}
