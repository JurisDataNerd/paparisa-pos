"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Search, Tags, Trash2 } from "lucide-react";
import { ConfirmDialog, EmptyState, Modal, PageHeader, Spinner, useToast } from "@/components/ui";
import { CATEGORY_ICON_OPTIONS, CategoryIcon } from "@/components/category-icon";
import { cn } from "@/lib/format";
import { createCategory, deleteCategory, updateCategory } from "./actions";

export type CategoryRow = {
  id: string; name: string; slug: string; icon: string; sortOrder: number; productCount: number; createdAt: string;
};

type Form = { name: string; icon: string; sortOrder: string };

const slugPreview = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const TONES = [
  "bg-forest-50 text-forest-600", "bg-teal-50 text-teal-600", "bg-coffee-50 text-coffee-600", "bg-ocean-50 text-ocean-600",
];

export function CategoriesClient({ categories }: { categories: CategoryRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<Form>({ name: "", icon: "Coffee", sortOrder: "0" });
  const [toDelete, setToDelete] = useState<CategoryRow | null>(null);
  const [saving, startSave] = useTransition();
  const [deleting, startDelete] = useTransition();

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? categories.filter((c) => c.name.toLowerCase().includes(t) || c.slug.includes(t)) : categories;
  }, [categories, q]);

  const totalProducts = categories.reduce((s, c) => s + c.productCount, 0);

  function openCreate() {
    setEditing(null);
    const next = categories.length ? Math.max(...categories.map((c) => c.sortOrder)) + 1 : 1;
    setForm({ name: "", icon: "Coffee", sortOrder: String(next) });
    setFormOpen(true);
  }
  function openEdit(c: CategoryRow) {
    setEditing(c);
    setForm({ name: c.name, icon: c.icon, sortOrder: String(c.sortOrder) });
    setFormOpen(true);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return toast("error", "Nama kategori wajib diisi");
    const input = { name: form.name, icon: form.icon, sortOrder: Number(form.sortOrder) || 0 };
    startSave(async () => {
      const res = editing ? await updateCategory(editing.id, input) : await createCategory(input);
      if ("error" in res) return toast("error", "Gagal menyimpan", res.error);
      toast("success", editing ? "Kategori diperbarui" : "Kategori ditambahkan", input.name.trim());
      setFormOpen(false);
      router.refresh();
    });
  }

  function confirmDelete() {
    if (!toDelete) return;
    const c = toDelete;
    startDelete(async () => {
      const res = await deleteCategory(c.id);
      if ("error" in res) {
        toast("error", "Tidak dapat menghapus", res.error);
        setToDelete(null);
        return;
      }
      toast("success", "Kategori dihapus", c.name);
      setToDelete(null);
      router.refresh();
    });
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto">
      <PageHeader
        title="Categories"
        subtitle={`${categories.length} kategori · ${totalProducts} produk`}
        actions={<button className="btn-primary" onClick={openCreate}><Plus className="size-4" /> Tambah Kategori</button>}
      />

      <div className="relative mb-5 max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-stone-400" />
        <input className="input pl-9" placeholder="Cari kategori…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari kategori" />
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Tags}
            title={q ? "Kategori tidak ditemukan" : "Belum ada kategori"}
            message={q ? "Coba kata kunci lain." : "Tambahkan kategori pertama untuk mengelompokkan menu."}
            action={!q && <button className="btn-primary" onClick={openCreate}><Plus className="size-4" /> Tambah Kategori</button>}
          />
        </div>
      ) : (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((c, i) => (
            <div key={c.id} className="card p-5 group transition hover:-translate-y-0.5 hover:shadow-pop">
              <div className="flex items-start justify-between gap-3">
                <span className={cn("grid place-items-center size-12 rounded-2xl", TONES[i % TONES.length])}>
                  <CategoryIcon name={c.icon} className="size-6" />
                </span>
                <div className="flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition">
                  <button className="btn-ghost size-9 p-0 grid place-items-center" onClick={() => openEdit(c)} aria-label={`Edit ${c.name}`} title="Edit">
                    <Pencil className="size-4" />
                  </button>
                  <button className="btn-ghost size-9 p-0 grid place-items-center text-red-600 hover:bg-red-50" onClick={() => setToDelete(c)} aria-label={`Hapus ${c.name}`} title="Hapus">
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
              <h3 className="mt-4 font-bold text-forest-900 truncate">{c.name}</h3>
              <p className="text-xs text-stone-400 font-mono truncate">/{c.slug}</p>
              <div className="mt-4 pt-4 border-t border-cream-200 flex items-center justify-between text-sm">
                <span className="text-stone-500"><span className="font-bold text-forest-900">{c.productCount}</span> produk</span>
                <span className="chip bg-cream-100 text-stone-600">Urutan #{c.sortOrder}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title={editing ? "Edit Kategori" : "Tambah Kategori"}
        subtitle="Kategori membantu mengelompokkan menu di layar kasir."
        footer={
          <>
            <button type="button" className="btn-outline" onClick={() => setFormOpen(false)} disabled={saving}>Batal</button>
            <button type="submit" form="category-form" className="btn-primary" disabled={saving}>
              {saving && <Spinner />} Simpan
            </button>
          </>
        }
      >
        <form id="category-form" onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="cat-name">Nama Kategori</label>
              <input id="cat-name" className="input" autoFocus maxLength={50} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="mis. Kopi Susu" />
              <p className="text-[11px] text-stone-400 mt-1 font-mono truncate">slug: /{slugPreview(form.name) || "…"}</p>
            </div>
            <div>
              <label className="label" htmlFor="cat-sort">Urutan</label>
              <input id="cat-sort" type="number" className="input" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
            </div>
          </div>
          <div>
            <span className="label">Ikon</span>
            <div className="grid grid-cols-6 sm:grid-cols-8 gap-2">
              {CATEGORY_ICON_OPTIONS.map((name) => {
                const active = form.icon === name;
                return (
                  <button
                    key={name}
                    type="button"
                    title={name}
                    aria-label={`Ikon ${name}`}
                    aria-pressed={active}
                    onClick={() => setForm({ ...form, icon: name })}
                    className={cn(
                      "aspect-square rounded-xl grid place-items-center border transition cursor-pointer",
                      active ? "border-forest-600 bg-forest-50 text-forest-700 ring-4 ring-forest-600/10" : "border-cream-300 text-stone-500 hover:bg-cream-100 hover:text-forest-700",
                    )}
                  >
                    <CategoryIcon name={name} className="size-5" />
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => !deleting && setToDelete(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        danger
        title="Hapus kategori?"
        message={toDelete && (toDelete.productCount > 0
          ? <>Kategori <b>{toDelete.name}</b> masih memiliki {toDelete.productCount} produk dan tidak dapat dihapus.</>
          : <>Kategori <b>{toDelete.name}</b> akan dihapus permanen.</>)}
        confirmLabel="Hapus"
      />
    </div>
  );
}
