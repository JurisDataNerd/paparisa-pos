"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { MGMT } from "@/lib/nav";
import { saveUploadedImage } from "@/lib/storage";

export async function saveProductAction(fd: FormData) {
  try {
    const user = await requireUser(MGMT);
    const id = String(fd.get("id") || "").trim() || undefined;
    const name = String(fd.get("name") || "").trim();
    const sku = String(fd.get("sku") || "").trim() || null;
    const description = String(fd.get("description") || "").trim() || null;
    const price = Math.round(Number(fd.get("price") || 0));
    const rawLarge = String(fd.get("largePrice") || "").trim();
    const hasOptions = fd.get("hasOptions") === "true";
    const largePrice = hasOptions && rawLarge !== "" ? Math.max(price, Math.round(Number(rawLarge))) : null;
    const cost = Math.round(Number(fd.get("cost") || 0));
    const categoryId = String(fd.get("categoryId") || "");
    const stock = Math.max(0, Math.round(Number(fd.get("stock") || 0)));
    const lowStockThreshold = Math.max(0, Math.round(Number(fd.get("lowStockThreshold") || 10)));
    const trackStock = fd.get("trackStock") === "true";
    const isAvailable = fd.get("isAvailable") === "true";

    if (!name) return { error: "Nama produk wajib diisi." };
    if (!categoryId) return { error: "Kategori wajib dipilih." };
    if (price < 0) return { error: "Harga tidak valid." };

    let image: string | undefined;
    const file = fd.get("imageFile");
    if (file instanceof File && file.size > 0) {
      image = await saveUploadedImage(file, "prod");
    } else if (fd.get("removeImage") === "true") {
      image = "";
    }

    if (id) {
      const prev = await prisma.product.findUnique({ where: { id } });
      await prisma.product.update({
        where: { id },
        data: {
          name, sku, description, price, largePrice, cost, categoryId, stock, lowStockThreshold, trackStock, isAvailable, hasOptions,
          ...(image !== undefined ? { image: image || null } : {}),
        },
      });
      if (prev && prev.stock !== stock) {
        await prisma.stockMovement.create({ data: { productId: id, type: "ADJUST", quantity: stock - prev.stock, note: "Ubah dari produk", userId: user.id } });
      }
    } else {
      const created = await prisma.product.create({
        data: { name, sku, description, price, largePrice, cost, categoryId, stock, lowStockThreshold, trackStock, isAvailable, hasOptions, image: image || null },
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
