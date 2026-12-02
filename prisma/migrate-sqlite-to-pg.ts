import { PrismaClient } from "@prisma/client";
import { existsSync } from "fs";
import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");

const prisma = new PrismaClient();
const dbPath = path.resolve(process.cwd(), process.env.SQLITE_SOURCE || "prisma/paparisa.db");

function toDate(v: unknown): Date {
  if (v instanceof Date) return v;
  if (typeof v === "number") return new Date(v);
  if (typeof v === "string") return new Date(v);
  return new Date();
}

function toBool(v: unknown, fallback = false): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  return fallback;
}

async function main() {
  if (!existsSync(dbPath)) {
    throw new Error(`File SQLite sumber tidak ditemukan di: ${dbPath}`);
  }
  const dbUrl = process.env.DATABASE_URL || "";
  if (!dbUrl.startsWith("postgres")) {
    throw new Error("DATABASE_URL harus mengarah ke PostgreSQL Supabase sebelum menjalankan migrasi ini.");
  }

  const sqlite = new DatabaseSync(dbPath, { open: true, readOnly: true });
  console.log(`Membaca data SQLite dari ${dbPath}...`);

  const users = sqlite.prepare("SELECT * FROM User").all() as Record<string, unknown>[];
  for (const u of users) {
    await prisma.user.upsert({
      where: { id: String(u.id) },
      update: {
        name: String(u.name), email: String(u.email), passwordHash: String(u.passwordHash),
        role: String(u.role), phone: u.phone ? String(u.phone) : null, active: toBool(u.active, true),
      },
      create: {
        id: String(u.id), name: String(u.name), email: String(u.email), passwordHash: String(u.passwordHash),
        role: String(u.role), phone: u.phone ? String(u.phone) : null, active: toBool(u.active, true),
        createdAt: toDate(u.createdAt),
      },
    });
  }
  console.log(`✔ Users: ${users.length}`);

  const categories = sqlite.prepare("SELECT * FROM Category").all() as Record<string, unknown>[];
  for (const c of categories) {
    await prisma.category.upsert({
      where: { id: String(c.id) },
      update: { name: String(c.name), slug: String(c.slug), icon: String(c.icon), sortOrder: Number(c.sortOrder ?? 0) },
      create: {
        id: String(c.id), name: String(c.name), slug: String(c.slug), icon: String(c.icon),
        sortOrder: Number(c.sortOrder ?? 0), createdAt: toDate(c.createdAt),
      },
    });
  }
  console.log(`✔ Categories: ${categories.length}`);

  const products = sqlite.prepare("SELECT * FROM Product").all() as Record<string, unknown>[];
  for (const p of products) {
    await prisma.product.upsert({
      where: { id: String(p.id) },
      update: {
        name: String(p.name), sku: p.sku ? String(p.sku) : null, description: p.description ? String(p.description) : null,
        price: Number(p.price), largePrice: p.largePrice != null ? Number(p.largePrice) : null, cost: Number(p.cost ?? 0),
        image: p.image ? String(p.image) : null, categoryId: String(p.categoryId), stock: Number(p.stock ?? 0),
        lowStockThreshold: Number(p.lowStockThreshold ?? 10), trackStock: toBool(p.trackStock, true),
        isAvailable: toBool(p.isAvailable, true), hasOptions: toBool(p.hasOptions, false),
      },
      create: {
        id: String(p.id), name: String(p.name), sku: p.sku ? String(p.sku) : null, description: p.description ? String(p.description) : null,
        price: Number(p.price), largePrice: p.largePrice != null ? Number(p.largePrice) : null, cost: Number(p.cost ?? 0),
        image: p.image ? String(p.image) : null, categoryId: String(p.categoryId), stock: Number(p.stock ?? 0),
        lowStockThreshold: Number(p.lowStockThreshold ?? 10), trackStock: toBool(p.trackStock, true),
        isAvailable: toBool(p.isAvailable, true), hasOptions: toBool(p.hasOptions, false),
        createdAt: toDate(p.createdAt),
      },
    });
  }
  console.log(`✔ Products: ${products.length}`);

  const customers = sqlite.prepare("SELECT * FROM Customer").all() as Record<string, unknown>[];
  for (const c of customers) {
    await prisma.customer.upsert({
      where: { id: String(c.id) },
      update: {
        name: String(c.name), phone: c.phone ? String(c.phone) : null, email: c.email ? String(c.email) : null,
        points: Number(c.points ?? 0), notes: c.notes ? String(c.notes) : null,
      },
      create: {
        id: String(c.id), name: String(c.name), phone: c.phone ? String(c.phone) : null, email: c.email ? String(c.email) : null,
        points: Number(c.points ?? 0), notes: c.notes ? String(c.notes) : null, createdAt: toDate(c.createdAt),
      },
    });
  }
  console.log(`✔ Customers: ${customers.length}`);

  const orders = sqlite.prepare('SELECT * FROM "Order"').all() as Record<string, unknown>[];
  for (const o of orders) {
    await prisma.order.upsert({
      where: { id: String(o.id) },
      update: { status: String(o.status), note: o.note ? String(o.note) : null },
      create: {
        id: String(o.id), code: String(o.code), customerId: o.customerId ? String(o.customerId) : null,
        cashierId: String(o.cashierId), orderType: String(o.orderType), subtotal: Number(o.subtotal),
        discount: Number(o.discount ?? 0), tax: Number(o.tax ?? 0), service: Number(o.service ?? 0),
        total: Number(o.total), paymentMethod: String(o.paymentMethod), amountPaid: Number(o.amountPaid),
        change: Number(o.change ?? 0), status: String(o.status), note: o.note ? String(o.note) : null,
        createdAt: toDate(o.createdAt),
      },
    });
  }
  console.log(`✔ Orders: ${orders.length}`);

  const orderItems = sqlite.prepare("SELECT * FROM OrderItem").all() as Record<string, unknown>[];
  for (const it of orderItems) {
    await prisma.orderItem.upsert({
      where: { id: String(it.id) },
      update: {},
      create: {
        id: String(it.id), orderId: String(it.orderId), productId: String(it.productId),
        name: String(it.name), price: Number(it.price), quantity: Number(it.quantity),
        options: it.options ? String(it.options) : null, note: it.note ? String(it.note) : null,
        subtotal: Number(it.subtotal),
      },
    });
  }
  console.log(`✔ OrderItems: ${orderItems.length}`);

  const movements = sqlite.prepare("SELECT * FROM StockMovement").all() as Record<string, unknown>[];
  for (const m of movements) {
    await prisma.stockMovement.upsert({
      where: { id: String(m.id) },
      update: {},
      create: {
        id: String(m.id), productId: String(m.productId), type: String(m.type),
        quantity: Number(m.quantity), note: m.note ? String(m.note) : null,
        userId: m.userId ? String(m.userId) : null, createdAt: toDate(m.createdAt),
      },
    });
  }
  console.log(`✔ StockMovements: ${movements.length}`);

  const expenses = sqlite.prepare("SELECT * FROM Expense").all() as Record<string, unknown>[];
  for (const ex of expenses) {
    await prisma.expense.upsert({
      where: { id: String(ex.id) },
      update: {},
      create: {
        id: String(ex.id), title: String(ex.title), category: String(ex.category),
        amount: Number(ex.amount), date: toDate(ex.date), note: ex.note ? String(ex.note) : null,
        userId: ex.userId ? String(ex.userId) : null, createdAt: toDate(ex.createdAt),
      },
    });
  }
  console.log(`✔ Expenses: ${expenses.length}`);

  const settings = sqlite.prepare("SELECT * FROM Setting").all() as Record<string, unknown>[];
  for (const st of settings) {
    await prisma.setting.upsert({
      where: { key: String(st.key) },
      update: { value: String(st.value) },
      create: { key: String(st.key), value: String(st.value) },
    });
  }
  console.log(`✔ Settings: ${settings.length}`);

  sqlite.close();
  console.log("Migrasi SQLite -> Supabase PostgreSQL selesai ✔");
}

main()
  .catch((e) => {
    console.error("Migrasi gagal:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
