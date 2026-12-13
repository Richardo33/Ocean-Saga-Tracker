"use server";

import { randomUUID } from "node:crypto";
import { fileTypeFromBuffer } from "file-type";
import { createAdminSupabaseClient } from "@/lib/supabase/clients";
import { heroInputSchema, accountHeroInputSchema } from "@/lib/validation/domain";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const slugify = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function createHeroAction(formData: FormData) {
  try {
    const supabase = await createAdminSupabaseClient();
    const parsed = heroInputSchema.safeParse({ name: formData.get("name"), faction: formData.get("faction"), role: String(formData.get("role") ?? "").trim() || null, releasedAt: String(formData.get("releasedAt") ?? "").trim() || null, releaseOrder: String(formData.get("releaseOrder") ?? "").trim() ? Number(formData.get("releaseOrder")) : null });
    if (!parsed.success) return { error: "Periksa kembali nama, faksi, dan metadata hero." };
    const file = formData.get("image");
    if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024) return { error: "Gambar wajib diisi (maksimal 5 MB)." };
    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = await fileTypeFromBuffer(buffer);
    if (!detected || !allowedTypes.has(detected.mime)) return { error: "Format gambar harus JPEG, PNG, WebP, atau AVIF." };
    const baseSlug = slugify(parsed.data.name);
    if (!baseSlug) return { error: "Nama hero tidak dapat dijadikan URL." };
    const { data: existing } = await supabase.from("heroes").select("slug").like("slug", `${baseSlug}%`);
    const existingSlugs = new Set((existing ?? []).map((item) => item.slug));
    let slug = baseSlug; let suffix = 2;
    while (existingSlugs.has(slug)) slug = `${baseSlug}-${suffix++}`;
    const path = `heroes/${randomUUID()}.${detected.ext}`;
    const { error: uploadError } = await supabase.storage.from("ocean-saga").upload(path, buffer, { contentType: detected.mime, upsert: false });
    if (uploadError) return { error: "Gagal mengunggah gambar hero." };
    const { data: image } = supabase.storage.from("ocean-saga").getPublicUrl(path);
    const { data: hero, error: insertError } = await supabase.from("heroes").insert({ ...parsed.data, slug, image_url: image.publicUrl }).select("id").single();
    if (insertError || !hero) { await supabase.storage.from("ocean-saga").remove([path]); return { error: "Hero gagal disimpan. Periksa migrasi database." }; }
    const { error: accountError } = await supabase.from("account_heroes").insert({ hero_id: hero.id, owned: false, rank: null, dupe_stock: 0 });
    if (accountError) { await supabase.from("heroes").delete().eq("id", hero.id); await supabase.storage.from("ocean-saga").remove([path]); return { error: "Data koleksi gagal disiapkan." }; }
    return { success: true };
  } catch { return { error: "Tidak dapat menyimpan hero. Pastikan sesi admin dan konfigurasi Supabase aktif." }; }
}

export async function updateAccountHeroAction(formData: FormData) {
  try {
    const supabase = await createAdminSupabaseClient();
    const heroId = String(formData.get("heroId") ?? "");
    const numberOrNull = (name: string) => String(formData.get(name) ?? "").trim() ? Number(formData.get(name)) : null;
    const owned = formData.get("owned") === "on";
    const parsed = accountHeroInputSchema.safeParse({ owned, rank: owned ? formData.get("rank") || null : null, level: numberOrNull("level"), power: numberOrNull("power"), dupeStock: owned ? Number(formData.get("dupeStock") || 0) : 0, priority: formData.get("priority") || null, notes: String(formData.get("notes") ?? "").trim() || null });
    if (!heroId || !parsed.success) return { error: "Data progres hero tidak valid." };
    const accountHeroUpdate = { hero_id: heroId, owned: parsed.data.owned, rank: parsed.data.rank, level: parsed.data.level, power: parsed.data.power, dupe_stock: parsed.data.dupeStock, priority: parsed.data.priority, ...(formData.has("notes") ? { notes: parsed.data.notes } : {}) };
    const { error } = await supabase.from("account_heroes").upsert(accountHeroUpdate, { onConflict: "hero_id" });
    if (error) return { error: "Progres hero gagal disimpan." };
    return { success: true };
  } catch { return { error: "Tidak dapat menyimpan progres hero." }; }
}

