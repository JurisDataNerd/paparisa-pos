"use client";

import { useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cn, compactRupiah, rupiah } from "@/lib/format";

type Point = { key: string; label: string; sales: number; orders: number };

export function SalesChart({ data, weekTotal }: { data: Point[]; weekTotal: number }) {
  const [range, setRange] = useState<7 | 30>(7);
  const shown = data.slice(-range);
  const total = shown.reduce((a, b) => a + b.sales, 0);
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="font-bold text-forest-900">Ringkasan Penjualan</h3>
          <p className="text-xs text-stone-500">Total {range} hari: <b className="text-forest-800">{rupiah(range === 7 ? weekTotal : total)}</b></p>
        </div>
        <div className="flex rounded-xl bg-cream-100 p-1" role="tablist">
          {[7, 30].map((r) => (
            <button key={r} role="tab" aria-selected={range === r} onClick={() => setRange(r as 7 | 30)}
              className={cn("px-3 h-8 rounded-lg text-xs font-bold transition cursor-pointer", range === r ? "bg-white text-forest-800 shadow-sm" : "text-stone-500 hover:text-forest-700")}>
              {r} hari
            </button>
          ))}
        </div>
      </div>
      <div className="h-72 -ml-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={shown} margin={{ top: 14, right: 20, left: 4, bottom: 0 }}>
            <defs>
              <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#17767a" stopOpacity={0.28} />
                <stop offset="100%" stopColor="#17767a" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#efe7d8" strokeDasharray="4 4" vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#78716c" }} interval={range === 30 ? 4 : 0} />
            <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#78716c" }} tickFormatter={(v) => compactRupiah(v)} width={78} />
            <Tooltip
              cursor={{ stroke: "#17767a", strokeDasharray: "4 4" }}
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <div className="card shadow-pop px-3 py-2 text-xs">
                    <p className="font-bold text-forest-900">{(payload[0].payload as Point).label}</p>
                    <p className="text-teal-700 font-semibold">{rupiah(payload[0].value as number)}</p>
                    <p className="text-stone-500">{(payload[0].payload as Point).orders} transaksi</p>
                  </div>
                ) : null
              }
            />
            <Area type="monotone" dataKey="sales" stroke="#105e62" strokeWidth={2.5} fill="url(#salesFill)" activeDot={{ r: 5, fill: "#1b4d33", stroke: "#fff", strokeWidth: 2 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
