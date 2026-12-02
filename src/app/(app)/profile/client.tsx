"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Save } from "lucide-react";
import { PageHeader, Spinner, useToast } from "@/components/ui";
import { Avatar } from "@/components/shell";
import { ROLE_LABEL } from "@/lib/format";
import { changePasswordAction, updateProfileAction } from "./actions";

export function ProfileClient({ user }: { user: { name: string; email: string; phone: string | null; role: string } }) {
  const toast = useToast();
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pending, start] = useTransition();

  const onSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await updateProfileAction({ name, phone });
      if ("error" in res && res.error) toast("error", res.error);
      else { toast("success", "Profil diperbarui"); router.refresh(); }
    });
  };

  const onChangePw = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await changePasswordAction({ currentPassword: curPw, newPassword: newPw });
      if ("error" in res && res.error) toast("error", res.error);
      else { toast("success", "Kata sandi berhasil diubah"); setCurPw(""); setNewPw(""); }
    });
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
      <PageHeader title="Profil Saya" subtitle="Kelola informasi akun dan keamanan kata sandi." />

      <div className="card p-6 flex items-center gap-4">
        <Avatar name={user.name} className="size-16 text-xl" />
        <div>
          <p className="text-lg font-extrabold text-forest-900">{user.name}</p>
          <p className="text-sm text-stone-500">{user.email}</p>
          <span className="chip bg-teal-50 text-teal-700 mt-1">{ROLE_LABEL[user.role] ?? user.role}</span>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <form onSubmit={onSaveProfile} className="card p-6 space-y-4">
          <h3 className="font-bold text-forest-900">Informasi Pribadi</h3>
          <div><label className="label">Nama Lengkap</label><input value={name} onChange={(e) => setName(e.target.value)} className="input" required /></div>
          <div><label className="label">No. HP</label><input value={phone} onChange={(e) => setPhone(e.target.value)} className="input" /></div>
          <button className="btn-primary" disabled={pending}>{pending ? <Spinner /> : <Save className="size-4" />}Simpan Profil</button>
        </form>

        <form onSubmit={onChangePw} className="card p-6 space-y-4">
          <h3 className="font-bold text-forest-900">Ubah Kata Sandi</h3>
          <div><label className="label">Kata Sandi Saat Ini</label><input type="password" value={curPw} onChange={(e) => setCurPw(e.target.value)} className="input" required /></div>
          <div><label className="label">Kata Sandi Baru</label><input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} className="input" required minLength={6} /></div>
          <button className="btn-teal" disabled={pending}>{pending ? <Spinner /> : <KeyRound className="size-4" />}Ubah Kata Sandi</button>
        </form>
      </div>
    </div>
  );
}
