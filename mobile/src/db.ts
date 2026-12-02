import * as SQLite from "expo-sqlite";

export type LocalCategory = {
  id: string;
  name: string;
  slug: string;
  icon: string;
  sortOrder: number;
};

export type LocalProduct = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  largePrice?: number | null;
  image: string | null;
  categoryId: string;
  stock: number;
  trackStock: boolean;
  isAvailable: boolean;
  hasOptions: boolean;
};

export type LocalSettings = {
  storeName: string;
  address: string;
  phone: string;
  taxRate: number;
  serviceRate: number;
  defaultDiscountRate: number;
  maxDiscountRate: number;
  receiptFooter: string;
  payCash: boolean;
  payQris: boolean;
  payDebit: boolean;
  payTransfer: boolean;
  qrisMerchantName: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
};

export type LocalOrderItem = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  options: string | null;
  note: string | null;
  subtotal: number;
};

export type LocalOrder = {
  code: string;
  cashierName: string;
  guestName?: string | null;
  orderType: "DINE_IN" | "TAKE_AWAY";
  subtotal: number;
  discount: number;
  tax: number;
  service: number;
  total: number;
  paymentMethod: "CASH" | "QRIS" | "DEBIT" | "TRANSFER";
  amountPaid: number;
  change: number;
  note: string | null;
  createdAt: string;
  items: LocalOrderItem[];
};

export type StoredOrderRow = {
  code: string;
  status: "PENDING" | "SYNCED";
  createdAt: string;
  order: LocalOrder;
};

export const DEFAULT_SETTINGS: LocalSettings = {
  storeName: "Paparisa Coffee",
  address: "Jl. Pelabuhan, Banda Neira, Maluku",
  phone: "0910-21234",
  taxRate: 10,
  serviceRate: 0,
  defaultDiscountRate: 0,
  maxDiscountRate: 50,
  receiptFooter: "Terima kasih telah berkunjung ke Paparisa Coffee",
  payCash: true,
  payQris: true,
  payDebit: true,
  payTransfer: true,
  qrisMerchantName: "Paparisa Coffee Banda Neira",
  bankName: "Bank BRI",
  bankAccountNumber: "",
  bankAccountHolder: "Paparisa Coffee",
};

const db = SQLite.openDatabaseSync("paparisa_pos.db");

export function initDb() {
  db.execSync(`
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      icon TEXT NOT NULL,
      sortOrder INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      price INTEGER NOT NULL,
      largePrice INTEGER,
      image TEXT,
      categoryId TEXT NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      trackStock INTEGER NOT NULL DEFAULT 1,
      isAvailable INTEGER NOT NULL DEFAULT 1,
      hasOptions INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS kv (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS offline_orders (
      code TEXT PRIMARY KEY NOT NULL,
      payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      createdAt TEXT NOT NULL
    );
  `);
  try {
    db.execSync("ALTER TABLE products ADD COLUMN largePrice INTEGER;");
  } catch {
    // column already exists
  }
  seedStarterMenuIfEmpty();
}

const STARTER_CATEGORIES: LocalCategory[] = [
  { id: "cat-coffee", name: "Coffee", slug: "coffee", icon: "Coffee", sortOrder: 1 },
  { id: "cat-signature", name: "Signature", slug: "signature", icon: "Sparkles", sortOrder: 2 },
  { id: "cat-noncoffee", name: "Non-Coffee", slug: "non-coffee", icon: "Milk", sortOrder: 3 },
  { id: "cat-tea", name: "Tea", slug: "tea", icon: "Leaf", sortOrder: 4 },
  { id: "cat-food", name: "Food", slug: "food", icon: "UtensilsCrossed", sortOrder: 5 },
  { id: "cat-snacks", name: "Snacks", slug: "snacks", icon: "Cookie", sortOrder: 6 },
];

