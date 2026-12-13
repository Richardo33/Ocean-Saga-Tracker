"use server";

import { randomUUID } from "node:crypto";
import { fileTypeFromBuffer } from "file-type";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/clients";

const imageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const fruitSchema = z.object({ name: z.string().trim().min(1).max(120), rarity: z.string().trim().min(1).max(40), level: z.number().int().nonnegative().nullable(), star: z.number().int().min(0).max(32767).nullable() });
const petSchema = z.object({ name: z.string().trim().min(1).max(120), rarity: z.string().trim().max(80).nullable(), level: z.number().int().nonnegative().nullable(), rank: z.string().trim().max(32).nullable() });
const shipSchema = z.object({ name: z.string().trim().min(1).max(120), level: z.number().int().nonnegative().nullable(), rank: z.string().trim().max(32).nullable() });
type ItemTable = "devil_fruits" | "pets" | "ships";

function numberValue(form: FormData, key: string, max?: number) {
  const value = String(form.get(key) ?? "").trim();
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || (max !== undefined && parsed > max)) return Number.NaN;
  return parsed;
}

async function uploadImage(form: FormData, prefix: string) {
  const file = form.get("image");
  if (!(file instanceof File) || !file.size) return { path: null, url: null, error: null };
  if (file.size > 5 * 1024 * 1024) return { path: null, url: null, error: "Ukuran gambar maksimal 5 MB." };
  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = await fileTypeFromBuffer(buffer);
  if (!detected || !imageTypes.has(detected.mime)) return { path: null, url: null, error: "Format gambar harus JPEG, PNG, WebP, atau AVIF." };
  const path = `${prefix}/${randomUUID()}.${detected.ext}`;
  const supabase = await createAdminSupabaseClient();
  const { error } = await supabase.storage.from("ocean-saga").upload(path, buffer, { contentType: detected.mime, upsert: false });
  if (error) return { path: null, url: null, error: "Gagal mengunggah gambar." };
  return { path, url: supabase.storage.from("ocean-saga").getPublicUrl(path).data.publicUrl, error: null };
}

function storagePath(url: string | null) {
  const marker = "/storage/v1/object/public/ocean-saga/";
  const index = url?.indexOf(marker) ?? -1;
  return index < 0 ? null : decodeURIComponent(url!.slice(index + marker.length));
}

async function saveItem(table: ItemTable, form: FormData) {
  try {
    const id = String(form.get("id") ?? "").trim();
    const name = form.get("name");
    const level = numberValue(form, "level");
    if (Number.isNaN(level)) return { ok: false as const, message: "Level harus berupa angka nol atau lebih." };
    const supabase = await createAdminSupabaseClient();
    const image = await uploadImage(form, table === "pets" ? "pets" : table === "ships" ? "ships" : "devil-fruits");
    if (image.error) return { ok: false as const, message: image.error };

    let values: Record<string, unknown>;
    if (table === "devil_fruits") {
      const star = numberValue(form, "star", 32767);
      if (Number.isNaN(star)) { if (image.path) await supabase.storage.from("ocean-saga").remove([image.path]); return { ok: false as const, message: "Bintang harus berupa angka nol atau lebih." }; }
      const parsed = fruitSchema.safeParse({ name, rarity: form.get("rarity"), level, star });
      if (!parsed.success) { if (image.path) await supabase.storage.from("ocean-saga").remove([image.path]); return { ok: false as const, message: "Periksa nama, rarity, level, dan bintang Devil Fruit." }; }
      values = { ...parsed.data, ...(image.url ? { image_url: image.url } : {}) };
    } else if (table === "pets") {
      const rawRarity = String(form.get("rarity") ?? "").trim();
      const rawRank = String(form.get("rank") ?? "").trim();
      const parsed = petSchema.safeParse({ name, rarity: rawRarity || null, level, rank: rawRank || null });
      if (!parsed.success) { if (image.path) await supabase.storage.from("ocean-saga").remove([image.path]); return { ok: false as const, message: "Periksa nama, rarity, level, dan rank Pet." }; }
      values = { ...parsed.data, ...(image.url ? { image_url: image.url } : {}) };
    } else {
      const rawRank = String(form.get("rank") ?? "").trim();
      const parsed = shipSchema.safeParse({ name, level, rank: rawRank || null });
      if (!parsed.success) { if (image.path) await supabase.storage.from("ocean-saga").remove([image.path]); return { ok: false as const, message: "Periksa nama, level, dan rank Ship." }; }
      values = { ...parsed.data, ...(image.url ? { image_url: image.url } : {}) };
    }

    if (id) {
      const { data: current } = await supabase.from(table).select("image_url").eq("id", id).maybeSingle();
      if (!current) { if (image.path) await supabase.storage.from("ocean-saga").remove([image.path]); return { ok: false as const, message: "Data tidak ditemukan." }; }
      const { error } = await supabase.from(table).update(values).eq("id", id);
      if (error) { if (image.path) await supabase.storage.from("ocean-saga").remove([image.path]); return { ok: false as const, message: "Perubahan gagal disimpan. Periksa kemungkinan nama duplikat." }; }
      const oldPath = image.url ? storagePath(current.image_url) : null;
      if (oldPath) await supabase.storage.from("ocean-saga").remove([oldPath]);
    } else {
      const { error } = await supabase.from(table).insert(values);
      if (error) { if (image.path) await supabase.storage.from("ocean-saga").remove([image.path]); return { ok: false as const, message: "Data gagal ditambahkan. Periksa kemungkinan nama duplikat." }; }
    }
    return { ok: true as const, message: id ? "Perubahan berhasil disimpan." : "Data berhasil ditambahkan." };
  } catch { return { ok: false as const, message: "Tidak dapat menyimpan data. Pastikan sesi admin aktif." }; }
}

export async function saveDevilFruitAction(form: FormData) { return saveItem("devil_fruits", form); }
export async function savePetAction(form: FormData) { return saveItem("pets", form); }
export async function saveShipAction(form: FormData) { return saveItem("ships", form); }

async function deleteItem(table: ItemTable, form: FormData) {
  try {
    const id = String(form.get("id") ?? "").trim();
    if (!id) return { ok: false as const, message: "Data tidak valid." };
    const supabase = await createAdminSupabaseClient();
    const { data: current, error: lookupError } = await supabase.from(table).select("image_url").eq("id", id).maybeSingle();
    if (lookupError || !current) return { ok: false as const, message: "Data tidak ditemukan." };
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) return { ok: false as const, message: "Data gagal dihapus." };
    const path = storagePath(current.image_url);
    if (path) await supabase.storage.from("ocean-saga").remove([path]);
    return { ok: true as const, message: "Data berhasil dihapus." };
  } catch { return { ok: false as const, message: "Tidak dapat menghapus data. Pastikan sesi admin aktif." }; }
}

export async function deleteDevilFruitAction(form: FormData) { return deleteItem("devil_fruits", form); }
export async function deletePetAction(form: FormData) { return deleteItem("pets", form); }
export async function deleteShipAction(form: FormData) { return deleteItem("ships", form); }
