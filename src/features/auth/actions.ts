"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAdminSession, destroyAdminSession } from "@/features/auth/session";
import { getServerEnv } from "@/lib/env";
import { adminPasswordSchema } from "@/lib/validation/domain";

export type AuthActionState = { status: "idle" | "error"; message: string };

export async function signInAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const parsed = adminPasswordSchema.safeParse(formData.get("password"));
  if (!parsed.success) return { status: "error", message: "Masukkan password admin." };

  try {
    const { ADMIN_PASSWORD_HASH } = getServerEnv();
    const isValid = await bcrypt.compare(parsed.data, ADMIN_PASSWORD_HASH);
    if (!isValid) return { status: "error", message: "Password admin tidak valid." };
    await createAdminSession();
  } catch (error) {
    console.error("Admin sign-in is unavailable because server configuration is invalid.", error instanceof Error ? error.name : "UnknownError");
    return { status: "error", message: "Admin mode belum dikonfigurasi di server." };
  }

  revalidatePath("/");
  redirect("/");
}

export async function signOutAction(): Promise<void> {
  await destroyAdminSession();
  revalidatePath("/");
}