const STARTER_PRODUCTS: LocalProduct[] = [
  { id: "p-1", name: "Espresso", description: "Double shot arabika Banda Neira", price: 18000, largePrice: 23000, image: null, categoryId: "cat-coffee", stock: 50, trackStock: true, isAvailable: true, hasOptions: true },
  { id: "p-2", name: "Americano", description: "Espresso dengan air panas/es", price: 22000, largePrice: 27000, image: null, categoryId: "cat-coffee", stock: 50, trackStock: true, isAvailable: true, hasOptions: true },
  { id: "p-3", name: "Cappuccino", description: "Espresso, susu steamed & foam", price: 28000, largePrice: 33000, image: null, categoryId: "cat-coffee", stock: 50, trackStock: true, isAvailable: true, hasOptions: true },
  { id: "p-4", name: "Caffè Latte", description: "Espresso dengan susu segar creamy", price: 28000, largePrice: 33000, image: null, categoryId: "cat-coffee", stock: 50, trackStock: true, isAvailable: true, hasOptions: true },
  { id: "p-5", name: "Kopi Susu Gula Aren", description: "Kopi susu gula aren asli Maluku", price: 25000, largePrice: 30000, image: null, categoryId: "cat-coffee", stock: 50, trackStock: true, isAvailable: true, hasOptions: true },
  { id: "p-6", name: "Pala Latte", description: "Latte sirup pala khas Banda Neira", price: 35000, largePrice: 40000, image: null, categoryId: "cat-signature", stock: 40, trackStock: true, isAvailable: true, hasOptions: true },
  { id: "p-7", name: "Banda Cold Brew", description: "Cold brew 18 jam sentuhan jeruk", price: 32000, largePrice: 37000, image: null, categoryId: "cat-signature", stock: 30, trackStock: true, isAvailable: true, hasOptions: true },
  { id: "p-8", name: "Matcha Latte", description: "Matcha Jepang dengan susu segar", price: 30000, largePrice: 35000, image: null, categoryId: "cat-noncoffee", stock: 40, trackStock: true, isAvailable: true, hasOptions: true },
  { id: "p-9", name: "Chocolate", description: "Cokelat pekat whipped cream", price: 27000, largePrice: 32000, image: null, categoryId: "cat-noncoffee", stock: 40, trackStock: true, isAvailable: true, hasOptions: true },
  { id: "p-10", name: "Red Velvet Latte", description: "Red velvet lembut susu creamy", price: 28000, largePrice: 33000, image: null, categoryId: "cat-noncoffee", stock: 40, trackStock: true, isAvailable: true, hasOptions: true },
  { id: "p-11", name: "Teh Pala", description: "Teh hangat rempah pala Banda", price: 20000, largePrice: 25000, image: null, categoryId: "cat-tea", stock: 50, trackStock: true, isAvailable: true, hasOptions: true },
  { id: "p-12", name: "Lemon Tea", description: "Teh segar perasan lemon", price: 18000, largePrice: 23000, image: null, categoryId: "cat-tea", stock: 50, trackStock: true, isAvailable: true, hasOptions: true },
  { id: "p-13", name: "Nasi Goreng Paparisa", description: "Nasi goreng rempah telur mata sapi", price: 38000, largePrice: null, image: null, categoryId: "cat-food", stock: 25, trackStock: true, isAvailable: true, hasOptions: false },
  { id: "p-14", name: "Roti Bakar", description: "Roti bakar cokelat keju", price: 24000, largePrice: null, image: null, categoryId: "cat-food", stock: 25, trackStock: true, isAvailable: true, hasOptions: false },
  { id: "p-15", name: "Pisang Goreng", description: "Pisang goreng renyah sambal roa", price: 20000, largePrice: null, image: null, categoryId: "cat-snacks", stock: 30, trackStock: true, isAvailable: true, hasOptions: false },
  { id: "p-16", name: "Butter Croissant", description: "Croissant mentega flaky", price: 22000, largePrice: null, image: null, categoryId: "cat-snacks", stock: 20, trackStock: true, isAvailable: true, hasOptions: false },
];

export function seedStarterMenuIfEmpty() {
  const row = db.getFirstSync<{ cnt: number }>("SELECT COUNT(*) as cnt FROM products");
  if ((row?.cnt ?? 0) === 0) {
    saveMenuSnapshot(STARTER_CATEGORIES, STARTER_PRODUCTS, DEFAULT_SETTINGS);
  }
}

