"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { ConfirmDialog, EmptyState, Modal, PageHeader, Spinner, useToast } from "@/components/ui";
import { fmtDate, rupiah } from "@/lib/format";
import { deleteExpenseAction, saveExpenseAction } from "./actions";

const EXPENSE_CATS = ["Bahan Baku", "Utilitas", "Kemasan", "Perawatan", "Gaji", "Sewa", "Marketing", "Lainnya"];
type Exp = { id: string; title: string; category: string; amount: number; date: string; dateKey: string; note: string | null; userName: string };

export function ExpensesClient({ expenses, todayKey }: { expenses: Exp[]; todayKey: string }) {
  const toast = useToast();
  const router = useRouter();
  const [month, setMonth] = useState(todayKey.slice(0, 7));
  const [cat, setCat] = useState("ALL");
  const [editing, setEditing] = useState<Partial<Exp> | null>(null);
  const [deleting, setDeleting] = useState<Exp | null>(null);
  const [pending, start] = useTransition();

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Bahan Baku");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayKey);
  const [note, setNote] = useState("");

  const openModal = (e?: Exp) => {
    setEditing(e ?? {});
    setTitle(e?.title ?? "");
    setCategory(e?.category ?? "Bahan Baku");
    setAmount(e ? String(e.amount) : "");
    setDate(e?.dateKey ?? todayKey);
    setNote(e?.note ?? "");
  };

  const filtered = useMemo(() => expenses.filter((e) => (!month || e.dateKey.startsWith(month)) && (cat === "ALL" || e.category === cat)), [expenses, month, cat]);
  const monthTotal = filtered.reduce((a, b) => a + b.amount, 0);
  const todayTotal = expenses.filter((e) => e.dateKey === todayKey).reduce((a, b) => a + b.amount, 0);
  const topCat = useMemo(() => {
    const m: Record<string, number> = {};
    for (const e of filtered) m[e.category] = (m[e.category] ?? 0) + e.amount;
    return Object.entries(m).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "-";
  }, [filtered]);

  const onSave = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await saveExpenseAction({ id: editing?.id, title, category, amount: Number(amount) || 0, date, note });
      if ("error" in res && res.error) toast("error", res.error);
      else { toast("success", editing?.id ? "Pengeluaran diperbarui" : "Pengeluaran dicatat"); setEditing(null); router.refresh(); }
    });
  };

  const onDelete = () => {
    if (!deleting) return;
    start(async () => {
      const res = await deleteExpenseAction(deleting.id);
      if ("error" in res && res.error) toast("error", res.error);
      else { toast("success", "Pengeluaran dihapus"); setDeleting(null); router.refresh(); }
    });
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6">
      <PageHeader title="Pengeluaran" subtitle="Catat dan pantau pengeluaran operasional toko."
        actions={<button onClick={() => openModal()} className="btn-primary"><Plus className="size-4" />Catat Pengeluaran</button>} />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="card p-5"><p className="text-xs font-semibold text-stone-500">Total Periode</p><p className="text-2xl font-extrabold text-forest-900 mt-1">{rupiah(monthTotal)}</p></div>
        <div className="card p-5"><p className="text-xs font-semibold text-stone-500">Hari Ini</p><p className="text-2xl font-extrabold text-coffee-700 mt-1">{rupiah(todayTotal)}</p></div>
        <div className="card p-5"><p className="text-xs font-semibold text-stone-500">Jumlah Catatan</p><p className="text-2xl font-extrabold text-teal-700 mt-1">{filtered.length}</p></div>
        <div className="card p-5"><p className="text-xs font-semibold text-stone-500">Kategori Terbesar</p><p className="text-xl font-extrabold text-forest-900 mt-1 truncate">{topCat}</p></div>
      </div>

      <div className="card overflow-hidden">
        <div className="p-4 border-b border-cream-200 flex flex-wrap gap-3">
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="input w-44" />
          <select value={cat} onChange={(e) => setCat(e.target.value)} className="input w-48">
            <option value="ALL">Semua Kategori</option>
            {EXPENSE_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        {filtered.length === 0 ? (
          <EmptyState icon={Wallet} title="Belum ada pengeluaran" message="Catat pengeluaran untuk melacak laba bersih." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-cream-50 border-b border-cream-200">
                <tr><th className="th">Tanggal</th><th className="th">Keterangan</th><th className="th">Kategori</th><th className="th hidden xl:table-cell">Dicatat oleh</th><th className="th text-right">Nominal</th><th className="th text-right">Aksi</th></tr>
              </thead>
              <tbody>
                {filtered.map((e) => (
                  <tr key={e.id} className="border-b border-cream-100 last:border-0 hover:bg-cream-50/60">
                    <td className="td text-xs whitespace-nowrap">{fmtDate(e.date)}</td>
                    <td className="td"><p className="font-bold text-forest-900">{e.title}</p>{e.note && <p className="text-xs text-stone-500">{e.note}</p>}</td>
                    <td className="td"><span className="chip bg-coffee-50 text-coffee-700">{e.category}</span></td>
                    <td className="td text-xs text-stone-500 hidden xl:table-cell">{e.userName}</td>
                    <td className="td text-right font-bold text-forest-900 whitespace-nowrap">{rupiah(e.amount)}</td>
                    <td className="td text-right whitespace-nowrap">
                      <div className="inline-flex gap-1">
                        <button onClick={() => openModal(e)} aria-label={`Edit ${e.title}`} className="btn-ghost h-8 px-2 text-xs"><Pencil className="size-3.5" /></button>
                        <button onClick={() => setDeleting(e)} aria-label={`Hapus ${e.title}`} className="btn-ghost h-8 px-2 text-xs text-red-600 hover:bg-red-50"><Trash2 className="size-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={!!editing} onClose={() => !pending && setEditing(null)} title={editing?.id ? "Edit Pengeluaran" : "Catat Pengeluaran"} size="sm">
        <form onSubmit={onSave} className="space-y-4">
          <div><label className="label">Keterangan</label><input value={title} onChange={(e) => setTitle(e.target.value)} className="input" placeholder="mis. Susu segar 20L" required autoFocus /></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Kategori</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="input">
                {EXPENSE_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div><label className="label">Tanggal</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" required /></div>
          </div>
          <div><label className="label">Nominal (Rp)</label><input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} className="input" required /></div>
          <div><label className="label">Catatan (opsional)</label><textarea value={note} onChange={(e) => setNote(e.target.value)} className="input h-20 py-2 resize-none" /></div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-outline" onClick={() => setEditing(null)}>Batal</button>
            <button className="btn-primary" disabled={pending}>{pending && <Spinner />}Simpan</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={onDelete} danger loading={pending}
        title={`Hapus "${deleting?.title}"?`} confirmLabel="Hapus" />
    </div>
  );
}
