"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { MGMT } from "@/lib/nav";
import { parseWitDay } from "@/lib/format";

export async function saveExpenseAction(data: { id?: string; title: string; category: string; amount: number; date: string; note: string }) {
  try {
    const user = await requireUser(MGMT);
    const title = data.title.trim();
    const amount = Math.round(Number(data.amount) || 0);
    if (!title) return { error: "Judul pengeluaran wajib diisi." };
    if (amount <= 0) return { error: "Nominal harus lebih dari 0." };
    const date = new Date(parseWitDay(data.date).getTime() + 12 * 3600 * 1000);
    const payload = { title, category: data.category || "Lainnya", amount, date, note: data.note.trim() || null };
    if (data.id) await prisma.expense.update({ where: { id: data.id }, data: payload });
    else await prisma.expense.create({ data: { ...payload, userId: user.id } });
    revalidatePath("/", "layout");
    return { ok: true as const };
  } catch {
    return { error: "Gagal menyimpan pengeluaran." };
  }
}

export async function deleteExpenseAction(id: string) {
  try {
    await requireUser(MGMT);
    await prisma.expense.delete({ where: { id } });
    revalidatePath("/", "layout");
    return { ok: true as const };
  } catch {
    return { error: "Gagal menghapus pengeluaran." };
  }
}
