"use server";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { MGMT } from "@/lib/nav";

export type ActionResult = { ok: true } | { error: string };

export type CategoryInput = { name: string; icon: string; sortOrder: number };

const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "kategori";

function fail(e: unknown, fallback: string, uniqueMsg?: string): { error: string } {
  unstable_rethrow(e);
  const code = typeof e === "object" && e !== null && "code" in e ? (e as { code?: string }).code : undefined;
  if (code === "P2002" && uniqueMsg) return { error: uniqueMsg };
  if (code === "P2025") return { error: "Data tidak ditemukan." };
  if (e instanceof Error && e.message.startsWith("Anda tidak memiliki akses")) return { error: e.message };
  return { error: fallback };
}

function validate(input: CategoryInput): string | null {
  if (!input.name?.trim()) return "Nama kategori wajib diisi.";
  if (input.name.trim().length > 50) return "Nama kategori maksimal 50 karakter.";
  if (!Number.isFinite(input.sortOrder)) return "Urutan tidak valid.";
  return null;
}

async function uniqueSlug(name: string, excludeId?: string) {
  const base = slugify(name);
  let slug = base;
  for (let i = 2; i < 100; i++) {
    const existing = await prisma.category.findUnique({ where: { slug } });
    if (!existing || existing.id === excludeId) return slug;
    slug = `${base}-${i}`;
  }
  return `${base}-${Date.now()}`;
}

export async function createCategory(input: CategoryInput): Promise<ActionResult> {
  try {
    await requireUser(MGMT);
    const err = validate(input);
    if (err) return { error: err };
    const name = input.name.trim();
    await prisma.category.create({
      data: { name, slug: await uniqueSlug(name), icon: input.icon || "Coffee", sortOrder: Math.round(input.sortOrder) },
    });
  } catch (e) {
    return fail(e, "Gagal menyimpan kategori.", "Nama kategori sudah digunakan.");
  }
  revalidatePath("/categories");
  revalidatePath("/products");
  revalidatePath("/pos");
  return { ok: true };
}

export async function updateCategory(id: string, input: CategoryInput): Promise<ActionResult> {
  try {
    await requireUser(MGMT);
    const err = validate(input);
    if (err) return { error: err };
    const name = input.name.trim();
    await prisma.category.update({
      where: { id },
      data: { name, slug: await uniqueSlug(name, id), icon: input.icon || "Coffee", sortOrder: Math.round(input.sortOrder) },
    });
  } catch (e) {
    return fail(e, "Gagal memperbarui kategori.", "Nama kategori sudah digunakan.");
  }
  revalidatePath("/categories");
  revalidatePath("/products");
  revalidatePath("/pos");
  return { ok: true };
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  try {
    await requireUser(MGMT);
    const count = await prisma.product.count({ where: { categoryId: id } });
    if (count > 0) return { error: `Kategori masih memiliki ${count} produk. Pindahkan atau hapus produk terlebih dahulu.` };
    await prisma.category.delete({ where: { id } });
  } catch (e) {
    return fail(e, "Gagal menghapus kategori.");
  }
  revalidatePath("/categories");
  revalidatePath("/products");
  revalidatePath("/pos");
  return { ok: true };
}
