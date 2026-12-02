import { existsSync, writeFileSync } from "fs";
import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");

const dbPath = path.resolve(process.cwd(), process.env.SQLITE_SOURCE || "prisma/paparisa.db");
const outPath = path.resolve(process.cwd(), "prisma/supabase-migrate-all.sql");

function sqlStr(v: unknown): string {
  if (v === null || v === undefined) return "NULL";
  const s = String(v).replace(/'/g, "''");
  return `'${s}'`;
}

function sqlInt(v: unknown, fallback = 0): string {
  if (v === null || v === undefined) return "NULL";
  const n = Number(v);
  return Number.isFinite(n) ? String(Math.round(n)) : String(fallback);
}

function sqlBool(v: unknown, fallback = false): string {
  if (v === null || v === undefined) return fallback ? "true" : "false";
  if (typeof v === "boolean") return v ? "true" : "false";
  return Number(v) !== 0 ? "true" : "false";
}

function sqlTimestamp(v: unknown): string {
  if (v === null || v === undefined) return "CURRENT_TIMESTAMP";
  const d = typeof v === "number" ? new Date(v) : new Date(String(v));
  if (Number.isNaN(d.getTime())) return "CURRENT_TIMESTAMP";
  return `'${d.toISOString()}'::timestamptz`;
}

const DDL = `-- ============================================================================
-- Paparisa Bandrey POS — All-in-One Supabase PostgreSQL Migration Script
-- Jalankan langsung di Supabase Dashboard -> SQL Editor (sekali klik Run).
-- Aman dijalankan ulang (idempotent).
-- ============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS "public";

-- 1. Tables
CREATE TABLE IF NOT EXISTS "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'CASHIER',
    "phone" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Category" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT 'Coffee',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Product" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT,
    "description" TEXT,
    "price" INTEGER NOT NULL,
    "largePrice" INTEGER,
    "cost" INTEGER NOT NULL DEFAULT 0,
    "image" TEXT,
    "categoryId" TEXT NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "lowStockThreshold" INTEGER NOT NULL DEFAULT 10,
    "trackStock" BOOLEAN NOT NULL DEFAULT true,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "hasOptions" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Customer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "points" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Order" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "customerId" TEXT,
    "cashierId" TEXT NOT NULL,
    "orderType" TEXT NOT NULL DEFAULT 'DINE_IN',
    "subtotal" INTEGER NOT NULL,
    "discount" INTEGER NOT NULL DEFAULT 0,
    "tax" INTEGER NOT NULL DEFAULT 0,
    "service" INTEGER NOT NULL DEFAULT 0,
    "total" INTEGER NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "amountPaid" INTEGER NOT NULL,
    "change" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'PAID',
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "OrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "options" TEXT,
    "note" TEXT,
    "subtotal" INTEGER NOT NULL,
    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "StockMovement" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "note" TEXT,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Expense" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Setting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);

-- 2. Indexes
CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX IF NOT EXISTS "Category_name_key" ON "Category"("name");
CREATE UNIQUE INDEX IF NOT EXISTS "Category_slug_key" ON "Category"("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "Product_sku_key" ON "Product"("sku");
CREATE UNIQUE INDEX IF NOT EXISTS "Customer_phone_key" ON "Customer"("phone");
CREATE UNIQUE INDEX IF NOT EXISTS "Order_code_key" ON "Order"("code");
CREATE INDEX IF NOT EXISTS "Order_createdAt_idx" ON "Order"("createdAt");

-- 3. Foreign Keys (Idempotent)
DO $$ BEGIN
  ALTER TABLE "Product" ADD CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "Order" ADD CONSTRAINT "Order_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "Order" ADD CONSTRAINT "Order_cashierId_fkey" FOREIGN KEY ("cashierId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "Expense" ADD CONSTRAINT "Expense_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
`;

function main() {
  if (!existsSync(dbPath)) {
    throw new Error(`File SQLite tidak ditemukan: ${dbPath}`);
  }
  const sqlite = new DatabaseSync(dbPath, { open: true, readOnly: true });
  const lines: string[] = [DDL, "-- 4. Data Exported from SQLite (prisma/paparisa.db)"];

  const users = sqlite.prepare("SELECT * FROM User").all() as Record<string, unknown>[];
  if (users.length) {
    lines.push("-- Users");
    for (const u of users) {
      lines.push(
        `INSERT INTO "User" ("id", "name", "email", "passwordHash", "role", "phone", "active", "createdAt") VALUES (${sqlStr(u.id)}, ${sqlStr(u.name)}, ${sqlStr(u.email)}, ${sqlStr(u.passwordHash)}, ${sqlStr(u.role)}, ${sqlStr(u.phone)}, ${sqlBool(u.active, true)}, ${sqlTimestamp(u.createdAt)}) ON CONFLICT ("id") DO UPDATE SET "name" = EXCLUDED."name", "email" = EXCLUDED."email", "passwordHash" = EXCLUDED."passwordHash", "role" = EXCLUDED."role", "phone" = EXCLUDED."phone", "active" = EXCLUDED."active";`
      );
    }
  }

  const categories = sqlite.prepare("SELECT * FROM Category").all() as Record<string, unknown>[];
  if (categories.length) {
    lines.push("", "-- Categories");
    for (const c of categories) {
      lines.push(
        `INSERT INTO "Category" ("id", "name", "slug", "icon", "sortOrder", "createdAt") VALUES (${sqlStr(c.id)}, ${sqlStr(c.name)}, ${sqlStr(c.slug)}, ${sqlStr(c.icon)}, ${sqlInt(c.sortOrder, 0)}, ${sqlTimestamp(c.createdAt)}) ON CONFLICT ("id") DO UPDATE SET "name" = EXCLUDED."name", "slug" = EXCLUDED."slug", "icon" = EXCLUDED."icon", "sortOrder" = EXCLUDED."sortOrder";`
      );
    }
  }

  const products = sqlite.prepare("SELECT * FROM Product").all() as Record<string, unknown>[];
  if (products.length) {
    lines.push("", "-- Products");
    for (const p of products) {
      lines.push(
        `INSERT INTO "Product" ("id", "name", "sku", "description", "price", "largePrice", "cost", "image", "categoryId", "stock", "lowStockThreshold", "trackStock", "isAvailable", "hasOptions", "createdAt", "updatedAt") VALUES (${sqlStr(p.id)}, ${sqlStr(p.name)}, ${sqlStr(p.sku)}, ${sqlStr(p.description)}, ${sqlInt(p.price)}, ${p.largePrice != null ? sqlInt(p.largePrice) : "NULL"}, ${sqlInt(p.cost, 0)}, ${sqlStr(p.image)}, ${sqlStr(p.categoryId)}, ${sqlInt(p.stock, 0)}, ${sqlInt(p.lowStockThreshold, 10)}, ${sqlBool(p.trackStock, true)}, ${sqlBool(p.isAvailable, true)}, ${sqlBool(p.hasOptions, false)}, ${sqlTimestamp(p.createdAt)}, ${sqlTimestamp(p.updatedAt)}) ON CONFLICT ("id") DO UPDATE SET "name" = EXCLUDED."name", "sku" = EXCLUDED."sku", "description" = EXCLUDED."description", "price" = EXCLUDED."price", "largePrice" = EXCLUDED."largePrice", "cost" = EXCLUDED."cost", "image" = EXCLUDED."image", "categoryId" = EXCLUDED."categoryId", "stock" = EXCLUDED."stock", "lowStockThreshold" = EXCLUDED."lowStockThreshold", "trackStock" = EXCLUDED."trackStock", "isAvailable" = EXCLUDED."isAvailable", "hasOptions" = EXCLUDED."hasOptions", "updatedAt" = EXCLUDED."updatedAt";`
      );
    }
  }

  const customers = sqlite.prepare("SELECT * FROM Customer").all() as Record<string, unknown>[];
  if (customers.length) {
    lines.push("", "-- Customers");
    for (const c of customers) {
      lines.push(
        `INSERT INTO "Customer" ("id", "name", "phone", "email", "points", "notes", "createdAt") VALUES (${sqlStr(c.id)}, ${sqlStr(c.name)}, ${sqlStr(c.phone)}, ${sqlStr(c.email)}, ${sqlInt(c.points, 0)}, ${sqlStr(c.notes)}, ${sqlTimestamp(c.createdAt)}) ON CONFLICT ("id") DO UPDATE SET "name" = EXCLUDED."name", "phone" = EXCLUDED."phone", "email" = EXCLUDED."email", "points" = EXCLUDED."points", "notes" = EXCLUDED."notes";`
      );
    }
  }

  const orders = sqlite.prepare('SELECT * FROM "Order"').all() as Record<string, unknown>[];
  if (orders.length) {
    lines.push("", "-- Orders");
    for (const o of orders) {
      lines.push(
        `INSERT INTO "Order" ("id", "code", "customerId", "cashierId", "orderType", "subtotal", "discount", "tax", "service", "total", "paymentMethod", "amountPaid", "change", "status", "note", "createdAt") VALUES (${sqlStr(o.id)}, ${sqlStr(o.code)}, ${sqlStr(o.customerId)}, ${sqlStr(o.cashierId)}, ${sqlStr(o.orderType)}, ${sqlInt(o.subtotal)}, ${sqlInt(o.discount, 0)}, ${sqlInt(o.tax, 0)}, ${sqlInt(o.service, 0)}, ${sqlInt(o.total)}, ${sqlStr(o.paymentMethod)}, ${sqlInt(o.amountPaid)}, ${sqlInt(o.change, 0)}, ${sqlStr(o.status)}, ${sqlStr(o.note)}, ${sqlTimestamp(o.createdAt)}) ON CONFLICT ("id") DO NOTHING;`
      );
    }
  }

  const orderItems = sqlite.prepare("SELECT * FROM OrderItem").all() as Record<string, unknown>[];
  if (orderItems.length) {
    lines.push("", "-- OrderItems");
    for (const it of orderItems) {
      lines.push(
        `INSERT INTO "OrderItem" ("id", "orderId", "productId", "name", "price", "quantity", "options", "note", "subtotal") VALUES (${sqlStr(it.id)}, ${sqlStr(it.orderId)}, ${sqlStr(it.productId)}, ${sqlStr(it.name)}, ${sqlInt(it.price)}, ${sqlInt(it.quantity)}, ${sqlStr(it.options)}, ${sqlStr(it.note)}, ${sqlInt(it.subtotal)}) ON CONFLICT ("id") DO NOTHING;`
      );
    }
  }

  const movements = sqlite.prepare("SELECT * FROM StockMovement").all() as Record<string, unknown>[];
  if (movements.length) {
    lines.push("", "-- StockMovements");
    for (const m of movements) {
      lines.push(
        `INSERT INTO "StockMovement" ("id", "productId", "type", "quantity", "note", "userId", "createdAt") VALUES (${sqlStr(m.id)}, ${sqlStr(m.productId)}, ${sqlStr(m.type)}, ${sqlInt(m.quantity)}, ${sqlStr(m.note)}, ${sqlStr(m.userId)}, ${sqlTimestamp(m.createdAt)}) ON CONFLICT ("id") DO NOTHING;`
      );
    }
  }

  const expenses = sqlite.prepare("SELECT * FROM Expense").all() as Record<string, unknown>[];
  if (expenses.length) {
    lines.push("", "-- Expenses");
    for (const ex of expenses) {
      lines.push(
        `INSERT INTO "Expense" ("id", "title", "category", "amount", "date", "note", "userId", "createdAt") VALUES (${sqlStr(ex.id)}, ${sqlStr(ex.title)}, ${sqlStr(ex.category)}, ${sqlInt(ex.amount)}, ${sqlTimestamp(ex.date)}, ${sqlStr(ex.note)}, ${sqlStr(ex.userId)}, ${sqlTimestamp(ex.createdAt)}) ON CONFLICT ("id") DO NOTHING;`
      );
    }
  }

  const settings = sqlite.prepare("SELECT * FROM Setting").all() as Record<string, unknown>[];
  if (settings.length) {
    lines.push("", "-- Settings");
    for (const st of settings) {
      lines.push(
        `INSERT INTO "Setting" ("key", "value") VALUES (${sqlStr(st.key)}, ${sqlStr(st.value)}) ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value";`
      );
    }
  }

  lines.push(
    "",
    "-- 5. Storage Bucket Publik (untuk foto produk & QRIS)",
    "DO $$ BEGIN",
    "  INSERT INTO storage.buckets (id, name, public) VALUES ('paparisa-media', 'paparisa-media', true) ON CONFLICT (id) DO NOTHING;",
    "EXCEPTION WHEN undefined_table OR insufficient_privilege THEN NULL; END $$;",
    "",
    "COMMIT;",
    ""
  );

  sqlite.close();
  writeFileSync(outPath, lines.join("\n"), "utf8");
  console.log(
    `✔ Generated ${outPath} (${users.length} users, ${categories.length} categories, ${products.length} products, ${customers.length} customers, ${orders.length} orders, ${movements.length} stock movements, ${settings.length} settings)`
  );
}

main();
