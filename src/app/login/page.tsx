"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, Loader2, LogIn, MapPin } from "lucide-react";
import { loginAction } from "@/app/actions/auth";
import { Logo } from "@/components/logo";

export default function LoginPage() {
  const [state, action, pending] = useActionState(loginAction, null);
  const [show, setShow] = useState(false);
  return (
    <main className="min-h-dvh grid lg:grid-cols-2">
      <section className="relative hidden lg:flex flex-col justify-between p-12 overflow-hidden bg-forest-800 text-white">
        <div className="absolute inset-0 opacity-[0.12]" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, #5fb3d9 0, transparent 40%), radial-gradient(circle at 80% 70%, #c4a184 0, transparent 45%)" }} />
        <svg className="absolute bottom-0 left-0 right-0 w-full text-teal-700/60" viewBox="0 0 800 200" preserveAspectRatio="none" aria-hidden>
          <path fill="currentColor" d="M0 120c80 0 80-30 160-30s80 30 160 30 80-30 160-30 80 30 160 30 80-30 160-30v110H0z" />
          <path fill="#0c4a4e" d="M0 160c80 0 80-25 160-25s80 25 160 25 80-25 160-25 80 25 160 25 80-25 160-25v65H0z" />
        </svg>
        <div className="relative flex items-center gap-3">
          <Logo className="size-12" />
          <div>
            <p className="font-extrabold text-xl tracking-tight">PAPARISA COFFEE</p>
            <p className="text-forest-200 text-sm flex items-center gap-1"><MapPin className="size-3.5" /> Banda Neira, Maluku</p>
          </div>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-4xl font-extrabold leading-tight">Kopi dari jantung<br />Kepulauan Rempah.</h1>
          <p className="mt-4 text-forest-100/80">Sistem kasir Paparisa Coffee — cepat di jam ramai, rapi di laporan harian.</p>
        </div>
        <p className="relative text-xs text-forest-200/70">© {new Date().getFullYear()} Paparisa Coffee · Banda Neira</p>
      </section>

      <section className="flex items-center justify-center p-6 sm:p-12 bg-cream-100">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-3 mb-10">
            <Logo className="size-11" />
            <div>
              <p className="font-extrabold tracking-tight text-forest-900">PAPARISA COFFEE</p>
              <p className="text-xs text-stone-500">Banda Neira, Maluku</p>
            </div>
          </div>
          <h2 className="text-2xl font-extrabold text-forest-900">Masuk ke POS</h2>
          <p className="text-sm text-stone-500 mt-1">Gunakan akun karyawan Anda untuk memulai shift.</p>

          <form action={action} className="mt-8 space-y-4">
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input id="email" name="email" type="email" autoComplete="username" className="input h-12" placeholder="nama@paparisa.id" required />
            </div>
            <div>
              <label htmlFor="password" className="label">Kata sandi</label>
              <div className="relative">
                <input id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" className="input h-12 pr-11" placeholder="••••••••" required />
                <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Sembunyikan" : "Tampilkan"} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-forest-700 cursor-pointer">
                  {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </button>
              </div>
            </div>
            {state?.error && <p role="alert" className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2">{state.error}</p>}
            <button className="btn-primary w-full h-12 text-base" disabled={pending}>
              {pending ? <Loader2 className="size-5 animate-spin" /> : <LogIn className="size-5" />} Masuk
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
