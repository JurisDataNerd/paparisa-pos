"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export async function updateProfileAction(data: { name: string; phone: string }) {
  try {
    const me = await requireUser();
    const name = data.name.trim();
    if (!name) return { error: "Nama wajib diisi." };
    await prisma.user.update({ where: { id: me.id }, data: { name, phone: data.phone.trim() || null } });
    revalidatePath("/", "layout");
    return { ok: true as const };
  } catch {
    return { error: "Gagal memperbarui profil." };
  }
}

export async function changePasswordAction(data: { currentPassword: string; newPassword: string }) {
  try {
    const me = await requireUser();
    if (data.newPassword.length < 6) return { error: "Kata sandi baru minimal 6 karakter." };
    const user = await prisma.user.findUnique({ where: { id: me.id } });
    if (!user || !bcrypt.compareSync(data.currentPassword, user.passwordHash)) return { error: "Kata sandi saat ini salah." };
    await prisma.user.update({ where: { id: me.id }, data: { passwordHash: bcrypt.hashSync(data.newPassword, 10) } });
    return { ok: true as const };
  } catch {
    return { error: "Gagal mengubah kata sandi." };
  }
}
