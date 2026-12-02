"use client";

import Image from "next/image";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Coffee, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import { ConfirmDialog, EmptyState, Modal, PageHeader, Spinner, Toggle, useToast } from "@/components/ui";
import { cn, rupiah } from "@/lib/format";
import { deleteProductAction, saveProductAction, toggleProductAvailabilityAction } from "./actions";

type Prod = {
  id: string; name: string; sku: string | null; description: string | null; price: number; largePrice: number | null; cost: number;
  image: string | null; categoryId: string; categoryName: string;
  stock: number; lowStockThreshold: number; trackStock: boolean; isAvailable: boolean; hasOptions: boolean;
};

export function ProductsClient({ products, categories }: { products: Prod[]; categories: { id: string; name: string }[] }) {
  const toast = useToast();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [editing, setEditing] = useState<Partial<Prod> | null>(null);
  const [deleting, setDeleting] = useState<Prod | null>(null);
  const [pending, start] = useTransition();

  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [desc, setDesc] = useState("");
  const [price, setPrice] = useState("");
  const [largePrice, setLargePrice] = useState("");
  const [cost, setCost] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [stock, setStock] = useState("20");
  const [threshold, setThreshold] = useState("10");
  const [trackStock, setTrackStock] = useState(true);
  const [isAvailable, setIsAvailable] = useState(true);
  const [hasOptions, setHasOptions] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);

  const openModal = (p?: Prod) => {
    setEditing(p ?? {});
    setName(p?.name ?? "");
    setSku(p?.sku ?? "");
    setDesc(p?.description ?? "");
    setPrice(p ? String(p.price) : "");
    setLargePrice(p?.largePrice != null ? String(p.largePrice) : p?.hasOptions ? String(p.price + 5000) : "");
    setCost(p ? String(p.cost) : "0");
    setCategoryId(p?.categoryId ?? categories[0]?.id ?? "");
    setStock(String(p?.stock ?? 20));
    setThreshold(String(p?.lowStockThreshold ?? 10));
    setTrackStock(p?.trackStock ?? true);
    setIsAvailable(p?.isAvailable ?? true);
    setHasOptions(p?.hasOptions ?? false);
    setImageFile(null);
  };

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return products.filter((p) => (cat === "all" || p.categoryId === cat) && (!term || p.name.toLowerCase().includes(term) || p.sku?.toLowerCase().includes(term)));
  }, [products, q, cat]);

  const onSave = (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    if (editing?.id) fd.set("id", editing.id);
    fd.set("name", name);
    fd.set("sku", sku);
    fd.set("description", desc);
    fd.set("price", price);
    fd.set("largePrice", hasOptions ? largePrice : "");
    fd.set("cost", cost);
    fd.set("categoryId", categoryId);
    fd.set("stock", stock);
    fd.set("lowStockThreshold", threshold);
    fd.set("trackStock", String(trackStock));
    fd.set("isAvailable", String(isAvailable));
    fd.set("hasOptions", String(hasOptions));
    if (imageFile) fd.set("imageFile", imageFile);

    start(async () => {
      const res = await saveProductAction(fd);
      if ("error" in res && res.error) toast("error", "Gagal menyimpan", res.error);
      else { toast("success", editing?.id ? "Produk diperbarui" : "Produk ditambahkan"); setEditing(null); router.refresh(); }
    });
  };

  const onToggle = (p: Prod, v: boolean) => {
    start(async () => {
      const res = await toggleProductAvailabilityAction(p.id, v);
      if ("error" in res && res.error) toast("error", res.error);
      else { toast("info", `${p.name} ${v ? "tersedia" : "dinonaktifkan"}`); router.refresh(); }
    });
  };

  const onDelete = () => {
    if (!deleting) return;
    start(async () => {
      const res = await deleteProductAction(deleting.id);
      if ("error" in res && res.error) toast("error", "Tidak dapat menghapus", res.error);
      else { toast("success", "Produk dihapus"); setDeleting(null); router.refresh(); }
    });
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto">
      <PageHeader title="Products" subtitle={`${products.length} total produk · ${products.filter((p) => p.isAvailable).length} aktif`}
        actions={<button onClick={() => openModal()} className="btn-primary"><Plus className="size-4" />Tambah Produk</button>} />

      <div className="card overflow-hidden">
        <div className="p-4 border-b border-cream-200 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-stone-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau SKU…" className="input pl-9" />
          </div>
          <select value={cat} onChange={(e) => setCat(e.target.value)} className="input sm:w-52">
            <option value="all">Semua Kategori</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={Coffee} title="Produk tidak ditemukan" message="Ubah kata kunci pencarian atau tambah produk baru." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-cream-50 border-b border-cream-200">
                <tr><th className="th">Produk</th><th className="th">Kategori</th><th className="th text-right">Harga</th><th className="th text-right hidden lg:table-cell">Modal</th><th className="th text-center">Stok</th><th className="th text-center">Tersedia</th><th className="th text-right">Aksi</th></tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id} className="border-b border-cream-100 last:border-0 hover:bg-cream-50/60 transition">
                    <td className="td">
                      <div className="flex items-center gap-3">
                        <span className="relative size-10 rounded-xl overflow-hidden bg-cream-100 shrink-0 grid place-items-center">
                          {p.image ? <Image src={p.image} alt={p.name} fill sizes="40px" className="object-cover" /> : <Coffee className="size-4 text-coffee-400" />}
                        </span>
                        <div className="min-w-0">
                          <p className="font-bold text-forest-900 truncate">{p.name}</p>
                          <p className="text-xs text-stone-500">{p.sku || "-"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="td"><span className="chip bg-coffee-50 text-coffee-700">{p.categoryName}</span></td>
                    <td className="td text-right whitespace-nowrap">
                      <p className="font-bold text-forest-900">{rupiah(p.price)}</p>
                      {p.hasOptions && (
                        <p className="text-[11px] text-teal-700 font-semibold">
                          Large: {rupiah(p.largePrice ?? p.price + 5000)}
                        </p>
                      )}
                    </td>
                    <td className="td text-right text-stone-500 whitespace-nowrap hidden lg:table-cell">{rupiah(p.cost)}</td>
                    <td className="td text-center">
                      {p.trackStock ? (
                        <span className={cn("chip", p.stock <= 0 ? "bg-red-50 text-red-600" : p.stock <= p.lowStockThreshold ? "bg-amber-50 text-amber-700" : "bg-forest-50 text-forest-700")}>
                          {p.stock}
                        </span>
                      ) : <span className="text-xs text-stone-400">∞</span>}
                    </td>
                    <td className="td text-center"><Toggle checked={p.isAvailable} onChange={(v) => onToggle(p, v)} label={`Status ${p.name}`} /></td>
                    <td className="td text-right whitespace-nowrap">
                      <div className="inline-flex gap-1">
                        <button onClick={() => openModal(p)} aria-label={`Edit ${p.name}`} className="btn-ghost h-8 px-2 text-xs"><Pencil className="size-3.5" /></button>
                        <button onClick={() => setDeleting(p)} aria-label={`Hapus ${p.name}`} className="btn-ghost h-8 px-2 text-xs text-red-600 hover:bg-red-50"><Trash2 className="size-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={!!editing} onClose={() => !pending && setEditing(null)} title={editing?.id ? "Edit Produk" : "Tambah Produk"} size="lg">
        <form onSubmit={onSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label">Nama Produk</label><input value={name} onChange={(e) => setName(e.target.value)} className="input" required autoFocus /></div>
            <div><label className="label">SKU (opsional)</label><input value={sku} onChange={(e) => setSku(e.target.value)} className="input" placeholder="PPR-018" /></div>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="label">Kategori</label>
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="input" required>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div><label className="label">{hasOptions ? "Harga Regular (Rp)" : "Harga Jual (Rp)"}</label><input type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} className="input" required /></div>
            <div><label className="label">Harga Modal (Rp)</label><input type="number" min={0} value={cost} onChange={(e) => setCost(e.target.value)} className="input" /></div>
          </div>
          {hasOptions && (
            <div className="rounded-xl bg-teal-50/60 border border-teal-100 p-3.5 grid sm:grid-cols-2 gap-3 items-center">
              <div>
                <p className="text-xs font-bold text-teal-800">Ukuran Gelas Regular / Large</p>
                <p className="text-[11px] text-stone-500 mt-0.5">Kosongkan Harga Large untuk otomatis +Rp5.000 dari harga Regular.</p>
              </div>
              <div>
                <label className="label">Harga Large (Rp)</label>
                <input type="number" min={0} value={largePrice} onChange={(e) => setLargePrice(e.target.value)} className="input" placeholder={price ? String(Number(price) + 5000) : "33000"} />
              </div>
            </div>
          )}
          <div><label className="label">Deskripsi</label><textarea value={desc} onChange={(e) => setDesc(e.target.value)} className="input h-20 py-2 resize-none" /></div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label">Stok</label><input type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} className="input" /></div>
            <div><label className="label">Batas Stok Rendah</label><input type="number" min={0} value={threshold} onChange={(e) => setThreshold(e.target.value)} className="input" /></div>
          </div>
          <div>
            <label className="label">Foto Produk (opsional)</label>
            <label className="flex items-center gap-3 rounded-xl border border-dashed border-cream-300 px-4 py-3 cursor-pointer hover:border-teal-500 transition">
              <Upload className="size-4 text-teal-600" />
              <span className="text-sm text-stone-600 truncate">{imageFile ? imageFile.name : editing?.image ? "Ganti foto saat ini" : "Pilih file gambar…"}</span>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => setImageFile(e.target.files?.[0] ?? null)} />
            </label>
          </div>
          <div className="flex flex-wrap gap-6 pt-1">
            <label className="flex items-center gap-2 text-sm font-medium"><Toggle checked={trackStock} onChange={setTrackStock} />Lacak stok</label>
            <label className="flex items-center gap-2 text-sm font-medium"><Toggle checked={isAvailable} onChange={setIsAvailable} />Tersedia di POS</label>
            <label className="flex items-center gap-2 text-sm font-medium"><Toggle checked={hasOptions} onChange={setHasOptions} />Opsi minuman (Suhu/Ukuran/Gula)</label>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-cream-200">
            <button type="button" className="btn-outline" onClick={() => setEditing(null)}>Batal</button>
            <button className="btn-primary" disabled={pending}>{pending && <Spinner />}Simpan Produk</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={onDelete} danger loading={pending}
        title={`Hapus "${deleting?.name}"?`} message="Produk yang sudah memiliki riwayat transaksi tidak dapat dihapus." confirmLabel="Hapus" />
    </div>
  );
}
