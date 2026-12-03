"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Banknote, Check, ChevronDown, CircleSlash, Clock, Coffee, Cookie, CreditCard, Landmark, LayoutGrid, Leaf, Loader2, Milk, Minus, NotebookPen,
  Percent, Plus, Printer, QrCode, Search, ShoppingBag, Sparkles, Trash2, UserPlus, UtensilsCrossed, X, User, CheckCircle2, Snowflake, Flame, ReceiptText,
} from "lucide-react";
import { Modal, ConfirmDialog, useToast } from "@/components/ui";
import { ReceiptView, type Receipt } from "@/components/receipt";
import { ShiftModal } from "@/components/shift-modal";
import { Avatar } from "@/components/shell";
import { cn, PAYMENT_LABEL, ROLE_LABEL, rupiah, witDayKey } from "@/lib/format";
import { computeTotals, DEFAULT_OPTS, DRINK_OPTIONS, optionLabel, optionSurcharge, type DrinkOpts, type PaymentMethod } from "@/lib/pos";
import type { StoreSettings } from "@/lib/auth";
import type { TodayShiftsOverview } from "@/lib/shift-server";
import { useSync } from "@/components/sync-provider";
import { loadMenuSnapshot, saveMenuSnapshot, type OutboxOrder } from "@/lib/offline-db";
import { checkoutAction, quickAddCustomer } from "./actions";

type Category = { id: string; name: string; slug: string; icon: string };
type Product = { id: string; name: string; description: string | null; price: number; largePrice: number | null; image: string | null; categoryId: string; stock: number; trackStock: boolean; isAvailable: boolean; hasOptions: boolean; lowStockThreshold: number };
type Customer = { id: string; name: string; phone: string | null; points: number };
type CartItem = { key: string; productId: string; name: string; image: string | null; unitPrice: number; qty: number; options: DrinkOpts | null; note: string };

const ICONS: Record<string, React.ElementType> = { Coffee, Milk, Sparkles, Leaf, UtensilsCrossed, Cookie };
const CART_KEY = "ppr_cart_v1";
const isOut = (p: Product) => !p.isAvailable || (p.trackStock && p.stock <= 0);

/* ---------------- Product image ---------------- */
function ProductImage({ p, className, sizes }: { p: { image: string | null; name: string }; className?: string; sizes: string }) {
  return (
    <div className={cn("relative overflow-hidden bg-gradient-to-br from-cream-100 to-coffee-50 grid place-items-center", className)}>
      {p.image ? <Image src={p.image} alt={p.name} fill sizes={sizes} className="object-cover" /> : <Coffee className="size-1/3 text-coffee-300" aria-hidden />}
    </div>
  );
}

