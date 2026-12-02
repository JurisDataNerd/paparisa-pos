import Link from "next/link";
import Image from "next/image";
import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, Banknote, Coffee, PackageX, ReceiptText, ShoppingBag, TrendingUp } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/auth";
import { cn, fmtTime, PAYMENT_LABEL, pctChange, rupiah, witDayKey, witDayStart, fmtDate } from "@/lib/format";
import { SalesChart } from "./sales-chart";

export const dynamic = "force-dynamic";

function Delta({ value, suffix = "vs kemarin" }: { value: number; suffix?: string }) {
  const up = value >= 0;
  return (
    <span className="flex items-center gap-1.5 text-xs">
      <span className={cn("chip", up ? "bg-forest-50 text-forest-600" : "bg-red-50 text-red-600")}>
        {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}{Math.abs(value).toFixed(1)}%
      </span>
      <span className="text-stone-500">{suffix}</span>
    </span>
  );
}

function Kpi({ title, value, icon: I, tone, children }: { title: string; value: string; icon: React.ElementType; tone: string; children: React.ReactNode }) {
  return (
    <div className="card p-5 hover:-translate-y-0.5 hover:shadow-pop transition-all duration-200">
      <div className="flex items-start justify-between">
        <p className="text-sm font-semibold text-stone-500">{title}</p>
        <span className={cn("grid place-items-center size-11 rounded-2xl", tone)}><I className="size-5" /></span>
      </div>
      <p className="mt-2 text-2xl sm:text-[28px] font-extrabold tracking-tight text-forest-900">{value}</p>
      <div className="mt-3">{children}</div>
    </div>
  );
}

