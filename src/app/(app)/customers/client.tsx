"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { ConfirmDialog, EmptyState, Modal, PageHeader, Spinner, useToast } from "@/components/ui";
import { Avatar } from "@/components/shell";
import { fmtDate, fmtDateTime, rupiah } from "@/lib/format";
import { deleteCustomerAction, saveCustomerAction } from "./actions";

type Cust = {
  id: string; name: string; phone: string | null; email: string | null; points: number; notes: string | null;
  createdAt: string; orderCount: number; totalSpent: number;
  recentOrders: { id: string; code: string; total: number; createdAt: string }[];
};

export function CustomersClient({ customers, canDelete, initialQuery }: { customers: Cust[]; canDelete: boolean; initialQuery: string }) {
  const toast = useToast();
  const router = useRouter();
  const [q, setQ] = useState(initialQuery);
  const [editing, setEditing] = useState<Partial<Cust> | null>(null);
  const [viewing, setViewing] = useState<Cust | null>(null);
  const [deleting, setDeleting] = useState<Cust | null>(null);
  const [pending, start] = useTransition();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [points, setPoints] = useState("0");
  const [notes, setNotes] = useState("");

  const openModal = (c?: Cust) => {
    setEditing(c ?? {});
    setName(c?.name ?? "");
    setPhone(c?.phone ?? "");
    setEmail(c?.email ?? "");
    setPoints(String(c?.points ?? 0));
    setNotes(c?.notes ?? "");
  };

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return customers.filter((c) => !term || c.name.toLowerCase().includes(term) || c.phone?.includes(term) || c.email?.toLowerCase().includes(term));
  }, [customers, q]);

  const onSave = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await saveCustomerAction({ id: editing?.id, name, phone, email, points: Number(points) || 0, notes });
      if ("error" in res && res.error) toast("error", res.error);
      else { toast("success", editing?.id ? "Data pelanggan diperbarui" : "Pelanggan ditambahkan"); setEditing(null); router.refresh(); }
    });
  };

  const onDelete = () => {
    if (!deleting) return;
    start(async () => {
      const res = await deleteCustomerAction(deleting.id);
      if ("error" in res && res.error) toast("error", res.error);
      else { toast("success", "Pelanggan dihapus"); setDeleting(null); router.refresh(); }
    });
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto">
      <PageHeader title="Pelanggan" subtitle={`${customers.length} pelanggan terdaftar.`}
        actions={<button onClick={() => openModal()} className="btn-primary"><Plus className="size-4" />Tambah Pelanggan</button>} />

      <div className="card overflow-hidden">
        <div className="p-4 border-b border-cream-200">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-stone-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, HP, email…" className="input pl-9" />
          </div>
        </div>
        {filtered.length === 0 ? (
          <EmptyState icon={Users} title="Pelanggan tidak ditemukan" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-cream-50 border-b border-cream-200">
                <tr><th className="th">Pelanggan</th><th className="th">Kontak</th><th className="th text-center">Poin</th><th className="th text-center">Pesanan</th><th className="th text-right">Total Belanja</th><th className="th hidden xl:table-cell">Bergabung</th><th className="th text-right">Aksi</th></tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id} onClick={() => setViewing(c)} className="border-b border-cream-100 last:border-0 hover:bg-cream-50/60 cursor-pointer transition">
                    <td className="td">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={c.name} className="size-8 text-xs" />
                        <span className="font-bold text-forest-900">{c.name}</span>
                      </div>
                    </td>
                    <td className="td"><p className="text-sm">{c.phone || "-"}</p>{c.email && <p className="text-xs text-stone-400">{c.email}</p>}</td>
                    <td className="td text-center"><span className="chip bg-teal-50 text-teal-700">{c.points}</span></td>
                    <td className="td text-center">{c.orderCount}</td>
                    <td className="td text-right font-bold text-forest-900 whitespace-nowrap">{rupiah(c.totalSpent)}</td>
                    <td className="td text-xs text-stone-500 hidden xl:table-cell whitespace-nowrap">{fmtDate(c.createdAt)}</td>
                    <td className="td text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex gap-1">
                        <button onClick={() => openModal(c)} aria-label={`Edit ${c.name}`} className="btn-ghost h-8 px-2 text-xs"><Pencil className="size-3.5" /></button>
                        {canDelete && <button onClick={() => setDeleting(c)} aria-label={`Hapus ${c.name}`} className="btn-ghost h-8 px-2 text-xs text-red-600 hover:bg-red-50"><Trash2 className="size-3.5" /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={!!viewing} onClose={() => setViewing(null)} title={viewing?.name} subtitle={`${viewing?.phone ?? "-"} · ${viewing?.points ?? 0} poin`} size="md">
        {viewing && (
          <div className="space-y-4">
            {viewing.notes && <p className="text-sm text-stone-600 bg-cream-50 rounded-xl p-3">{viewing.notes}</p>}
            <div>
              <h4 className="text-xs font-bold uppercase text-stone-400 mb-2">10 Transaksi Terakhir</h4>
              {viewing.recentOrders.length === 0 ? (
                <p className="text-sm text-stone-500">Belum ada transaksi.</p>
              ) : (
                <ul className="divide-y divide-cream-100 rounded-xl border border-cream-200">
                  {viewing.recentOrders.map((o) => (
                    <li key={o.id} className="flex justify-between px-3 py-2.5 text-sm">
                      <span><b className="text-forest-900">{o.code}</b><span className="block text-xs text-stone-400">{fmtDateTime(o.createdAt)}</span></span>
                      <span className="font-bold text-forest-900">{rupiah(o.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!editing} onClose={() => !pending && setEditing(null)} title={editing?.id ? "Edit Pelanggan" : "Tambah Pelanggan"} size="sm">
        <form onSubmit={onSave} className="space-y-4">
          <div><label className="label">Nama</label><input value={name} onChange={(e) => setName(e.target.value)} className="input" required autoFocus /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">No. HP</label><input value={phone} onChange={(e) => setPhone(e.target.value)} className="input" /></div>
            <div><label className="label">Poin</label><input type="number" min={0} value={points} onChange={(e) => setPoints(e.target.value)} className="input" /></div>
          </div>
          <div><label className="label">Email (opsional)</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" /></div>
          <div><label className="label">Catatan</label><textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="input h-20 py-2 resize-none" /></div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-outline" onClick={() => setEditing(null)}>Batal</button>
            <button className="btn-primary" disabled={pending}>{pending && <Spinner />}Simpan</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={onDelete} danger loading={pending}
        title={`Hapus pelanggan "${deleting?.name}"?`} message="Riwayat transaksi tetap tersimpan tanpa tautan pelanggan." confirmLabel="Hapus" />
    </div>
  );
}
