"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowDownCircle, ArrowUpCircle, Boxes, Search, SlidersHorizontal } from "lucide-react";
import { EmptyState, Modal, PageHeader, Spinner, useToast } from "@/components/ui";
import { cn, fmtDateTime } from "@/lib/format";
import { adjustStockAction } from "./actions";

type InvProd = { id: string; name: string; sku: string | null; category: string; stock: number; lowStockThreshold: number };
type Movement = { id: string; productName: string; type: string; quantity: number; note: string | null; userName: string; createdAt: string };

export function InventoryClient({ products, movements }: { products: InvProd[]; movements: Movement[] }) {
  const toast = useToast();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [onlyLow, setOnlyLow] = useState(false);
  const [adjusting, setAdjusting] = useState<InvProd | null>(null);
  const [type, setType] = useState<"IN" | "OUT" | "ADJUST">("IN");
  const [qty, setQty] = useState("10");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();

  const lowCount = products.filter((p) => p.stock <= p.lowStockThreshold).length;
  const outCount = products.filter((p) => p.stock <= 0).length;

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return products.filter((p) => (!onlyLow || p.stock <= p.lowStockThreshold) && (!term || p.name.toLowerCase().includes(term) || p.sku?.toLowerCase().includes(term)));
  }, [products, q, onlyLow]);

  const openAdjust = (p: InvProd) => { setAdjusting(p); setType("IN"); setQty("10"); setNote(""); };

  const onSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjusting) return;
    start(async () => {
      const res = await adjustStockAction({ productId: adjusting.id, type, quantity: Number(qty) || 0, note });
      if ("error" in res && res.error) toast("error", res.error);
      else { toast("success", `Stok ${adjusting.name} diperbarui`); setAdjusting(null); router.refresh(); }
    });
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6">
      <PageHeader title="Inventaris" subtitle="Pantau stok produk dan riwayat mutasi barang." />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-5"><p className="text-xs font-semibold text-stone-500">Produk Terlacak</p><p className="text-2xl font-extrabold text-forest-900 mt-1">{products.length}</p></div>
        <div className="card p-5"><p className="text-xs font-semibold text-stone-500">Stok Rendah</p><p className="text-2xl font-extrabold text-amber-600 mt-1">{lowCount}</p></div>
        <div className="card p-5"><p className="text-xs font-semibold text-stone-500">Habis</p><p className="text-2xl font-extrabold text-red-600 mt-1">{outCount}</p></div>
      </div>

      <div className="grid xl:grid-cols-3 gap-6">
        <div className="card xl:col-span-2 overflow-hidden">
          <div className="p-4 border-b border-cream-200 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-stone-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari produk…" className="input pl-9" />
            </div>
            <button onClick={() => setOnlyLow(!onlyLow)} className={cn("btn h-10 text-xs", onlyLow ? "bg-amber-100 text-amber-800" : "btn-outline")}>
              <AlertTriangle className="size-4" />Stok Rendah ({lowCount})
            </button>
          </div>
          {filtered.length === 0 ? (
            <EmptyState icon={Boxes} title="Tidak ada produk" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px]">
                <thead className="bg-cream-50 border-b border-cream-200">
                  <tr><th className="th">Produk</th><th className="th">Kategori</th><th className="th text-center">Stok</th><th className="th text-center">Min</th><th className="th text-right">Aksi</th></tr>
                </thead>
                <tbody>
                  {filtered.map((p) => (
                    <tr key={p.id} className="border-b border-cream-100 last:border-0 hover:bg-cream-50/60">
                      <td className="td"><p className="font-bold text-forest-900">{p.name}</p><p className="text-xs text-stone-400">{p.sku || "-"}</p></td>
                      <td className="td">{p.category}</td>
                      <td className="td text-center">
                        <span className={cn("chip", p.stock <= 0 ? "bg-red-50 text-red-600" : p.stock <= p.lowStockThreshold ? "bg-amber-50 text-amber-700" : "bg-forest-50 text-forest-700")}>
                          {p.stock}
                        </span>
                      </td>
                      <td className="td text-center text-stone-500">{p.lowStockThreshold}</td>
                      <td className="td text-right"><button onClick={() => openAdjust(p)} className="btn-outline h-8 px-3 text-xs"><SlidersHorizontal className="size-3.5" />Sesuaikan</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card p-5">
          <h3 className="font-bold text-forest-900 mb-4">Riwayat Mutasi Terbaru</h3>
          <ul className="space-y-3 max-h-[540px] overflow-y-auto scrollbar-thin pr-1">
            {movements.map((m) => (
              <li key={m.id} className="flex items-start gap-3 pb-3 border-b border-cream-100 last:border-0">
                <span className={cn("grid place-items-center size-8 rounded-lg shrink-0 mt-0.5", m.quantity >= 0 ? "bg-forest-50 text-forest-600" : "bg-red-50 text-red-600")}>
                  {m.quantity >= 0 ? <ArrowUpCircle className="size-4" /> : <ArrowDownCircle className="size-4" />}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between gap-2">
                    <p className="text-sm font-bold text-forest-900 truncate">{m.productName}</p>
                    <span className={cn("text-xs font-extrabold", m.quantity >= 0 ? "text-forest-700" : "text-red-600")}>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</span>
                  </div>
                  <p className="text-xs text-stone-500">{m.type} · {m.userName}{m.note ? ` · ${m.note}` : ""}</p>
                  <p className="text-[11px] text-stone-400">{fmtDateTime(m.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <Modal open={!!adjusting} onClose={() => !pending && setAdjusting(null)} title={`Sesuaikan Stok: ${adjusting?.name}`} subtitle={`Stok saat ini: ${adjusting?.stock}`} size="sm">
        <form onSubmit={onSave} className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {([["IN", "Stok Masuk"], ["OUT", "Stok Keluar"], ["ADJUST", "Set Stok"]] as const).map(([v, l]) => (
              <button key={v} type="button" onClick={() => setType(v)}
                className={cn("h-10 rounded-xl border text-xs font-bold transition cursor-pointer", type === v ? "border-forest-600 bg-forest-50 text-forest-800" : "border-cream-200 text-stone-600")}>
                {l}
              </button>
            ))}
          </div>
          <div><label className="label">{type === "ADJUST" ? "Stok Baru" : "Jumlah"}</label><input type="number" min={0} value={qty} onChange={(e) => setQty(e.target.value)} className="input" required autoFocus /></div>
          <div><label className="label">Catatan (opsional)</label><input value={note} onChange={(e) => setNote(e.target.value)} className="input" placeholder="mis. Restock supplier" /></div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-outline" onClick={() => setAdjusting(null)}>Batal</button>
            <button className="btn-primary" disabled={pending}>{pending && <Spinner />}Simpan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
