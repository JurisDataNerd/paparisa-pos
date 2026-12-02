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
    const code = typeof err === "object" && err && "code" in err ? String((err as { code?: unknown }).code) : "";
    const msg = err instanceof Error ? err.message : "";
    const hint =
      code === "P1000"
        ? " (P1000: username/password salah atau karakter @ belum di-encode jadi %40)"
        : code === "P1001"
          ? " (P1001: host DB tidak terjangkau — di Vercel wajib pakai URL Pooler port 6543)"
          : msg.includes("Environment variable not found")
            ? " (DATABASE_URL belum diset di Environment Variables)"
            : code
              ? ` (${code})`
              : "";
    return { error: `Koneksi ke database gagal.${hint} Periksa DATABASE_URL / Pooler Supabase di server.` };
  }
  redirect(target);
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
