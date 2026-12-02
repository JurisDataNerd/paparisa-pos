"use client";

import { useEffect, useState } from "react";
import { Download, RefreshCw, X } from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function PwaRegister() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [updateWaiting, setUpdateWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      if (process.env.NODE_ENV === "production") {
        navigator.serviceWorker
          .register("/sw.js")
          .then((reg) => {
            if (reg.waiting) setUpdateWaiting(reg.waiting);
            reg.addEventListener("updatefound", () => {
              const installing = reg.installing;
              if (!installing) return;
              installing.addEventListener("statechange", () => {
                if (installing.state === "installed" && navigator.serviceWorker.controller) {
                  setUpdateWaiting(installing);
                }
              });
            });
          })
          .catch(() => {});
      } else {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => regs.forEach((reg) => reg.unregister()))
          .catch(() => {});
      }
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    if (outcome === "accepted") setDeferred(null);
  };

  const applyUpdate = () => {
    updateWaiting?.postMessage({ type: "SKIP_WAITING" });
    window.location.reload();
  };

  if (updateWaiting) {
    return (
      <div className="fixed bottom-20 md:bottom-4 left-4 z-[95] card shadow-pop p-3 flex items-center gap-3 max-w-xs animate-slide-in">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-extrabold text-forest-900">Pembaruan tersedia</p>
          <p className="text-[11px] text-stone-500">Muat ulang untuk versi terbaru POS.</p>
        </div>
        <button onClick={applyUpdate} className="btn-teal h-9 px-3 text-xs shrink-0">
          <RefreshCw className="size-3.5" />Perbarui
        </button>
      </div>
    );
  }

  if (!deferred || dismissed) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 z-[95] card shadow-pop p-3 flex items-center gap-3 max-w-xs animate-slide-in">
      <div className="flex-1 min-w-0">
        <p className="text-xs font-extrabold text-forest-900">Install Paparisa POS</p>
        <p className="text-[11px] text-stone-500">Pasang di tablet / layar utama untuk mode offline.</p>
      </div>
      <button onClick={install} className="btn-primary h-9 px-3 text-xs shrink-0">
        <Download className="size-3.5" />Install
      </button>
      <button onClick={() => setDismissed(true)} aria-label="Tutup" className="grid place-items-center size-8 text-stone-400 hover:text-stone-700 cursor-pointer">
        <X className="size-4" />
      </button>
    </div>
  );
}
