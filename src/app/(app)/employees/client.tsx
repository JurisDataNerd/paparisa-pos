"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmDialog, Modal, PageHeader, Spinner, Toggle, useToast } from "@/components/ui";
import { Avatar } from "@/components/shell";
import { ROLE_LABEL } from "@/lib/format";
import { deleteEmployeeAction, saveEmployeeAction, toggleEmployeeAction } from "./actions";

type Emp = { id: string; name: string; email: string; phone: string | null; role: string; active: boolean; orderCount: number; createdAt: string };

export function EmployeesClient({ employees, currentUserId }: { employees: Emp[]; currentUserId: string }) {
  const toast = useToast();
  const router = useRouter();
  const [editing, setEditing] = useState<Partial<Emp> | null>(null);
  const [deleting, setDeleting] = useState<Emp | null>(null);
  const [pending, start] = useTransition();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("CASHIER");
  const [password, setPassword] = useState("");
  const [active, setActive] = useState(true);

  const openModal = (e?: Emp) => {
    setEditing(e ?? {});
    setName(e?.name ?? "");
    setEmail(e?.email ?? "");
    setPhone(e?.phone ?? "");
    setRole(e?.role ?? "CASHIER");
    setPassword("");
    setActive(e?.active ?? true);
  };

  const onSave = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await saveEmployeeAction({ id: editing?.id, name, email, phone, role, password, active });
      if ("error" in res && res.error) toast("error", res.error);
      else { toast("success", editing?.id ? "Karyawan diperbarui" : "Karyawan ditambahkan"); setEditing(null); router.refresh(); }
    });
  };

  const onToggle = (emp: Emp, v: boolean) => {
    start(async () => {
      const res = await toggleEmployeeAction(emp.id, v);
      if ("error" in res && res.error) toast("error", res.error);
      else { toast("info", `${emp.name} ${v ? "diaktifkan" : "dinonaktifkan"}`); router.refresh(); }
    });
  };

  const onDelete = () => {
    if (!deleting) return;
    start(async () => {
      const res = await deleteEmployeeAction(deleting.id);
      if ("error" in res && res.error) toast("error", res.error);
      else { toast("success", "Karyawan dihapus"); setDeleting(null); router.refresh(); }
    });
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto">
      <PageHeader title="Karyawan" subtitle="Kelola akun kasir, barista, manajer, dan administrator."
        actions={<button onClick={() => openModal()} className="btn-primary"><Plus className="size-4" />Tambah Karyawan</button>} />

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-cream-50 border-b border-cream-200">
              <tr><th className="th">Karyawan</th><th className="th hidden xl:table-cell">Kontak</th><th className="th">Jabatan</th><th className="th text-center">Transaksi</th><th className="th text-center">Aktif</th><th className="th text-right">Aksi</th></tr>
            </thead>
            <tbody>
              {employees.map((e) => (
                <tr key={e.id} className="border-b border-cream-100 last:border-0 hover:bg-cream-50/60">
                  <td className="td">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={e.name} className="size-8 text-xs" />
                      <div className="min-w-0"><p className="font-bold text-forest-900 truncate">{e.name} {e.id === currentUserId && <span className="text-xs text-teal-600">(Anda)</span>}</p><p className="text-xs text-stone-500 truncate">{e.email}</p></div>
                    </div>
                  </td>
                  <td className="td text-sm hidden xl:table-cell">{e.phone || "-"}</td>
                  <td className="td"><span className="chip bg-teal-50 text-teal-700">{ROLE_LABEL[e.role] ?? e.role}</span></td>
                  <td className="td text-center font-semibold">{e.orderCount}</td>
                  <td className="td text-center"><Toggle checked={e.active} onChange={(v) => onToggle(e, v)} label={`Status ${e.name}`} /></td>
                  <td className="td text-right whitespace-nowrap">
                    <div className="inline-flex gap-1">
                      <button onClick={() => openModal(e)} aria-label={`Edit ${e.name}`} className="btn-ghost h-8 px-2 text-xs"><Pencil className="size-3.5" /></button>
                      {e.id !== currentUserId && <button onClick={() => setDeleting(e)} aria-label={`Hapus ${e.name}`} className="btn-ghost h-8 px-2 text-xs text-red-600 hover:bg-red-50"><Trash2 className="size-3.5" /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={!!editing} onClose={() => !pending && setEditing(null)} title={editing?.id ? "Edit Karyawan" : "Tambah Karyawan"} size="sm">
        <form onSubmit={onSave} className="space-y-4">
          <div><label className="label">Nama Lengkap</label><input value={name} onChange={(e) => setName(e.target.value)} className="input" required autoFocus /></div>
          <div><label className="label">Email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">No. HP</label><input value={phone} onChange={(e) => setPhone(e.target.value)} className="input" /></div>
            <div>
              <label className="label">Jabatan</label>
              <select value={role} onChange={(e) => setRole(e.target.value)} className="input">
                <option value="ADMIN">Administrator</option>
                <option value="MANAGER">Manajer</option>
                <option value="CASHIER">Kasir</option>
                <option value="BARISTA">Barista</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">{editing?.id ? "Kata Sandi Baru (kosongkan jika tidak diubah)" : "Kata Sandi"}</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input" required={!editing?.id} minLength={6} />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium"><Toggle checked={active} onChange={setActive} />Akun aktif</label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-outline" onClick={() => setEditing(null)}>Batal</button>
            <button className="btn-primary" disabled={pending}>{pending && <Spinner />}Simpan</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={onDelete} danger loading={pending}
        title={`Hapus "${deleting?.name}"?`} message="Karyawan yang sudah menangani transaksi tidak dapat dihapus." confirmLabel="Hapus" />
    </div>
  );
}
