"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, Info, Loader2, X, XCircle } from "lucide-react";
import { cn } from "@/lib/format";

/* ---------------- Toasts ---------------- */
type ToastKind = "success" | "error" | "info";
type Toast = { id: number; kind: ToastKind; title: string; message?: string };
const ToastCtx = createContext<(kind: ToastKind, title: string, message?: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((kind: ToastKind, title: string, message?: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, title, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);
  const icon = { success: CheckCircle2, error: XCircle, info: Info };
  const tone = { success: "text-forest-600 bg-forest-50", error: "text-red-600 bg-red-50", info: "text-ocean-600 bg-ocean-50" };
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed z-[100] top-3 left-1/2 -translate-x-1/2 flex flex-col gap-2 w-[calc(100%-2rem)] sm:w-96 pointer-events-none" aria-live="polite">
        {toasts.map((t) => {
          const I = icon[t.kind];
          return (
            <div key={t.id} role="status" className="pointer-events-auto card shadow-pop p-3.5 flex items-start gap-3 animate-slide-in">
              <span className={cn("grid place-items-center size-9 rounded-xl shrink-0", tone[t.kind])}><I className="size-5" /></span>
              <div className="flex-1 min-w-0 pt-0.5">
                <p className="text-sm font-bold text-forest-900">{t.title}</p>
                {t.message && <p className="text-xs text-stone-500 mt-0.5">{t.message}</p>}
              </div>
              <button aria-label="Tutup notifikasi" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} className="text-stone-400 hover:text-stone-700 cursor-pointer"><X className="size-4" /></button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------------- Modal ---------------- */
export function Modal({ open, onClose, title, subtitle, children, size = "md", footer }: {
  open: boolean; onClose: () => void; title?: React.ReactNode; subtitle?: React.ReactNode; children: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl"; footer?: React.ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, onClose]);
  if (!open || !mounted) return null;
  const w = { sm: "sm:max-w-sm", md: "sm:max-w-lg", lg: "sm:max-w-2xl", xl: "sm:max-w-4xl" }[size];
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center sm:p-4">
      <div className="absolute inset-0 bg-forest-900/40 backdrop-blur-[2px] animate-fade-in" onClick={onClose} />
      <div role="dialog" aria-modal="true" className={cn("relative w-full bg-white rounded-t-3xl sm:rounded-3xl shadow-pop max-h-[92dvh] flex flex-col animate-pop-in", w)}>
        {title && (
          <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-cream-200">
            <div>
              <h2 className="text-lg font-bold text-forest-900">{title}</h2>
              {subtitle && <p className="text-sm text-stone-500 mt-0.5">{subtitle}</p>}
            </div>
            <button onClick={onClose} aria-label="Tutup" className="grid place-items-center size-9 rounded-xl text-stone-500 hover:bg-cream-100 cursor-pointer"><X className="size-5" /></button>
          </div>
        )}
        <div className="overflow-y-auto scrollbar-thin px-6 py-5 flex-1">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-cream-200 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

/* ---------------- Confirm dialog ---------------- */
export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = "Ya, lanjutkan", danger, loading }: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; message?: React.ReactNode; confirmLabel?: string; danger?: boolean; loading?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} size="sm">
      <div className="text-center pt-2">
        <span className={cn("mx-auto grid place-items-center size-14 rounded-2xl", danger ? "bg-red-50 text-red-600" : "bg-teal-50 text-teal-600")}>
          <AlertTriangle className="size-7" />
        </span>
        <h3 className="mt-4 text-lg font-bold text-forest-900">{title}</h3>
        {message && <div className="mt-1.5 text-sm text-stone-500">{message}</div>}
        <div className="mt-6 grid grid-cols-2 gap-2">
          <button className="btn-outline" onClick={onClose} disabled={loading}>Batal</button>
          <button className={danger ? "btn-danger" : "btn-primary"} onClick={onConfirm} disabled={loading}>
            {loading && <Loader2 className="size-4 animate-spin" />}{confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ---------------- Misc ---------------- */
export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("animate-spin", className ?? "size-4")} />;
}

export function EmptyState({ icon: Icon, title, message, action }: { icon: React.ElementType; title: string; message?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6">
      <span className="grid place-items-center size-16 rounded-3xl bg-cream-100 text-coffee-500 mb-4"><Icon className="size-8" /></span>
      <p className="font-bold text-forest-900">{title}</p>
      {message && <p className="text-sm text-stone-500 mt-1 max-w-xs">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-forest-900">{title}</h1>
        {subtitle && <p className="text-sm text-stone-500 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cn("relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer", checked ? "bg-forest-600" : "bg-stone-300")}>
      <span className={cn("absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform", checked && "translate-x-5")} />
    </button>
  );
}