export default async function DashboardPage() {
  await requirePage();
  const now = new Date();
  const today = witDayStart(now);
  const yesterday = witDayStart(now, -1);
  const sameTimeYesterday = new Date(now.getTime() - 86400000);
  const from30 = witDayStart(now, -29);
  const from7 = witDayStart(now, -6);

  const paid = { status: "PAID" };
  const [todayAgg, yAgg, activeProducts, unavailable, orders30, top, recent, tracked] = await Promise.all([
    prisma.order.aggregate({ where: { ...paid, createdAt: { gte: today } }, _sum: { total: true }, _count: true }),
    prisma.order.aggregate({ where: { ...paid, createdAt: { gte: yesterday, lt: sameTimeYesterday } }, _sum: { total: true }, _count: true }),
    prisma.product.count({ where: { isAvailable: true } }),
    prisma.product.count({ where: { OR: [{ isAvailable: false }, { trackStock: true, stock: { lte: 0 } }] } }),
    prisma.order.findMany({ where: { ...paid, createdAt: { gte: from30 } }, select: { total: true, createdAt: true } }),
    prisma.orderItem.groupBy({ by: ["productId"], where: { order: { ...paid, createdAt: { gte: from7 } } }, _sum: { quantity: true, subtotal: true }, orderBy: { _sum: { quantity: "desc" } }, take: 5 }),
    prisma.order.findMany({ where: paid, orderBy: { createdAt: "desc" }, take: 6, include: { cashier: { select: { name: true } }, _count: { select: { items: true } } } }),
    prisma.product.findMany({ where: { trackStock: true }, include: { category: { select: { name: true } } }, orderBy: { stock: "asc" } }),
  ]);

  const todaySales = todayAgg._sum.total ?? 0;
  const ySales = yAgg._sum.total ?? 0;
  const aov = todayAgg._count ? todaySales / todayAgg._count : 0;
  const yAov = yAgg._count ? ySales / yAgg._count : 0;

  const byDay = new Map<string, { sales: number; orders: number }>();
  for (let i = 29; i >= 0; i--) byDay.set(witDayKey(witDayStart(now, -i)), { sales: 0, orders: 0 });
  for (const o of orders30) {
    const d = byDay.get(witDayKey(o.createdAt));
    if (d) { d.sales += o.total; d.orders++; }
  }
  const chart = [...byDay.entries()].map(([key, v]) => ({ key, label: fmtDate(new Date(key + "T03:00:00Z"), { day: "numeric", month: "short" }), ...v }));
  const week = chart.slice(-7).reduce((a, b) => a + b.sales, 0);

  const topProducts = await prisma.product.findMany({ where: { id: { in: top.map((t) => t.productId) } }, select: { id: true, name: true, image: true, category: { select: { name: true } } } });
  const best = top.map((t) => ({ ...topProducts.find((p) => p.id === t.productId)!, qty: t._sum.quantity ?? 0, revenue: t._sum.subtotal ?? 0 }));
  const maxQty = Math.max(1, ...best.map((b) => b.qty));
  const lowStock = tracked.filter((p) => p.stock <= p.lowStockThreshold).slice(0, 6);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-forest-900">Dasbor</h1>
          <p className="text-sm text-stone-500 mt-1">Ringkasan operasional Paparisa Coffee hari ini.</p>
        </div>
        <Link href="/pos" className="btn-primary h-11"><ShoppingBag className="size-4" />Buka Kasir</Link>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-label="Indikator utama">
        <Kpi title="Penjualan Hari Ini" value={rupiah(todaySales)} icon={Banknote} tone="bg-forest-50 text-forest-600"><Delta value={pctChange(todaySales, ySales)} /></Kpi>
        <Kpi title="Total Pesanan" value={`${todayAgg._count} transaksi`} icon={ReceiptText} tone="bg-ocean-50 text-ocean-600"><Delta value={pctChange(todayAgg._count, yAgg._count)} /></Kpi>
        <Kpi title="Total Produk" value={`${activeProducts} aktif`} icon={Coffee} tone="bg-coffee-50 text-coffee-600">
          <span className="flex items-center gap-1.5 text-xs">
            <span className={cn("chip", unavailable ? "bg-amber-50 text-amber-700" : "bg-forest-50 text-forest-600")}><PackageX className="size-3.5" />{unavailable}</span>
            <span className="text-stone-500">tidak tersedia</span>
          </span>
        </Kpi>
        <Kpi title="Rata-rata Transaksi" value={rupiah(aov)} icon={TrendingUp} tone="bg-teal-50 text-teal-600"><Delta value={pctChange(aov, yAov)} /></Kpi>
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="card p-5 xl:col-span-2">
          <SalesChart data={chart} weekTotal={week} />
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-forest-900">Produk Terlaris</h3>
              <p className="text-xs text-stone-500">7 hari terakhir</p>
            </div>
            <Link href="/reports" className="text-xs font-semibold text-teal-600 hover:underline">Laporan</Link>
          </div>
          {best.length === 0 ? <p className="text-sm text-stone-500 py-10 text-center">Belum ada penjualan.</p> : (
            <ol className="space-y-3.5">
              {best.map((b, i) => (
                <li key={b.id} className="flex items-center gap-3">
                  <span className="relative size-12 rounded-xl overflow-hidden bg-cream-100 shrink-0 grid place-items-center">
                    {b.image ? <Image src={b.image} alt={b.name} fill sizes="48px" className="object-cover" /> : <Coffee className="size-5 text-coffee-500" />}
                    <span className="absolute top-0 left-0 size-5 grid place-items-center rounded-br-lg bg-forest-700 text-white text-[10px] font-bold">{i + 1}</span>
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between gap-2"><p className="text-sm font-bold text-forest-900 truncate">{b.name}</p><p className="text-xs font-semibold text-stone-600 shrink-0">{b.qty} terjual</p></div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-cream-200 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-teal-500 to-forest-600" style={{ width: `${(b.qty / maxQty) * 100}%` }} /></div>
                    <p className="text-[11px] text-stone-500 mt-1">{b.category.name} · {rupiah(b.revenue)}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="card xl:col-span-2 overflow-hidden">
          <div className="flex items-center justify-between p-5 pb-3">
            <h3 className="font-bold text-forest-900">Transaksi Terbaru</h3>
            <Link href="/orders" className="flex items-center gap-1 text-xs font-semibold text-teal-600 hover:underline">Semua pesanan <ArrowRight className="size-3.5" /></Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead className="bg-cream-50 border-y border-cream-200"><tr><th className="th">No. Order</th><th className="th">Waktu</th><th className="th">Kasir</th><th className="th">Metode</th><th className="th text-right">Total</th></tr></thead>
              <tbody>
                {recent.map((o) => (
                  <tr key={o.id} className="border-b border-cream-100 last:border-0 hover:bg-cream-50/60 transition">
                    <td className="td"><Link href={`/orders?q=${o.code}`} className="font-semibold text-forest-800 hover:text-teal-600">{o.code}</Link><p className="text-xs text-stone-500">{o._count.items} item</p></td>
                    <td className="td">{fmtTime(o.createdAt)} <span className="text-xs text-stone-400">{fmtDate(o.createdAt, { day: "numeric", month: "short" })}</span></td>
                    <td className="td">{o.cashier.name}</td>
                    <td className="td"><span className="chip bg-teal-50 text-teal-700">{PAYMENT_LABEL[o.paymentMethod]}</span></td>
                    <td className="td text-right font-bold text-forest-900">{rupiah(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-forest-900 flex items-center gap-2">Peringatan Stok Menipis {lowStock.length > 0 && <span className="chip bg-amber-50 text-amber-700">{lowStock.length}</span>}</h3>
            <Link href="/inventory" className="text-xs font-semibold text-teal-600 hover:underline">Kelola stok</Link>
          </div>
          {lowStock.length === 0 ? (
            <div className="text-center py-8"><p className="text-sm font-semibold text-forest-700">Semua stok aman ✓</p></div>
          ) : (
            <ul className="space-y-2.5">
              {lowStock.map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-xl border border-cream-200 p-3">
                  <span className={cn("grid place-items-center size-9 rounded-xl shrink-0", p.stock <= 0 ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-600")}><AlertTriangle className="size-4" /></span>
                  <div className="flex-1 min-w-0"><p className="text-sm font-bold text-forest-900 truncate">{p.name}</p><p className="text-xs text-stone-500">{p.category.name} · min. {p.lowStockThreshold}</p></div>
                  <span className={cn("text-sm font-extrabold", p.stock <= 0 ? "text-red-600" : "text-amber-600")}>{p.stock}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
