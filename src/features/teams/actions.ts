"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/clients";

const lineupSchema = z.object({
  teamId: z.uuid(),
  shipId: z.uuid().nullable(),
  members: z.array(z.object({ accountHeroId: z.uuid(), slot: z.number().int().min(1).max(6), position: z.enum(["front", "back"]) })).max(6),
}).superRefine(({ members }, context) => {
  const slots = new Set(members.map((member) => member.slot));
  const heroes = new Set(members.map((member) => member.accountHeroId));
  if (slots.size !== members.length || heroes.size !== members.length) context.addIssue({ code: "custom", message: "Slot dan hero tidak boleh duplikat." });
  if (members.some((member) => member.position !== (member.slot <= 3 ? "front" : "back"))) context.addIssue({ code: "custom", message: "Posisi tidak sesuai dengan slot." });
});

export async function saveTeamLineupAction(input: unknown) {
  const parsed = lineupSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Susunan lineup tidak valid." };
  try {
    const client = await createAdminSupabaseClient();
    const { error } = await client.rpc("save_team_setup", {
      p_team_id: parsed.data.teamId,
      p_ship_id: parsed.data.shipId,
      p_members: parsed.data.members.map(({ accountHeroId, slot, position }) => ({ account_hero_id: accountHeroId, slot, position })),
    });
    if (error) {
      if (error.message.includes("HERO_NOT_OWNED")) return { ok: false as const, message: "Semua hero di lineup harus sudah ditandai dimiliki." };
      if (error.message.includes("TEAM_NOT_FOUND")) return { ok: false as const, message: "Tim tidak ditemukan." };
      if (error.message.includes("SHIP_NOT_FOUND")) return { ok: false as const, message: "Ship tidak ditemukan." };
      return { ok: false as const, message: "Lineup gagal disimpan. Jalankan migration Phase 8 terlebih dahulu." };
    }
    revalidatePath("/");
    return { ok: true as const };
  } catch { return { ok: false as const, message: "Sesi admin tidak aktif atau layanan tidak tersedia." }; }
}
