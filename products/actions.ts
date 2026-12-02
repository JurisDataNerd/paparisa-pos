"use server";

import { revalidatePath } from "next/cache";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { MGMT } from "@/lib/nav";

export async function saveProductAction(fd: FormData) {
  try {
    const user = await requireUser(MGMT);
    const id = String(fd.get("id") || "").trim() || undefined;
    const name = String(fd.get("name") || "").trim();
    const sku = String(fd.get("sku") || "").trim() || null;
    const description = String(fd.get("description") || "").trim() || null;
    const price = Math.round(Number(fd.get("price") || 0));
    const cost = Math.round(Number(fd.get("cost") || 0));
    const categoryId = String(fd.get("categoryId") || "");
    const stock = Math.max(0, Math.round(Number(fd.get("stock") || 0)));
    const lowStockThreshold = Math.max(0, Math.round(Number(fd.get("lowStockThreshold") || 10)));
    const trackStock = fd.get("trackStock") === "true";
    const isAvailable = fd.get("isAvailable") === "true";
    const hasOptions = fd.get("hasOptions") === "true";

    if (!name) return { error: "Nama produk wajib diisi." };
    if (!categoryId) return { error: "Kategori wajib dipilih." };
    if (price < 0) return { error: "Harga tidak valid." };

    let image: string | undefined;
    const file = fd.get("imageFile");
    if (file instanceof File && file.size > 0) {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
      const filename = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const dir = path.join(process.cwd(), "public", "uploads");
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, filename), Buffer.from(await file.arrayBuffer()));
      image = `/uploads/${filename}`;
    } else if (fd.get("removeImage") === "true") {
      image = "";
    }

    if (id) {
      const prev = await prisma.product.findUnique({ where: { id } });
      await prisma.product.update({
        where: { id },
        data: {
          name, sku, description, price, cost, categoryId, stock, lowStockThreshold, trackStock, isAvailable, hasOptions,
          ...(image !== undefined ? { image: image || null } : {}),
        },
      });
      if (prev && prev.stock !== stock) {
        await prisma.stockMovement.create({ data: { productId: id, type: "ADJUST", quantity: stock - prev.stock, note: "Ubah dari produk", userId: user.id } });
      }
    } else {
      const created = await prisma.product.create({
        data: { name, sku, description, price, cost, categoryId, stock, lowStockThreshold, trackStock, isAvailable, hasOptions, image: image || null },
      });
      if (stock > 0) {
        await prisma.stockMovement.create({ data: { productId: created.id, type: "IN", quantity: stock, note: "Stok awal produk", userId: user.id } });
      }
    }
    revalidatePath("/", "layout");
    return { ok: true as const };
  } catch {
    return { error: "Gagal menyimpan produk (pastikan SKU belum digunakan)." };
  }
}

export async function toggleProductAvailabilityAction(id: string, isAvailable: boolean) {
  try {
    await requireUser(MGMT);
    await prisma.product.update({ where: { id }, data: { isAvailable } });
    revalidatePath("/", "layout");
    return { ok: true as const };
  } catch {
    return { error: "Gagal memperbarui status produk." };
  }
}

export async function deleteProductAction(id: string) {
  try {
    await requireUser(MGMT);
    const used = await prisma.orderItem.count({ where: { productId: id } });
    if (used > 0) return { error: "Produk sudah pernah terjual. Nonaktifkan ketersediaannya saja." };
    await prisma.product.delete({ where: { id } });
    revalidatePath("/", "layout");
    return { ok: true as const };
  } catch {
    return { error: "Gagal menghapus produk." };
  }
}
