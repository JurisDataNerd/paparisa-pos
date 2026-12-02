"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { MGMT } from "@/lib/nav";

export async function saveCustomerAction(data: { id?: string; name: string; phone: string; email: string; points: number; notes: string }) {
  try {
    await requireUser();
    const name = data.name.trim();
    if (!name) return { error: "Nama pelanggan wajib diisi." };
    const payload = {
      name,
      phone: data.phone.trim() || null,
      email: data.email.trim() || null,
      points: Math.max(0, Math.round(Number(data.points) || 0)),
      notes: data.notes.trim() || null,
    };
    if (data.id) await prisma.customer.update({ where: { id: data.id }, data: payload });
    else await prisma.customer.create({ data: payload });
    revalidatePath("/", "layout");
    return { ok: true as const };
  } catch {
    return { error: "Nomor HP sudah terdaftar untuk pelanggan lain." };
  }
}

export async function deleteCustomerAction(id: string) {
  try {
    await requireUser(MGMT);
    await prisma.$transaction([
      prisma.order.updateMany({ where: { customerId: id }, data: { customerId: null } }),
      prisma.customer.delete({ where: { id } }),
    ]);
    revalidatePath("/", "layout");
    return { ok: true as const };
  } catch {
    return { error: "Gagal menghapus pelanggan." };
  }
}