export function saveMenuSnapshot(categories: LocalCategory[], products: LocalProduct[], settings: LocalSettings) {
  db.withTransactionSync(() => {
    db.execSync("DELETE FROM categories; DELETE FROM products;");
    const catStmt = db.prepareSync("INSERT INTO categories (id, name, slug, icon, sortOrder) VALUES (?, ?, ?, ?, ?)");
    for (const c of categories) {
      catStmt.executeSync([c.id, c.name, c.slug, c.icon || "Coffee", c.sortOrder || 0]);
    }
    catStmt.finalizeSync();

    const prodStmt = db.prepareSync(
      "INSERT INTO products (id, name, description, price, largePrice, image, categoryId, stock, trackStock, isAvailable, hasOptions) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const p of products) {
      prodStmt.executeSync([
        p.id,
        p.name,
        p.description ?? null,
        p.price,
        p.largePrice ?? null,
        p.image ?? null,
        p.categoryId,
        p.stock,
        p.trackStock ? 1 : 0,
        p.isAvailable ? 1 : 0,
        p.hasOptions ? 1 : 0,
      ]);
    }
    prodStmt.finalizeSync();

    db.runSync("INSERT OR REPLACE INTO kv (key, value) VALUES ('settings', ?)", [JSON.stringify(settings)]);
    db.runSync("INSERT OR REPLACE INTO kv (key, value) VALUES ('lastMenuSync', ?)", [new Date().toISOString()]);
  });
}

export function loadMenuSnapshot(): {
  categories: LocalCategory[];
  products: LocalProduct[];
  settings: LocalSettings;
  lastMenuSync: string | null;
} {
  const categories = db.getAllSync<LocalCategory>("SELECT * FROM categories ORDER BY sortOrder ASC, name ASC");
  const rawProducts = db.getAllSync<
    Omit<LocalProduct, "trackStock" | "isAvailable" | "hasOptions"> & {
      trackStock: number;
      isAvailable: number;
      hasOptions: number;
    }
  >("SELECT * FROM products ORDER BY name ASC");

  const products: LocalProduct[] = rawProducts.map((p) => ({
    ...p,
    trackStock: Boolean(p.trackStock),
    isAvailable: Boolean(p.isAvailable),
    hasOptions: Boolean(p.hasOptions),
  }));

  const sRow = db.getFirstSync<{ value: string }>("SELECT value FROM kv WHERE key = 'settings'");
  const syncRow = db.getFirstSync<{ value: string }>("SELECT value FROM kv WHERE key = 'lastMenuSync'");
  const settings: LocalSettings = sRow ? { ...DEFAULT_SETTINGS, ...JSON.parse(sRow.value) } : DEFAULT_SETTINGS;

  return { categories, products, settings, lastMenuSync: syncRow?.value ?? null };
}

export function saveOfflineOrder(order: LocalOrder) {
  db.withTransactionSync(() => {
    db.runSync(
      "INSERT OR REPLACE INTO offline_orders (code, payload, status, createdAt) VALUES (?, ?, 'PENDING', ?)",
      [order.code, JSON.stringify(order), order.createdAt]
    );
    for (const it of order.items) {
      db.runSync(
        "UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ? AND trackStock = 1",
        [it.quantity, it.productId]
      );
    }
  });
}

export function getPendingOrders(): LocalOrder[] {
  const rows = db.getAllSync<{ payload: string }>(
    "SELECT payload FROM offline_orders WHERE status = 'PENDING' ORDER BY createdAt ASC"
  );
  return rows.map((r) => JSON.parse(r.payload) as LocalOrder);
}

export function getRecentLocalOrders(limit = 50): StoredOrderRow[] {
  const rows = db.getAllSync<{ code: string; payload: string; status: "PENDING" | "SYNCED"; createdAt: string }>(
    "SELECT code, payload, status, createdAt FROM offline_orders ORDER BY createdAt DESC LIMIT ?",
    [limit]
  );
  return rows.map((r) => ({
    code: r.code,
    status: r.status,
    createdAt: r.createdAt,
    order: JSON.parse(r.payload) as LocalOrder,
  }));
}

export function markOrdersSynced(codes: string[]) {
  if (!codes.length) return;
  db.withTransactionSync(() => {
    const stmt = db.prepareSync("UPDATE offline_orders SET status = 'SYNCED' WHERE code = ?");
    for (const c of codes) stmt.executeSync([c]);
    stmt.finalizeSync();
  });
}
