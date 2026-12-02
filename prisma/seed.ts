import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { existsSync } from "fs";

const prisma = new PrismaClient();

// Deterministic pseudo-random so seeds are reproducible
let s = 42;
const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
const between = (a: number, b: number) => Math.floor(rand() * (b - a + 1)) + a;

const categories = [
  { name: "Coffee", slug: "coffee", icon: "Coffee", sortOrder: 1 },
  { name: "Non-Coffee", slug: "non-coffee", icon: "Milk", sortOrder: 2 },
  { name: "Signature", slug: "signature", icon: "Sparkles", sortOrder: 3 },
  { name: "Tea", slug: "tea", icon: "Leaf", sortOrder: 4 },
  { name: "Food", slug: "food", icon: "UtensilsCrossed", sortOrder: 5 },
  { name: "Snacks", slug: "snacks", icon: "Cookie", sortOrder: 6 },
];

const products = [
  { name: "Espresso", cat: "coffee", price: 18000, cost: 6000, img: "espresso", desc: "Double shot arabika Banda Neira, pekat dan bold.", opt: true },
  { name: "Americano", cat: "coffee", price: 22000, cost: 7000, img: "americano", desc: "Espresso dengan air panas, bersih dan ringan.", opt: true },
  { name: "Cappuccino", cat: "coffee", price: 28000, cost: 9000, img: "cappuccino", desc: "Espresso, susu steamed, dan foam lembut.", opt: true },
  { name: "Caffè Latte", cat: "coffee", price: 28000, cost: 9000, img: "caffe-latte", desc: "Espresso dengan susu segar yang creamy.", opt: true },
  { name: "Kopi Susu Gula Aren", cat: "coffee", price: 25000, cost: 8000, img: "kopi-susu-gula-aren", desc: "Kopi susu dengan gula aren asli Maluku.", opt: true },
  { name: "Pala Latte", cat: "signature", price: 35000, cost: 11000, img: "pala-latte", desc: "Latte dengan sirup pala khas Banda Neira.", opt: true },
  { name: "Banda Cold Brew", cat: "signature", price: 32000, cost: 10000, img: "banda-cold-brew", desc: "Cold brew 18 jam dengan sentuhan jeruk.", opt: true },
  { name: "Matcha Latte", cat: "non-coffee", price: 30000, cost: 10000, img: "matcha-latte", desc: "Matcha Jepang premium dengan susu segar.", opt: true },
  { name: "Chocolate", cat: "non-coffee", price: 27000, cost: 8000, img: "chocolate", desc: "Cokelat pekat dengan whipped cream.", opt: true },
  { name: "Red Velvet Latte", cat: "non-coffee", price: 28000, cost: 8500, img: "red-velvet", desc: "Red velvet lembut dengan susu creamy.", opt: true },
  { name: "Teh Pala", cat: "tea", price: 20000, cost: 5000, img: "teh-pala", desc: "Teh hangat dengan rempah pala dan kayu manis.", opt: true },
  { name: "Lemon Tea", cat: "tea", price: 18000, cost: 4500, img: "lemon-tea", desc: "Teh segar dengan perasan lemon.", opt: true },
  { name: "Nasi Goreng Paparisa", cat: "food", price: 38000, cost: 14000, img: "nasi-goreng", desc: "Nasi goreng rempah dengan telur mata sapi.", opt: false },
  { name: "Roti Bakar", cat: "food", price: 24000, cost: 8000, img: "roti-bakar", desc: "Roti bakar cokelat keju.", opt: false },
  { name: "Pisang Goreng", cat: "snacks", price: 20000, cost: 6000, img: "pisang-goreng", desc: "Pisang goreng renyah dengan sambal roa.", opt: false },
  { name: "Butter Croissant", cat: "snacks", price: 22000, cost: 9000, img: "croissant", desc: "Croissant mentega yang flaky.", opt: false },
];

async function main() {
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.user.deleteMany();
  await prisma.setting.deleteMany();

  const hash = (p: string) => bcrypt.hashSync(p, 10);
  const admin = await prisma.user.create({ data: { name: "Admin Paparisa", email: "admin@paparisa.id", passwordHash: hash("admin123"), role: "ADMIN", phone: "081234500001" } });
  const manager = await prisma.user.create({ data: { name: "Rizal Baadilla", email: "manager@paparisa.id", passwordHash: hash("manager123"), role: "MANAGER", phone: "081234500002" } });
  const kasir1 = await prisma.user.create({ data: { name: "Nadia Lewerissa", email: "kasir@paparisa.id", passwordHash: hash("kasir123"), role: "CASHIER", phone: "081234500003" } });
  const kasir2 = await prisma.user.create({ data: { name: "Fikri Kaplale", email: "fikri@paparisa.id", passwordHash: hash("kasir123"), role: "BARISTA", phone: "081234500004" } });
  const cashiers = [admin, kasir1, kasir1, kasir2, manager];

  const catMap: Record<string, string> = {};
  for (const c of categories) catMap[c.slug] = (await prisma.category.create({ data: c })).id;

  const prodRecords = [];
  for (const [i, p] of products.entries()) {
    const stock = p.name === "Butter Croissant" ? 4 : p.name === "Banda Cold Brew" ? 6 : between(25, 120);
    prodRecords.push(
      await prisma.product.create({
        data: {
          name: p.name,
          sku: `PPR-${String(i + 1).padStart(3, "0")}`,
          description: p.desc,
          price: p.price,
          cost: p.cost,
          image: existsSync(`public/products/${p.img}.jpg`) ? `/products/${p.img}.jpg` : null,
          categoryId: catMap[p.cat],
          stock,
          lowStockThreshold: 10,
          isAvailable: true,
          hasOptions: p.opt,
        },
      })
    );
  }
  // One unavailable item to demonstrate state
  await prisma.product.create({
    data: { name: "Kue Lapis Banda", sku: "PPR-017", description: "Kue lapis rempah khas Banda (musiman).", price: 18000, cost: 7000, categoryId: catMap["snacks"], stock: 0, isAvailable: false },
  });

  // Tidak mengisi data pelanggan/transaksi dummy agar database siap operasional.
  const settings: Record<string, string> = {
    storeName: "Paparisa Coffee",
    address: "Jl. Pelabuhan, Banda Neira, Maluku Tengah, Maluku",
    phone: "0910-21234",
    taxRate: "10",
    serviceRate: "0",
    receiptFooter: "Terima kasih telah berkunjung ke Paparisa Coffee — Banda Neira 🌿",
  };
  for (const [key, value] of Object.entries(settings)) await prisma.setting.create({ data: { key, value } });

  for (const p of prodRecords)
    await prisma.stockMovement.create({ data: { productId: p.id, type: "IN", quantity: p.stock, note: "Stok awal", userId: admin.id } });

  console.log("Seed selesai ✔ (tanpa transaksi dummy)  Login: admin@paparisa.id / admin123");
}

main().finally(() => prisma.$disconnect());
