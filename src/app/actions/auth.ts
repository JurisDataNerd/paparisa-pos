"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createSession, destroySession } from "@/lib/auth";

export async function loginAction(_: unknown, fd: FormData) {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "");
  if (!email || !password) return { error: "Email dan kata sandi wajib diisi." };

  let target = "/dashboard";
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) {
      return { error: "Email atau kata sandi salah." };
    }
    await createSession(user.id);
    target = user.role === "CASHIER" || user.role === "BARISTA" ? "/pos" : "/dashboard";
  } catch (err) {
    console.error("Login error:", err);
    return { error: "Koneksi ke database gagal. Periksa DATABASE_URL / Pooler Supabase di server." };
  }
  redirect(target);
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