/* ---------------- Main ---------------- */
export function PosClient({ categories: initialCategories, products: initialProducts, customers: initialCustomers, settings: initialSettings, cashier, initialQuery, initialShiftOverview }: {
  categories: Category[]; products: Product[]; customers: Customer[]; settings: StoreSettings;
  cashier: { name: string; role: string }; initialQuery: string; initialShiftOverview: TodayShiftsOverview;
}) {
  const toast = useToast();
  const router = useRouter();
  const { isOnline, enqueueOfflineOrder } = useSync();
  const [categories, setCategories] = useState(initialCategories);
  const [products, setProducts] = useState(initialProducts);
  const [settings, setSettings] = useState(initialSettings);
  const [cat, setCat] = useState<string>("all");
  const [q, setQ] = useState(initialQuery);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [customers, setCustomers] = useState(initialCustomers);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [guestName, setGuestName] = useState("");
  const [orderType, setOrderType] = useState<"DINE_IN" | "TAKE_AWAY">("DINE_IN");
  const [discount, setDiscount] = useState<{ type: "PERCENT" | "AMOUNT"; value: number }>({ type: "PERCENT", value: initialSettings.defaultDiscountRate });
  const [orderNote, setOrderNote] = useState("");

  // Sync props & persist snapshot for offline PWA usage
  useEffect(() => {
    if (initialProducts.length > 0) {
      setCategories(initialCategories);
      setProducts(initialProducts);
      setCustomers(initialCustomers);
      setSettings(initialSettings);
      void saveMenuSnapshot({
        syncedAt: new Date().toISOString(),
        categories: initialCategories,
        products: initialProducts,
        customers: initialCustomers,
        settings: initialSettings,
      });
    } else if (!isOnline) {
      void loadMenuSnapshot().then((snap) => {
        if (!snap) return;
        setCategories(snap.categories);
        setProducts(snap.products);
        setCustomers(snap.customers);
        setSettings(snap.settings);
      });
    }
  }, [initialCategories, initialProducts, initialCustomers, initialSettings, isOnline]);

  const [customize, setCustomize] = useState<{ product: Product; edit?: CartItem } | null>(null);
  const [noteFor, setNoteFor] = useState<CartItem | null>(null);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [customerOpen, setCustomerOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [mobileCart, setMobileCart] = useState(false);
  const [shiftOverview, setShiftOverview] = useState<TodayShiftsOverview>(initialShiftOverview);
  const [shiftOpen, setShiftOpen] = useState(false);
  useEffect(() => { setShiftOverview(initialShiftOverview); }, [initialShiftOverview]);

  // persist cart across reloads; always respect updated defaultDiscountRate when cart is empty or no custom discount
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(CART_KEY) || "null");
      if (s?.cart) {
        const validCart = s.cart.filter((c: CartItem) => products.some((p) => p.id === c.productId));
        setCart(validCart);
        setOrderType(s.orderType ?? "DINE_IN");
        setCustomerId(s.customerId ?? null);
        setGuestName(s.guestName ?? "");
        if (validCart.length > 0 && s.discount?.value > 0) setDiscount(s.discount);
        else setDiscount({ type: "PERCENT", value: settings.defaultDiscountRate });
        setOrderNote(s.orderNote ?? "");
      } else {
        setDiscount({ type: "PERCENT", value: settings.defaultDiscountRate });
      }
    } catch {}
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.defaultDiscountRate]);
  useEffect(() => { if (hydrated) localStorage.setItem(CART_KEY, JSON.stringify({ cart, orderType, customerId, guestName, discount, orderNote })); }, [cart, orderType, customerId, guestName, discount, orderNote, hydrated]);
  useEffect(() => setQ(initialQuery), [initialQuery]);

  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const qtyInCart = useCallback((pid: string) => cart.filter((c) => c.productId === pid).reduce((a, b) => a + b.qty, 0), [cart]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return products.filter((p) => (cat === "all" || p.categoryId === cat) && (!term || p.name.toLowerCase().includes(term) || p.description?.toLowerCase().includes(term)));
  }, [products, cat, q]);

  const subtotal = cart.reduce((a, b) => a + b.unitPrice * b.qty, 0);
  const totals = computeTotals(subtotal, discount.type, discount.value, settings.taxRate, settings.serviceRate);
  const itemCount = cart.reduce((a, b) => a + b.qty, 0);
  const customer = customers.find((c) => c.id === customerId) ?? null;

  const addToCart = (p: Product, opts: DrinkOpts | null, qty = 1, note = "", replaceKey?: string) => {
    if (isOut(p)) { toast("error", `${p.name} tidak tersedia`); return; }
    const already = qtyInCart(p.id) - (replaceKey ? cart.find((c) => c.key === replaceKey)?.qty ?? 0 : 0);
    if (p.trackStock && already + qty > p.stock) { toast("error", "Stok tidak cukup", `Sisa stok ${p.name}: ${p.stock}`); return; }
    const key = `${p.id}|${opts ? optionLabel(opts) : ""}|${note.trim()}`;
    setCart((c) => {
      let next = replaceKey ? c.filter((x) => x.key !== replaceKey) : [...c];
      const existing = next.find((x) => x.key === key);
      if (existing) next = next.map((x) => (x.key === key ? { ...x, qty: x.qty + qty } : x));
      else next.push({ key, productId: p.id, name: p.name, image: p.image, unitPrice: p.price + (p.hasOptions ? optionSurcharge(opts, p.price, p.largePrice) : 0), qty, options: p.hasOptions ? opts : null, note: note.trim() });
      return next;
    });
    if (!replaceKey) toast("success", `${p.name} ditambahkan`, opts ? optionLabel(opts) : undefined);
  };

  const changeQty = (item: CartItem, delta: number) => {
    const p = productById.get(item.productId);
    if (delta > 0 && p?.trackStock && qtyInCart(item.productId) + delta > p.stock) { toast("error", "Stok tidak cukup", `Sisa stok ${item.name}: ${p.stock}`); return; }
    setCart((c) => c.flatMap((x) => (x.key === item.key ? (x.qty + delta <= 0 ? [] : [{ ...x, qty: x.qty + delta }]) : [x])));
  };
  const removeItem = (item: CartItem) => setCart((c) => c.filter((x) => x.key !== item.key));
  const clearCart = () => { setCart([]); setDiscount({ type: "PERCENT", value: settings.defaultDiscountRate }); setCustomerId(null); setGuestName(""); setOrderNote(""); setConfirmClear(false); toast("info", "Keranjang dikosongkan"); };

  const onCheckoutDone = (r: Receipt) => {
    if (r.offline) {
      const deduct = new Map<string, number>();
      for (const c of cart) deduct.set(c.productId, (deduct.get(c.productId) ?? 0) + c.qty);
      setProducts((prev) =>
        prev.map((p) => (p.trackStock && deduct.has(p.id) ? { ...p, stock: Math.max(0, p.stock - (deduct.get(p.id) ?? 0)) } : p))
      );
    }
    setReceipt(r); setCheckoutOpen(false); setMobileCart(false);
    setCart([]); setDiscount({ type: "PERCENT", value: settings.defaultDiscountRate }); setCustomerId(null); setGuestName(""); setOrderNote("");
    toast(
      r.offline ? "info" : "success",
      r.offline ? "Transaksi disimpan offline" : "Pembayaran berhasil",
      `${r.code} · ${rupiah(r.total)}`
    );
    if (!r.offline) router.refresh();
  };

  const activeCat = categories.find((c) => c.id === cat);
  const currentShiftId = shiftOverview.activeShiftId ?? shiftOverview.recommendedShiftId;
  const currentShift = shiftOverview.shifts[currentShiftId];
  const shiftStatusLabel =
    currentShift.session?.status === "CLOSED"
      ? "Ditutup"
      : currentShift.session?.status === "OPEN"
        ? "Aktif"
        : shiftOverview.activeShiftId
          ? "Buka Shift"
          : "Di Luar Jam";

  const cartPanel = (
    <CartPanel
      cart={cart} cashier={cashier} customer={customer} guestName={guestName} onGuestName={setGuestName} orderType={orderType} setOrderType={setOrderType}
      totals={totals} settings={settings} discount={discount} itemCount={itemCount} orderNote={orderNote}
      onQty={changeQty} onRemove={removeItem} onNote={setNoteFor} onEdit={(it) => { const p = productById.get(it.productId); if (p?.hasOptions) setCustomize({ product: p, edit: it }); }}
      onClear={() => setConfirmClear(true)} onDiscount={() => setDiscountOpen(true)} onCustomer={() => setCustomerOpen(true)}
      onCheckout={() => setCheckoutOpen(true)} onOrderNote={setOrderNote}
    />
  );

  return (
    <div className="md:h-[calc(100dvh-76px)] flex">
      {/* ---------- Catalog ---------- */}
      <section className="flex-1 min-w-0 flex flex-col md:overflow-hidden">
        <div className="px-4 sm:px-6 lg:px-8 pt-5 md:pt-6 space-y-5 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-extrabold tracking-tight text-forest-900">Pilih Kategori</h1>
              <button
                type="button"
                onClick={() => setShiftOpen(true)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl border px-3 h-9 text-xs font-bold transition cursor-pointer shadow-xs",
                  currentShift.session?.status === "OPEN"
                    ? "bg-forest-50 border-forest-200 text-forest-800 hover:bg-forest-100"
                    : currentShift.session?.status === "CLOSED"
                      ? "bg-stone-100 border-stone-200 text-stone-700 hover:bg-stone-200/70"
                      : "bg-white border-cream-300 text-forest-900 hover:bg-cream-50"
                )}
                title="Kelola buka/tutup shift & rekap kas laci"
              >
                <Clock className="size-3.5 text-teal-600" />
                <span>{currentShift.name} ({currentShift.shortTime})</span>
                <span className="rounded-md bg-white/80 px-1.5 py-0.5 text-[10px] font-extrabold border border-black/5">
                  {shiftStatusLabel}
                </span>
              </button>
            </div>
            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-stone-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari menu…" aria-label="Cari produk"
                className="input h-11 pl-10 pr-9 bg-white" />
              {q && <button onClick={() => setQ("")} aria-label="Hapus pencarian" className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"><X className="size-4" /></button>}
            </div>
          </div>

          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1" role="tablist" aria-label="Kategori">
            {[{ id: "all", name: "Semua", icon: "All" }, ...categories].map((c) => {
              const I = c.id === "all" ? LayoutGrid : ICONS[c.icon] ?? Coffee;
              const active = cat === c.id;
              const count = c.id === "all" ? products.length : products.filter((p) => p.categoryId === c.id).length;
              return (
                <button key={c.id} role="tab" aria-selected={active} onClick={() => setCat(c.id)}
                  className={cn(
                    "group shrink-0 w-[82px] h-[82px] sm:w-[92px] sm:h-[92px] rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-all duration-150 cursor-pointer",
                    active ? "bg-coffee-50 border-coffee-500 shadow-sm" : "bg-white border-cream-200 hover:border-coffee-300 hover:-translate-y-0.5"
                  )}>
                  <span className={cn("grid place-items-center size-10 rounded-xl transition", active ? "bg-coffee-600 text-white" : "bg-cream-100 text-coffee-600 group-hover:bg-coffee-100")}><I className="size-5" /></span>
                  <span className={cn("text-xs font-semibold", active ? "text-coffee-700" : "text-stone-600")}>{c.name}</span>
                  <span className="sr-only">{count} produk</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-bold text-forest-900">{q ? `Hasil “${q}”` : `${activeCat?.name ?? "Semua"} Menu`}</h2>
            <p className="text-sm text-stone-500">{filtered.length} produk</p>
          </div>
        </div>

        <div className="flex-1 md:overflow-y-auto scrollbar-thin px-4 sm:px-6 lg:px-8 pt-3 pb-36 md:pb-8">
          {filtered.length === 0 ? (
            <div className="card flex flex-col items-center justify-center text-center py-16">
              <span className="grid place-items-center size-16 rounded-3xl bg-cream-100 text-coffee-500 mb-3"><Search className="size-7" /></span>
              <p className="font-bold text-forest-900">Menu tidak ditemukan</p>
              <p className="text-sm text-stone-500">Coba kata kunci atau kategori lain.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-4">
              {filtered.map((p) => (
                <ProductCard key={p.id} p={p} inCart={qtyInCart(p.id)}
                  onOpen={() => (p.hasOptions ? setCustomize({ product: p }) : addToCart(p, null))}
                  onQuickAdd={() => addToCart(p, p.hasOptions ? DEFAULT_OPTS : null)} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ---------- Bill (tablet/desktop) ---------- */}
      <aside className="hidden md:flex w-[340px] lg:w-[380px] xl:w-[400px] shrink-0 border-l border-cream-200 bg-white flex-col" aria-label="Current sale">
        {cartPanel}
      </aside>

      {/* ---------- Mobile cart bar + sheet ---------- */}
      <div className="md:hidden fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] inset-x-0 z-30 px-3 pb-2 pointer-events-none">
        <button onClick={() => setMobileCart(true)} className="pointer-events-auto w-full h-14 rounded-2xl bg-forest-700 text-white flex items-center justify-between px-4 shadow-pop active:scale-[0.99] transition cursor-pointer">
          <span className="flex items-center gap-2.5 font-semibold"><span className="relative"><ShoppingBag className="size-5" />{itemCount > 0 && <span className="absolute -top-2 -right-2.5 min-w-5 h-5 px-1 grid place-items-center rounded-full bg-coffee-500 text-[10px] font-bold">{itemCount}</span>}</span>Lihat Pesanan</span>
          <span className="font-extrabold">{rupiah(totals.total)}</span>
        </button>
      </div>
      {mobileCart && (
        <div className="md:hidden fixed inset-0 z-[70]">
          <div className="absolute inset-0 bg-forest-900/40 animate-fade-in" onClick={() => setMobileCart(false)} />
          <div className="absolute inset-x-0 bottom-0 top-10 bg-white rounded-t-3xl flex flex-col animate-slide-up overflow-hidden">
            <button onClick={() => setMobileCart(false)} aria-label="Tutup keranjang" className="mx-auto mt-2 mb-1 flex flex-col items-center text-stone-400 cursor-pointer"><span className="w-10 h-1.5 rounded-full bg-cream-300" /><ChevronDown className="size-4" /></button>
            {cartPanel}
          </div>
        </div>
      )}

      {/* ---------- Modals ---------- */}
      {customize && (
        <CustomizeModal product={customize.product} edit={customize.edit} onClose={() => setCustomize(null)}
          onAdd={(opts, qty, note) => { addToCart(customize.product, opts, qty, note, customize.edit?.key); setCustomize(null); }} />
      )}
      <NoteModal item={noteFor} onClose={() => setNoteFor(null)} onSave={(note) => {
        if (!noteFor) return;
        setCart((c) => c.map((x) => (x.key === noteFor.key ? { ...x, note, key: `${x.productId}|${x.options ? optionLabel(x.options) : ""}|${note}` } : x)));
        setNoteFor(null);
      }} />
      <DiscountModal open={discountOpen} onClose={() => setDiscountOpen(false)} value={discount} subtotal={subtotal} maxRate={Math.max(settings.maxDiscountRate, settings.defaultDiscountRate)} onSave={(d) => { setDiscount(d); setDiscountOpen(false); }} />
      <CustomerModal open={customerOpen} onClose={() => setCustomerOpen(false)} customers={customers} selected={customerId}
        onSelect={(id) => { setCustomerId(id); setCustomerOpen(false); }}
        onCreated={(c) => { setCustomers((x) => [...x, c].sort((a, b) => a.name.localeCompare(b.name))); setCustomerId(c.id); setCustomerOpen(false); toast("success", "Pelanggan ditambahkan", c.name); }} />
      <ConfirmDialog open={confirmClear} onClose={() => setConfirmClear(false)} onConfirm={clearCart} danger title="Kosongkan keranjang?" message={`${itemCount} item akan dihapus dari pesanan saat ini.`} confirmLabel="Kosongkan" />
      {checkoutOpen && (
        <CheckoutModal cart={cart} totals={totals} settings={settings} customer={customer} guestName={guestName} orderType={orderType} discount={discount} orderNote={orderNote}
          cashierName={cashier.name} isOnline={isOnline} enqueueOfflineOrder={enqueueOfflineOrder}
          onClose={() => setCheckoutOpen(false)} onDone={onCheckoutDone} />
      )}
      <Modal open={!!receipt} onClose={() => setReceipt(null)} size="sm"
        footer={receipt ? (
          <div className="grid grid-cols-2 gap-2 w-full">
            <button className="btn-outline h-11" onClick={() => window.print()}><Printer className="size-4" />Cetak Struk</button>
            <button className="btn-primary h-11" onClick={() => setReceipt(null)}><Plus className="size-4" />Pesanan Baru</button>
          </div>
        ) : undefined}>
        {receipt && (
          <div>
            <div className="text-center mb-4">
              <span className="mx-auto grid place-items-center size-14 rounded-full bg-forest-50 text-forest-600 animate-pop-in"><CheckCircle2 className="size-8" /></span>
              <h3 className="mt-3 text-lg font-extrabold text-forest-900">{receipt.offline ? "Order Tersimpan Offline" : "Pembayaran Berhasil"}</h3>
              <p className="text-sm text-stone-500">
                {receipt.change > 0 ? <>Kembalian <b className="text-forest-800">{rupiah(receipt.change)}</b></> : receipt.offline ? "Akan otomatis sinkron ke server saat internet menyala." : "Transaksi tersimpan & stok diperbarui."}
              </p>
            </div>
            <ReceiptView r={receipt} settings={settings} />
          </div>
        )}
      </Modal>
      <ShiftModal
        open={shiftOpen}
        onClose={() => setShiftOpen(false)}
        overview={shiftOverview}
        storeName={settings.storeName}
        onUpdated={setShiftOverview}
      />
    </div>
  );
}

/* ---------------- Product card ---------------- */
function ProductCard({ p, inCart, onOpen, onQuickAdd }: { p: Product; inCart: number; onOpen: () => void; onQuickAdd: () => void }) {
  const out = isOut(p);
  const low = !out && p.trackStock && p.stock <= p.lowStockThreshold;
  return (
    <div className={cn("group card p-2.5 flex flex-col transition-all duration-200", out ? "opacity-60" : "hover:-translate-y-0.5 hover:shadow-pop hover:border-coffee-300")}>
      <button onClick={onOpen} disabled={out} className="text-left disabled:cursor-not-allowed cursor-pointer" aria-label={`Pilih ${p.name}`}>
        <div className="relative">
          <ProductImage p={p} className={cn("aspect-[4/3] rounded-xl", out && "grayscale")} sizes="(max-width: 768px) 50vw, 240px" />
          {out && <span className="absolute inset-0 grid place-items-center"><span className="chip bg-stone-900/80 text-white py-1"><CircleSlash className="size-3.5" />Tidak tersedia</span></span>}
          {low && <span className="absolute top-2 left-2 chip bg-amber-100/95 text-amber-800">Sisa {p.stock}</span>}
          {inCart > 0 && <span className="absolute top-2 right-2 min-w-7 h-7 px-2 grid place-items-center rounded-full bg-forest-700 text-white text-xs font-bold ring-2 ring-white animate-pop-in">{inCart}</span>}
        </div>
        <div className="px-1 pt-2.5">
          <p className="font-bold text-forest-900 leading-snug line-clamp-1">{p.name}</p>
          <p className="text-xs text-stone-500 line-clamp-2 mt-0.5 min-h-8">{p.description}</p>
        </div>
      </button>
      <div className="flex items-center justify-between px-1 pt-2 mt-auto">
        <p className="font-extrabold text-coffee-700">{rupiah(p.price)}</p>
        <button onClick={onQuickAdd} disabled={out} aria-label={`Tambah ${p.name}`} title={p.hasOptions ? "Tambah cepat (Dingin · Reguler · Normal)" : "Tambah ke keranjang"}
          className="grid place-items-center size-10 md:size-9 rounded-xl bg-forest-700 text-white hover:bg-forest-800 active:scale-90 transition disabled:bg-stone-300 cursor-pointer disabled:cursor-not-allowed">
          <Plus className="size-5" />
        </button>
      </div>
    </div>
  );
}

/* ---------------- Cart panel ---------------- */
function CartPanel(props: {
  cart: CartItem[]; cashier: { name: string; role: string }; customer: Customer | null; guestName: string; onGuestName: (v: string) => void; orderType: "DINE_IN" | "TAKE_AWAY"; setOrderType: (v: "DINE_IN" | "TAKE_AWAY") => void;
  totals: ReturnType<typeof computeTotals>; settings: StoreSettings; discount: { type: "PERCENT" | "AMOUNT"; value: number }; itemCount: number; orderNote: string;
  onQty: (i: CartItem, d: number) => void; onRemove: (i: CartItem) => void; onNote: (i: CartItem) => void; onEdit: (i: CartItem) => void;
  onClear: () => void; onDiscount: () => void; onCustomer: () => void; onCheckout: () => void; onOrderNote: (v: string) => void;
}) {
  const { cart, totals, settings } = props;
  return (
    <>
      <div className="px-5 pt-4 pb-3 border-b border-cream-200 space-y-3 shrink-0">
        <div className="flex items-center gap-3">
          <Avatar name={props.cashier.name} className="size-10 text-sm" />
          <div className="flex-1 min-w-0">
            <p className="text-[11px] text-stone-500">{ROLE_LABEL[props.cashier.role]} bertugas</p>
            <p className="text-sm font-bold text-forest-900 truncate">{props.cashier.name}</p>
          </div>
          {cart.length > 0 && <button onClick={props.onClear} className="btn-ghost h-9 px-3 text-red-600 hover:bg-red-50 text-xs"><Trash2 className="size-4" />Hapus</button>}
        </div>
        <div className="grid grid-cols-2 rounded-xl bg-cream-100 p-1">
          {(["DINE_IN", "TAKE_AWAY"] as const).map((t) => (
            <button key={t} onClick={() => props.setOrderType(t)} aria-pressed={props.orderType === t}
              className={cn("h-9 rounded-lg text-xs font-bold transition cursor-pointer", props.orderType === t ? "bg-white text-forest-800 shadow-sm" : "text-stone-500 hover:text-forest-700")}>
              {t === "DINE_IN" ? "Makan di Tempat" : "Bawa Pulang"}
            </button>
          ))}
        </div>
        <button onClick={props.onCustomer} className="w-full flex items-center gap-2.5 rounded-xl border border-dashed border-cream-300 hover:border-teal-500 hover:bg-teal-50/40 px-3 h-10 text-left transition cursor-pointer">
          {props.customer ? <User className="size-4 text-teal-600" /> : <UserPlus className="size-4 text-teal-600" />}
          <span className="flex-1 min-w-0 text-sm truncate">{props.customer ? <><b className="text-forest-900">{props.customer.name}</b> <span className="text-xs text-stone-500">· {props.customer.points} poin</span></> : <span className="text-stone-500">Pilih pelanggan (opsional)</span>}</span>
          <ChevronDown className="size-4 text-stone-400" />
        </button>
        <input
          value={props.guestName}
          onChange={(e) => props.onGuestName(e.target.value)}
          placeholder="Atas nama pelanggan (mis. Kak Budi)…"
          aria-label="Atas nama pelanggan"
          maxLength={80}
          className="input h-9 text-xs"
        />
      </div>

      <div className="flex items-center justify-between px-5 pt-4 pb-2 shrink-0">
        <h2 className="text-lg font-extrabold text-forest-900">Pesanan Saat Ini</h2>
        <span className="text-xs font-semibold text-stone-500">{props.itemCount} item</span>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin px-5">
        {cart.length === 0 ? (
          <div className="h-full min-h-48 flex flex-col items-center justify-center text-center py-8">
            <span className="grid place-items-center size-20 rounded-full bg-cream-100 text-coffee-300 mb-3"><ShoppingBag className="size-9" /></span>
            <p className="font-bold text-forest-900">Keranjang masih kosong</p>
            <p className="text-sm text-stone-500 max-w-[220px]">Pilih menu dari katalog untuk memulai pesanan.</p>
          </div>
        ) : (
          <ul className="divide-y divide-cream-100">
            {cart.map((it) => (
              <li key={it.key} className="py-3 flex gap-3 animate-fade-in">
                <ProductImage p={it} className="size-16 rounded-xl shrink-0" sizes="64px" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start gap-2">
                    <p className="flex-1 text-sm font-bold text-forest-900 leading-snug">{it.name}</p>
                    <button onClick={() => props.onRemove(it)} aria-label={`Hapus ${it.name}`} className="text-stone-400 hover:text-red-600 transition cursor-pointer"><X className="size-4" /></button>
                  </div>
                  {it.options && <button onClick={() => props.onEdit(it)} className="text-[11px] text-teal-700 hover:underline cursor-pointer">{optionLabel(it.options)}</button>}
                  <div className="flex items-center gap-1.5 mt-1">
                    <button onClick={() => props.onNote(it)} className={cn("chip cursor-pointer transition max-w-full", it.note ? "bg-coffee-50 text-coffee-700" : "bg-cream-100 text-stone-500 hover:bg-cream-200")}>
                      <NotebookPen className="size-3 shrink-0" /><span className="truncate max-w-[140px]">{it.note || "Catatan"}</span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <div className="flex items-center gap-1 rounded-xl bg-cream-100 p-0.5">
                      <button onClick={() => props.onQty(it, -1)} aria-label="Kurangi" className="grid place-items-center size-9 md:size-8 rounded-lg bg-white text-forest-800 hover:bg-cream-50 shadow-sm cursor-pointer"><Minus className="size-3.5" /></button>
                      <span className="w-7 text-center text-sm font-bold" aria-live="polite">{it.qty}</span>
                      <button onClick={() => props.onQty(it, 1)} aria-label="Tambah" className="grid place-items-center size-9 md:size-8 rounded-lg bg-forest-700 text-white hover:bg-forest-800 cursor-pointer"><Plus className="size-3.5" /></button>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-extrabold text-forest-900">{rupiah(it.unitPrice * it.qty)}</p>
                      <p className="text-[10px] text-stone-400">@ {rupiah(it.unitPrice)}</p>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-cream-200 px-5 pt-3 pb-5 space-y-2 bg-cream-50/50 shrink-0">
        {cart.length > 0 && (
          <input value={props.orderNote} onChange={(e) => props.onOrderNote(e.target.value)} placeholder="Catatan pesanan (mis. meja 4)…" className="input h-9 text-xs mb-1" aria-label="Catatan pesanan" maxLength={120} />
        )}
        <div className="flex justify-between text-sm"><span className="text-stone-500">Subtotal</span><span className="font-semibold">{rupiah(totals.subtotal)}</span></div>
        <div className="flex justify-between text-sm items-center">
          <button onClick={props.onDiscount} disabled={!cart.length} className="flex items-center gap-1 text-teal-700 font-semibold hover:underline disabled:text-stone-400 disabled:no-underline cursor-pointer">
            <Percent className="size-3.5" />Diskon{props.discount.value > 0 && props.discount.type === "PERCENT" ? ` (${props.discount.value}%)` : ""}
          </button>
          <span className={cn("font-semibold", totals.discount > 0 && "text-red-600")}>{totals.discount > 0 ? "-" : ""}{rupiah(totals.discount)}</span>
        </div>
        {settings.serviceRate > 0 && <div className="flex justify-between text-sm"><span className="text-stone-500">Layanan ({settings.serviceRate}%)</span><span className="font-semibold">{rupiah(totals.service)}</span></div>}
        {settings.taxRate > 0 && <div className="flex justify-between text-sm"><span className="text-stone-500">Pajak ({settings.taxRate}%)</span><span className="font-semibold">{rupiah(totals.tax)}</span></div>}
        <div className="border-t border-dashed border-cream-300 pt-2 flex justify-between items-baseline">
          <span className="font-bold text-forest-900">Total Akhir</span>
          <span className="text-2xl font-extrabold text-forest-900">{rupiah(totals.total)}</span>
        </div>
        <button onClick={props.onCheckout} disabled={!cart.length} className="btn-coffee w-full h-14 text-base rounded-2xl mt-1 shadow-md">
          <ReceiptText className="size-5" />Bayar Sekarang
        </button>
      </div>
    </>
  );
}

/* ---------------- Customize drink ---------------- */
function CustomizeModal({ product, edit, onClose, onAdd }: { product: Product; edit?: CartItem; onClose: () => void; onAdd: (o: DrinkOpts, qty: number, note: string) => void }) {
  const [opts, setOpts] = useState<DrinkOpts>(edit?.options ?? DEFAULT_OPTS);
  const [qty, setQty] = useState(edit?.qty ?? 1);
  const [note, setNote] = useState(edit?.note ?? "");
  const unit = product.price + optionSurcharge(opts, product.price, product.largePrice);
  const largeExtra = optionSurcharge({ temp: "Iced", size: "Large", sugar: "Normal" }, product.price, product.largePrice);
  const TempIcon = { Hot: Flame, Iced: Snowflake } as Record<string, React.ElementType>;
  return (
    <Modal open onClose={onClose} size="md">
      <div className="flex gap-4">
        <ProductImage p={product} className="size-28 sm:size-32 rounded-2xl shrink-0" sizes="128px" />
        <div className="min-w-0">
          <h3 className="text-xl font-extrabold text-forest-900">{product.name}</h3>
          <p className="text-sm text-stone-500 mt-1">{product.description}</p>
          <p className="mt-2 text-lg font-extrabold text-coffee-700">{rupiah(product.price)}</p>
        </div>
      </div>
      <div className="mt-5 grid sm:grid-cols-3 gap-4">
        {(Object.keys(DRINK_OPTIONS) as (keyof DrinkOpts)[]).map((k) => (
          <fieldset key={k}>
            <legend className="label">{DRINK_OPTIONS[k].label}</legend>
            <div className="flex flex-wrap gap-2">
              {DRINK_OPTIONS[k].choices.map((c) => {
                const I = k === "temp" ? TempIcon[c.v] : null;
                const active = opts[k] === c.v;
                const add = c.v === "Large" ? largeExtra : 0;
                return (
                  <button key={c.v} type="button" onClick={() => setOpts({ ...opts, [k]: c.v })} aria-pressed={active}
                    className={cn("h-10 px-3 rounded-xl border text-sm font-semibold flex items-center gap-1.5 transition cursor-pointer",
                      active ? "border-coffee-500 bg-coffee-50 text-coffee-700" : "border-cream-300 text-stone-600 hover:border-coffee-300")}>
                    {I && <I className={cn("size-4", c.v === "Hot" ? "text-orange-500" : "text-ocean-500")} />}{c.l}{add ? <span className="text-[10px] text-stone-500">+{add / 1000}rb</span> : null}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="mt-4">
        <label className="label" htmlFor="cust-note">Catatan</label>
        <input id="cust-note" value={note} onChange={(e) => setNote(e.target.value)} className="input" placeholder="mis. extra shot, tanpa es batu…" maxLength={140} />
      </div>
      <div className="mt-6 flex items-center gap-3">
        <div className="flex items-center gap-1 rounded-xl bg-cream-100 p-1">
          <button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Kurangi" className="grid place-items-center size-10 rounded-lg bg-white shadow-sm cursor-pointer"><Minus className="size-4" /></button>
          <span className="w-10 text-center font-bold">{qty}</span>
          <button onClick={() => setQty(qty + 1)} aria-label="Tambah" className="grid place-items-center size-10 rounded-lg bg-forest-700 text-white cursor-pointer"><Plus className="size-4" /></button>
        </div>
        <button onClick={() => onAdd(opts, qty, note)} className="btn-coffee flex-1 h-12 text-base">
          {edit ? "Simpan Perubahan" : "Tambah ke Pesanan"} · {rupiah(unit * qty)}
        </button>
      </div>
    </Modal>
  );
}

/* ---------------- Note ---------------- */
function NoteModal({ item, onClose, onSave }: { item: CartItem | null; onClose: () => void; onSave: (n: string) => void }) {
  const [note, setNote] = useState("");
  useEffect(() => setNote(item?.note ?? ""), [item]);
  const presets = ["Sedikit es", "Ekstra shot", "Tanpa gula", "Bungkus terpisah", "Pedas"];
  return (
    <Modal open={!!item} onClose={onClose} title="Catatan item" subtitle={item?.name} size="sm"
      footer={<><button className="btn-outline" onClick={onClose}>Batal</button><button className="btn-primary" onClick={() => onSave(note.trim())}>Simpan</button></>}>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} className="input h-24 py-2 resize-none" placeholder="Tulis catatan untuk barista/dapur…" maxLength={140} autoFocus />
      <div className="flex flex-wrap gap-2 mt-3">
        {presets.map((p) => <button key={p} onClick={() => setNote((n) => (n ? `${n}, ${p}` : p))} className="chip bg-cream-100 text-stone-600 hover:bg-coffee-50 hover:text-coffee-700 py-1 cursor-pointer">+ {p}</button>)}
      </div>
    </Modal>
  );
}

/* ---------------- Discount ---------------- */
function DiscountModal({ open, onClose, value, subtotal, maxRate, onSave }: { open: boolean; onClose: () => void; value: { type: "PERCENT" | "AMOUNT"; value: number }; subtotal: number; maxRate: number; onSave: (d: { type: "PERCENT" | "AMOUNT"; value: number }) => void }) {
  const [type, setType] = useState(value.type);
  const [v, setV] = useState(String(value.value || ""));
  useEffect(() => { if (open) { setType(value.type); setV(value.value ? String(value.value) : ""); } }, [open, value]);
  const num = Math.max(0, Number(v) || 0);
  const maxAmount = Math.round((subtotal * maxRate) / 100);
  const invalid = type === "PERCENT" ? num > maxRate : num > maxAmount;
  const preview = type === "PERCENT" ? Math.round((subtotal * Math.min(num, maxRate)) / 100) : Math.min(num, maxAmount);

  const switchType = (t: "PERCENT" | "AMOUNT") => {
    if (t === type) return;
    setType(t);
    setV("");
  };

  const apply = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!invalid) onSave({ type, value: num });
  };

  return (
    <Modal open={open} onClose={onClose} title="Diskon" subtitle={`Subtotal ${rupiah(subtotal)} · Maks. ${maxRate}% (${rupiah(maxAmount)})`} size="sm"
      footer={<><button type="button" className="btn-ghost text-red-600 mr-auto" onClick={() => onSave({ type: "PERCENT", value: 0 })}>Hapus diskon</button><button type="button" className="btn-primary" disabled={invalid} onClick={() => apply()}>Terapkan</button></>}>
      <form onSubmit={apply}>
        <div className="grid grid-cols-2 rounded-xl bg-cream-100 p-1 mb-4">
          {(["PERCENT", "AMOUNT"] as const).map((t) => (
            <button key={t} type="button" onClick={() => switchType(t)} className={cn("h-9 rounded-lg text-sm font-bold transition cursor-pointer", type === t ? "bg-white text-forest-800 shadow-sm" : "text-stone-500")}>{t === "PERCENT" ? "Persen (%)" : "Nominal (Rp)"}</button>
          ))}
        </div>
        <input type="number" inputMode="numeric" min={0} value={v} onChange={(e) => setV(e.target.value)} className="input h-12 text-lg font-bold" placeholder={type === "PERCENT" ? "10" : "5000"} autoFocus />
        {invalid ? (
          <p className="text-xs text-red-600 mt-1.5">{type === "PERCENT" ? `Maksimal diskon ${maxRate}%.` : `Maksimal diskon ${rupiah(maxAmount)} (${maxRate}%).`}</p>
        ) : num > 0 ? (
          <p className="text-xs text-forest-700 font-semibold mt-1.5">Potongan: -{rupiah(preview)}</p>
        ) : null}
        <div className="flex flex-wrap gap-2 mt-3">
          {(type === "PERCENT" ? [5, 10, 15, 20, 50].filter((x) => x <= maxRate) : [2000, 5000, 10000, 20000].filter((x) => x <= maxAmount)).map((x) => (
            <button key={x} type="button" onClick={() => setV(String(x))} className="chip bg-cream-100 text-stone-700 hover:bg-teal-50 hover:text-teal-700 py-1.5 px-3 cursor-pointer">{type === "PERCENT" ? `${x}%` : rupiah(x)}</button>
          ))}
        </div>
      </form>
    </Modal>
  );
}

/* ---------------- Customer ---------------- */
function CustomerModal({ open, onClose, customers, selected, onSelect, onCreated }: { open: boolean; onClose: () => void; customers: Customer[]; selected: string | null; onSelect: (id: string | null) => void; onCreated: (c: Customer) => void }) {
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState(""); const [phone, setPhone] = useState("");
  const [err, setErr] = useState(""); const [pending, start] = useTransition();
  useEffect(() => { if (open) { setQ(""); setAdding(false); setErr(""); setName(""); setPhone(""); } }, [open]);
  const list = customers.filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase()) || c.phone?.includes(q));
  return (
    <Modal open={open} onClose={onClose} title="Pelanggan" subtitle="Pilih pelanggan untuk mengumpulkan poin" size="sm">
      {adding ? (
        <form onSubmit={(e) => { e.preventDefault(); start(async () => { try { const r = await quickAddCustomer(name, phone); if (r.ok) onCreated(r.customer); else setErr(r.error); } catch { setErr("Koneksi ke server terputus. Coba lagi."); } }); }} className="space-y-3">
          <div><label className="label">Nama</label><input value={name} onChange={(e) => setName(e.target.value)} className="input" required autoFocus /></div>
          <div><label className="label">No. HP</label><input value={phone} onChange={(e) => setPhone(e.target.value)} className="input" inputMode="tel" /></div>
          {err && <p className="text-xs text-red-600">{err}</p>}
          <div className="flex gap-2 justify-end"><button type="button" className="btn-outline" onClick={() => setAdding(false)}>Kembali</button><button className="btn-primary" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />}Simpan</button></div>
        </form>
      ) : (
        <>
          <div className="flex gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} className="input" placeholder="Cari nama / no. HP" autoFocus />
            <button onClick={() => setAdding(true)} className="btn-teal shrink-0" aria-label="Pelanggan baru"><UserPlus className="size-4" /></button>
          </div>
          <ul className="mt-3 max-h-72 overflow-y-auto -mx-2">
            <li><button onClick={() => onSelect(null)} className={cn("w-full text-left px-3 py-2.5 rounded-xl text-sm hover:bg-cream-50 cursor-pointer", !selected && "bg-teal-50 font-semibold")}>Tanpa pelanggan (umum)</button></li>
            {list.map((c) => (
              <li key={c.id}>
                <button onClick={() => onSelect(c.id)} className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-cream-50 text-left cursor-pointer", selected === c.id && "bg-teal-50")}>
                  <Avatar name={c.name} className="size-8 text-[11px]" />
                  <span className="flex-1 min-w-0"><span className="block text-sm font-semibold truncate">{c.name}</span><span className="block text-xs text-stone-500">{c.phone ?? "-"}</span></span>
                  <span className="text-xs text-stone-500">{c.points} poin</span>
                  {selected === c.id && <Check className="size-4 text-teal-600" />}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}

/* ---------------- Checkout ---------------- */
const METHOD_ICON: Record<PaymentMethod, React.ElementType> = { CASH: Banknote, QRIS: QrCode, DEBIT: CreditCard, TRANSFER: Landmark };

function CheckoutModal({ cart, totals, settings, customer, guestName, orderType, discount, orderNote, cashierName, isOnline, enqueueOfflineOrder, onClose, onDone }: {
  cart: CartItem[]; totals: ReturnType<typeof computeTotals>; settings: StoreSettings; customer: Customer | null; guestName: string; orderType: "DINE_IN" | "TAKE_AWAY";
  discount: { type: "PERCENT" | "AMOUNT"; value: number }; orderNote: string; cashierName: string; isOnline: boolean;
  enqueueOfflineOrder: (order: OutboxOrder) => Promise<void>; onClose: () => void; onDone: (r: Receipt) => void;
}) {
  const toast = useToast();
  const enabledMethods = (Object.keys(METHOD_ICON) as PaymentMethod[]).filter((m) =>
    (m === "CASH" && settings.payCash) || (m === "QRIS" && settings.payQris) || (m === "DEBIT" && settings.payDebit) || (m === "TRANSFER" && settings.payTransfer)
  );
  const [method, setMethod] = useState<PaymentMethod>(enabledMethods[0] ?? "CASH");
  const [received, setReceived] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const amount = method === "CASH" ? Number(received) || 0 : totals.total;
  const change = amount - totals.total;
  const short = method === "CASH" && amount < totals.total;
  const quick = Array.from(new Set([totals.total, Math.ceil(totals.total / 10000) * 10000, Math.ceil(totals.total / 50000) * 50000, Math.ceil(totals.total / 100000) * 100000])).slice(0, 4);

  const saveOffline = async () => {
    const now = new Date();
    const ymd = witDayKey(now).slice(2).replace(/-/g, "");
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    const code = `PPR-PWA-${ymd}-${suffix}`;
    const items = cart.map((c) => ({
      productId: c.productId,
      name: c.name,
      price: c.unitPrice,
      quantity: c.qty,
      options: c.options ? optionLabel(c.options) : null,
      note: c.note?.trim() || null,
      subtotal: c.unitPrice * c.qty,
    }));
    const displayCustomer = customer?.name || guestName.trim() || null;
    const cleanGuest = guestName.trim().slice(0, 80);
    const combinedNote = [
      cleanGuest && (!customer || cleanGuest !== customer.name) ? `Atas nama: ${cleanGuest}` : null,
      orderNote.trim() || null,
    ].filter(Boolean).join(" · ") || null;

    const receiptData: Receipt = {
      code,
      createdAt: now.toISOString(),
      cashier: cashierName,
      customer: displayCustomer,
      orderType,
      items: items.map(({ name, quantity, price, subtotal, options, note }) => ({ name, quantity, price, subtotal, options, note })),
      subtotal: totals.subtotal,
      discount: totals.discount,
      tax: totals.tax,
      service: totals.service,
      total: totals.total,
      paymentMethod: method,
      amountPaid: amount,
      change: Math.max(0, amount - totals.total),
      note: combinedNote,
      offline: true,
    };

    await enqueueOfflineOrder({
      code,
      status: "PENDING",
      createdAt: now.toISOString(),
      payload: {
        code,
        customerId: customer?.id ?? null,
        guestName: cleanGuest,
        orderType,
        subtotal: totals.subtotal,
        discount: totals.discount,
        tax: totals.tax,
        service: totals.service,
        total: totals.total,
        paymentMethod: method,
        amountPaid: amount,
        change: Math.max(0, amount - totals.total),
        note: orderNote.trim() || null,
        createdAt: now.toISOString(),
        items,
      },
      receipt: receiptData,
    });
    onDone(receiptData);
  };

  const confirm = () => {
    setError("");
    start(async () => {
      if (!isOnline || (typeof navigator !== "undefined" && !navigator.onLine)) {
        await saveOffline();
        return;
      }
      try {
        const res = await checkoutAction({
          items: cart.map((c) => ({ productId: c.productId, quantity: c.qty, options: c.options, note: c.note })),
          discountType: discount.type, discountValue: discount.value, paymentMethod: method, amountPaid: amount,
          customerId: customer?.id ?? null, guestName, orderType, note: orderNote,
        });
        if (res.ok) onDone(res.receipt);
        else { setError(res.error); toast("error", "Pembayaran gagal", res.error); }
      } catch {
        // Network failure during checkout: persist locally so cashier is never blocked
        await saveOffline();
      }
    });
  };

  return (
    <Modal open onClose={() => !pending && onClose()} title="Pembayaran" subtitle={`${orderType === "TAKE_AWAY" ? "Bawa Pulang" : "Makan di Tempat"}${customer ? ` · ${customer.name}` : guestName.trim() ? ` · a.n. ${guestName.trim()}` : ""}`} size="xl"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2 w-full">
          <button type="button" onClick={onClose} disabled={pending} className="btn-outline h-12 px-5">Batal</button>
          <button onClick={confirm} disabled={pending || short} className="btn-primary flex-1 sm:flex-none sm:min-w-[260px] h-12 text-base rounded-xl">
            {pending ? <><Loader2 className="size-5 animate-spin" />Memproses…</> : <><Check className="size-5" />Konfirmasi Pembayaran · {rupiah(totals.total)}</>}
          </button>
        </div>
      }>
      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2">
          <h3 className="text-sm font-bold text-forest-900 mb-2">Ringkasan Pesanan</h3>
          <ul className="rounded-2xl border border-cream-200 divide-y divide-cream-100 max-h-64 overflow-y-auto">
            {cart.map((c) => (
              <li key={c.key} className="flex gap-3 p-3">
                <ProductImage p={c} className="size-11 rounded-lg shrink-0" sizes="44px" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-forest-900 truncate">{c.name}</p>
                  <p className="text-[11px] text-stone-500 truncate">{[c.options && optionLabel(c.options), c.note].filter(Boolean).join(" · ") || `${c.qty} x ${rupiah(c.unitPrice)}`}</p>
                </div>
                <div className="text-right"><p className="text-sm font-bold">{rupiah(c.unitPrice * c.qty)}</p><p className="text-[11px] text-stone-500">x{c.qty}</p></div>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-1.5 text-sm">
            <div className="flex justify-between"><span className="text-stone-500">Subtotal</span><span>{rupiah(totals.subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-stone-500">Diskon</span><span className="text-red-600">-{rupiah(totals.discount)}</span></div>
            {settings.serviceRate > 0 && <div className="flex justify-between"><span className="text-stone-500">Layanan ({settings.serviceRate}%)</span><span>{rupiah(totals.service)}</span></div>}
            <div className="flex justify-between"><span className="text-stone-500">Pajak ({settings.taxRate}%)</span><span>{rupiah(totals.tax)}</span></div>
            <div className="flex justify-between items-baseline pt-2 border-t border-dashed border-cream-300"><span className="font-bold">Total</span><span className="text-2xl font-extrabold text-forest-900">{rupiah(totals.total)}</span></div>
          </div>
        </div>

        <div className="lg:col-span-3 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-forest-900 mb-2">Metode Pembayaran</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {enabledMethods.map((m) => {
                const I = METHOD_ICON[m]; const active = method === m;
                return (
                  <button key={m} onClick={() => setMethod(m)} aria-pressed={active}
                    className={cn("h-20 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-xs font-semibold transition cursor-pointer",
                      active ? "border-coffee-500 bg-coffee-50 text-coffee-700 shadow-sm" : "border-cream-200 bg-cream-50 text-stone-600 hover:border-coffee-300")}>
                    <I className="size-6" />{PAYMENT_LABEL[m]}
                  </button>
                );
              })}
            </div>
          </div>

          {method === "CASH" ? (
            <div>
              <label htmlFor="received" className="text-sm font-bold text-forest-900 mb-2 block">Uang Diterima</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-stone-400">Rp</span>
                <input id="received" type="number" inputMode="numeric" min={0} value={received} onChange={(e) => setReceived(e.target.value)} autoFocus
                  className="input h-14 pl-12 text-2xl font-extrabold" placeholder="0" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
                {quick.map((v, i) => (
                  <button key={v} onClick={() => setReceived(String(v))} className="btn-outline h-10 text-xs">{i === 0 ? "Uang pas" : rupiah(v)}</button>
                ))}
              </div>
              <div className={cn("mt-4 rounded-2xl p-4 flex justify-between items-center", short ? "bg-red-50" : "bg-forest-50")}>
                <span className={cn("text-sm font-semibold", short ? "text-red-700" : "text-forest-700")}>{short ? "Kurang" : "Kembalian"}</span>
                <span className={cn("text-2xl font-extrabold", short ? "text-red-700" : "text-forest-800")}>{rupiah(Math.abs(change))}</span>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-ocean-50 p-5 text-center">
              {method === "QRIS" && settings.qrisImage ? (
                <div className="relative mx-auto size-40 rounded-xl overflow-hidden bg-white border border-cream-200">
                  <Image src={settings.qrisImage} alt="QRIS Toko" fill sizes="160px" className="object-contain p-1.5" />
                </div>
              ) : method === "QRIS" ? <QrCode className="size-16 mx-auto text-ocean-600" /> : method === "DEBIT" ? <CreditCard className="size-14 mx-auto text-ocean-600" /> : <Landmark className="size-14 mx-auto text-ocean-600" />}
              <p className="mt-2 text-sm text-ocean-600 font-semibold">
                {method === "QRIS" ? `Scan QRIS — ${settings.qrisMerchantName}` : method === "DEBIT" ? "Proses pembayaran di mesin EDC" : settings.bankAccountNumber ? `${settings.bankName} · ${settings.bankAccountNumber} (a.n. ${settings.bankAccountHolder})` : "Verifikasi transfer masuk ke rekening toko"}
              </p>
              <p className="text-2xl font-extrabold text-forest-900 mt-1">{rupiah(totals.total)}</p>
            </div>
          )}

          {error && <p role="alert" className="text-sm text-red-700 bg-red-50 rounded-xl px-3 py-2">{error}</p>}
        </div>
      </div>
    </Modal>
  );
}
