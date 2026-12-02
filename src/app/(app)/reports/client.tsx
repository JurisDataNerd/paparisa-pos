"use client";

import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { cn, compactRupiah, PAYMENT_LABEL, rupiah } from "@/lib/format";

type Point = { key: string; label: string; sales: number; orders: number; expenses: number };

export function ReportsClient({ mode, period, years, series, byMethod, byCategory }: {
  mode: "month" | "year";
  period: string;
  years: number[];
  series: Point[];
  byMethod: { method: string; count: number; total: number }[];
  byCategory: { category: string; qty: number; total: number }[];
}) {
  const router = useRouter();
  const totalSales = series.reduce((a, b) => a + b.sales, 0);
  const totalExpenses = series.reduce((a, b) => a + b.expenses, 0);
  const totalOrders = series.reduce((a, b) => a + b.orders, 0);
  const netProfit = totalSales - totalExpenses;

  const setFilter = (nextMode: "month" | "year", nextPeriod?: string) => {
    const p = nextPeriod ?? (nextMode === "year" ? period.slice(0, 4) : `${period.slice(0, 4)}-${String(new Date().getMonth() + 1).padStart(2, "0")}`);
    router.push(`/reports?mode=${nextMode}&period=${p}`);
  };

  const exportCsv = () => {
    const rows = [
      [mode === "year" ? "Bulan" : "Tanggal", "Penjualan", "Pengeluaran", "Laba Bersih", "Transaksi"],
      ...series.map((d) => [d.key, d.sales, d.expenses, d.sales - d.expenses, d.orders]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a");
    a.href = url; a.download = `laporan-paparisa-${mode}-${period}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6">
      <PageHeader
        title="Reports"
        subtitle={mode === "year" ? `Laporan keuangan & penjualan tahunan (${period}).` : `Laporan keuangan & penjualan bulanan (${period}).`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl bg-white border border-cream-200 p-1">
              <button onClick={() => setFilter("month")}
                className={cn("px-3 h-8 rounded-lg text-xs font-bold transition cursor-pointer", mode === "month" ? "bg-forest-700 text-white" : "text-stone-500")}>
                Per Bulan
              </button>
              <button onClick={() => setFilter("year")}
                className={cn("px-3 h-8 rounded-lg text-xs font-bold transition cursor-pointer", mode === "year" ? "bg-forest-700 text-white" : "text-stone-500")}>
                Per Tahun
              </button>
            </div>

            {mode === "month" ? (
              <input type="month" value={period} onChange={(e) => e.target.value && setFilter("month", e.target.value)} className="input h-10 w-44" />
            ) : (
              <select value={period} onChange={(e) => setFilter("year", e.target.value)} className="input h-10 w-32">
                {years.map((y) => <option key={y} value={String(y)}>Tahun {y}</option>)}
              </select>
            )}

            <button onClick={exportCsv} className="btn-outline"><Download className="size-4" />Export CSV</button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="card p-5"><p className="text-xs font-semibold text-stone-500">Total Penjualan</p><p className="text-2xl font-extrabold text-forest-900 mt-1">{rupiah(totalSales)}</p></div>
        <div className="card p-5"><p className="text-xs font-semibold text-stone-500">Total Pengeluaran</p><p className="text-2xl font-extrabold text-coffee-700 mt-1">{rupiah(totalExpenses)}</p></div>
        <div className="card p-5"><p className="text-xs font-semibold text-stone-500">Laba Bersih</p><p className={cn("text-2xl font-extrabold mt-1", netProfit >= 0 ? "text-forest-700" : "text-red-600")}>{rupiah(netProfit)}</p></div>
        <div className="card p-5"><p className="text-xs font-semibold text-stone-500">Total Transaksi</p><p className="text-2xl font-extrabold text-teal-700 mt-1">{totalOrders}</p></div>
      </div>

      <div className="card p-5">
        <h3 className="font-bold text-forest-900 mb-4">
          {mode === "year" ? `Penjualan vs Pengeluaran Bulanan (${period})` : `Penjualan vs Pengeluaran Harian (${period})`}
        </h3>
        <div className="h-72 -ml-2">
          <ResponsiveContainer width="100%" height={288}>
            <BarChart key={`${mode}-${period}`} data={series} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
              <CartesianGrid stroke="#efe7d8" strokeDasharray="4 4" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#78716c" }} interval={mode === "month" ? 3 : 0} />
              <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#78716c" }} tickFormatter={(v) => compactRupiah(v)} width={76} />
              <Tooltip formatter={(v: number) => rupiah(v)} />
              <Bar dataKey="sales" name="Penjualan" fill="#1b4d33" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="expenses" name="Pengeluaran" fill="#c4a184" radius={[6, 6, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="card p-5">
          <h3 className="font-bold text-forest-900 mb-3">Metode Pembayaran ({period})</h3>
          {byMethod.length === 0 ? <p className="text-sm text-stone-500 py-4">Belum ada transaksi pada periode ini.</p> : (
            <div className="space-y-3">
              {byMethod.map((m) => (
                <div key={m.method} className="flex items-center justify-between text-sm border-b border-cream-100 pb-2 last:border-0">
                  <div><p className="font-bold text-forest-900">{PAYMENT_LABEL[m.method] ?? m.method}</p><p className="text-xs text-stone-500">{m.count} transaksi</p></div>
                  <p className="font-extrabold text-forest-800">{rupiah(m.total)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="card p-5">
          <h3 className="font-bold text-forest-900 mb-3">Penjualan per Kategori ({period})</h3>
          {byCategory.length === 0 ? <p className="text-sm text-stone-500 py-4">Belum ada penjualan pada periode ini.</p> : (
            <div className="space-y-3">
              {byCategory.map((c) => (
                <div key={c.category} className="flex items-center justify-between text-sm border-b border-cream-100 pb-2 last:border-0">
                  <div><p className="font-bold text-forest-900">{c.category}</p><p className="text-xs text-stone-500">{c.qty} terjual</p></div>
                  <p className="font-extrabold text-coffee-700">{rupiah(c.total)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