export async function updateHeroAction(formData: FormData) {
  try {
    const supabase = await createAdminSupabaseClient();
    const id = String(formData.get("heroId") ?? "");
    const parsed = heroInputSchema.safeParse({ name: formData.get("name"), faction: formData.get("faction"), role: String(formData.get("role") ?? "").trim() || null, releasedAt: String(formData.get("releasedAt") ?? "").trim() || null, releaseOrder: String(formData.get("releaseOrder") ?? "").trim() ? Number(formData.get("releaseOrder")) : null, externalReferenceUrl: String(formData.get("externalReferenceUrl") ?? "").trim() || null });
    if (!id || !parsed.success) return { error: "Data hero tidak valid." };
    const { data: currentHero, error: lookupError } = await supabase.from("heroes").select("image_url").eq("id", id).single();
    if (lookupError || !currentHero) return { error: "Hero tidak ditemukan." };

    const file = formData.get("image");
    let uploadedPath: string | null = null;
    let uploadedUrl: string | null = null;
    if (file instanceof File && file.size > 0) {
      if (file.size > 5 * 1024 * 1024) return { error: "Ukuran gambar maksimal 5 MB." };
      const buffer = Buffer.from(await file.arrayBuffer());
      const detected = await fileTypeFromBuffer(buffer);
      if (!detected || !allowedTypes.has(detected.mime)) return { error: "Format gambar harus JPEG, PNG, WebP, atau AVIF." };
      uploadedPath = `heroes/${randomUUID()}.${detected.ext}`;
      const { error: uploadError } = await supabase.storage.from("ocean-saga").upload(uploadedPath, buffer, { contentType: detected.mime, upsert: false });
      if (uploadError) return { error: "Gagal mengunggah gambar hero." };
      uploadedUrl = supabase.storage.from("ocean-saga").getPublicUrl(uploadedPath).data.publicUrl;
    }

    const { error } = await supabase.from("heroes").update({ name: parsed.data.name, faction: parsed.data.faction, ...(formData.has("externalReferenceUrl") ? { external_reference_url: parsed.data.externalReferenceUrl } : {}), ...(formData.has("releasedAt") ? { released_at: parsed.data.releasedAt } : {}), ...(formData.has("releaseOrder") ? { release_order: parsed.data.releaseOrder } : {}), ...(uploadedUrl ? { image_url: uploadedUrl } : {}) }).eq("id", id);
    if (error) {
      if (uploadedPath) await supabase.storage.from("ocean-saga").remove([uploadedPath]);
      return { error: "Perubahan hero gagal disimpan." };
    }
    if (uploadedUrl && currentHero.image_url) {
      const marker = "/storage/v1/object/public/ocean-saga/";
      const index = currentHero.image_url.indexOf(marker);
      if (index >= 0) await supabase.storage.from("ocean-saga").remove([decodeURIComponent(currentHero.image_url.slice(index + marker.length))]);
    }
    return { success: true };
  } catch { return { error: "Tidak dapat mengubah hero." }; }
}

export async function deleteHeroAction(formData: FormData) {
  try {
    const supabase = await createAdminSupabaseClient();
    const id = String(formData.get("heroId") ?? "");
    if (!id) return { error: "Hero tidak valid." };
    const { data: hero } = await supabase.from("heroes").select("image_url").eq("id", id).single();
    const { error } = await supabase.from("heroes").delete().eq("id", id);
    if (error) return { error: "Hero gagal dihapus." };
    const imageUrl = hero?.image_url;
    if (imageUrl) {
      const marker = "/storage/v1/object/public/ocean-saga/";
      const index = imageUrl.indexOf(marker);
      if (index >= 0) await supabase.storage.from("ocean-saga").remove([decodeURIComponent(imageUrl.slice(index + marker.length))]);
    }
    return { success: true };
  } catch { return { error: "Tidak dapat menghapus hero." }; }
}
