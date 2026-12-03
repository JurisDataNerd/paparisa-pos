"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  CheckCircle2,
  Download,
  Maximize2,
  MoreVertical,
  PlusSquare,
  RefreshCw,
  Share,
  ShieldAlert,
  Smartphone,
  WifiOff,
  X,
} from "lucide-react";
import { Modal, useToast } from "@/components/ui";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type DeviceKind = "ios" | "android" | "desktop";

declare global {
  interface Window {
    __pprInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

const DISMISS_KEY = "ppr_install_dismissed";

const FEATURES = [
  { icon: WifiOff, text: "Tetap bisa catat transaksi saat internet terputus" },
  { icon: Maximize2, text: "Tampilan layar penuh tanpa bilah alamat browser" },
  { icon: CheckCircle2, text: "Buka langsung dalam satu ketukan dari layar utama" },
] as const;

function InstallGuide({
  title,
  tone,
  steps,
}: {
  title: string;
  tone: "ocean" | "forest";
  steps: React.ReactNode[];
}) {
  const boxClass =
    tone === "ocean"
      ? "bg-ocean-50/70 border-ocean-100"
      : "bg-cream-50 border-cream-200";
  const badgeClass =
    tone === "ocean"
      ? "bg-white text-ocean-600"
      : "bg-white border border-cream-200 text-forest-700";

  return (
    <div className={`rounded-2xl border p-3.5 space-y-2.5 ${boxClass}`}>
      <p className="text-xs font-bold text-forest-900">{title}</p>
      <ol className="space-y-2 text-xs text-stone-700">
        {steps.map((step, i) => (
          <li key={i} className="flex items-center gap-2.5">
            <span className={`grid place-items-center size-6 rounded-lg font-bold shrink-0 ${badgeClass}`}>
              {i + 1}
            </span>
            <span className="flex items-center gap-1.5 flex-wrap">{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function detectDevice(): DeviceKind {
  const ua = navigator.userAgent || "";
  const isAppleTouch =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isAppleTouch) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

function isRunningStandalone(): boolean {
  if (window.matchMedia("(display-mode: standalone)").matches) return true;
  if (window.matchMedia("(display-mode: minimal-ui)").matches) return true;
  if ((navigator as Navigator & { standalone?: boolean }).standalone === true) return true;
  if (document.referrer.startsWith("android-app://")) return true;
  return false;
}

export function PwaRegister() {
  const pathname = usePathname();
  const toast = useToast();

  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [open, setOpen] = useState(false);
  const [device, setDevice] = useState<DeviceKind>("desktop");
  const [secureContext, setSecureContext] = useState(true);
  const [installing, setInstalling] = useState(false);
  const [updateWaiting, setUpdateWaiting] = useState<ServiceWorker | null>(null);

  const isPublicMenu = pathname === "/menu" || pathname?.startsWith("/menu/");

  const isDismissed = useCallback(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      if (process.env.NODE_ENV === "production") {
        navigator.serviceWorker
          .register("/sw.js")
          .then((reg) => {
            if (reg.waiting) setUpdateWaiting(reg.waiting);
            reg.addEventListener("updatefound", () => {
              const sw = reg.installing;
              if (!sw) return;
              sw.addEventListener("statechange", () => {
                if (sw.state === "installed" && navigator.serviceWorker.controller) {
                  setUpdateWaiting(sw);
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

    const revealIfEligible = () => {
      if (!isPublicMenu && !isRunningStandalone() && !isDismissed()) {
        setOpen(true);
      }
    };

    if (window.__pprInstallPrompt) {
      setDeferred(window.__pprInstallPrompt);
      revealIfEligible();
    }

    const onPrompt = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      window.__pprInstallPrompt = promptEvent;
      setDeferred(promptEvent);
      revealIfEligible();
    };

    const onEarlyReady = () => {
      if (window.__pprInstallPrompt) {
        setDeferred(window.__pprInstallPrompt);
        revealIfEligible();
      }
    };

    const onInstalled = () => {
      window.__pprInstallPrompt = null;
      setDeferred(null);
      setOpen(false);
      toast("success", "Paparisa POS terpasang", "Aplikasi kini siap digunakan dari layar utama.");
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("ppr-install-ready", onEarlyReady);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("ppr-install-ready", onEarlyReady);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [isDismissed, isPublicMenu, toast]);

  useEffect(() => {
    if (isPublicMenu) {
      setOpen(false);
      return;
    }
    if (isRunningStandalone() || isDismissed()) return;

    const detected = detectDevice();
    const secure = window.isSecureContext;
    setDevice(detected);
    setSecureContext(secure);

    const canWaitForPrompt =
      detected !== "ios" &&
      secure &&
      process.env.NODE_ENV === "production" &&
      !window.__pprInstallPrompt;

    const timer = window.setTimeout(() => {
      setOpen(true);
    }, canWaitForPrompt ? 2500 : 500);

    return () => window.clearTimeout(timer);
  }, [isDismissed, isPublicMenu]);

  const dismiss = useCallback(() => {
    setOpen(false);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const install = async () => {
    if (!deferred || installing) return;
    setInstalling(true);
    try {
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      if (outcome === "accepted") {
        window.__pprInstallPrompt = null;
        setDeferred(null);
        setOpen(false);
      }
    } finally {
      setInstalling(false);
    }
  };

  const applyUpdate = () => {
    updateWaiting?.postMessage({ type: "SKIP_WAITING" });
    window.location.reload();
  };

  return (
    <>
      {updateWaiting && (
        <div className="fixed bottom-20 md:bottom-4 left-4 z-[95] card shadow-pop p-3 flex items-center gap-3 max-w-xs animate-slide-in">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-extrabold text-forest-900">Pembaruan tersedia</p>
            <p className="text-[11px] text-stone-500">Muat ulang untuk versi terbaru POS.</p>
          </div>
          <button onClick={applyUpdate} className="btn-teal h-9 px-3 text-xs shrink-0">
            <RefreshCw className="size-3.5" />Perbarui
          </button>
        </div>
      )}

      <Modal open={open} onClose={dismiss} size="sm">
        <div className="relative">
          <button
            type="button"
            onClick={dismiss}
            aria-label="Tutup popup pasang aplikasi"
            className="absolute -top-1 -right-1 grid place-items-center size-8 rounded-xl text-stone-400 hover:bg-cream-100 hover:text-stone-700 cursor-pointer"
          >
            <X className="size-4" />
          </button>

          <div className="flex items-center gap-3.5 pr-8">
            <div className="size-14 rounded-2xl bg-forest-50 border border-forest-100 p-1.5 shrink-0 grid place-items-center shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icons/icon-192.png"
                alt="Ikon Paparisa POS"
                className="size-11 rounded-xl object-cover"
              />
            </div>
            <div>
              <span className="chip bg-forest-50 text-forest-700 border border-forest-200/70 mb-1">
                <Smartphone className="size-3" /> Aplikasi Kasir
              </span>
              <h2 className="text-lg font-extrabold text-forest-900 leading-tight">
                Pasang Paparisa POS
              </h2>
            </div>
          </div>

          <p className="mt-3 text-sm text-stone-600 leading-relaxed">
            Pasang di tablet, ponsel, atau desktop Anda agar kasir berjalan lebih cepat seperti aplikasi native.
          </p>

          <div className="mt-4 grid gap-2 rounded-2xl bg-cream-50 border border-cream-200 p-3.5">
            {FEATURES.map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-2.5 text-xs font-medium text-forest-900">
                <span className="grid place-items-center size-7 rounded-lg bg-white border border-cream-200 text-teal-600 shrink-0">
                  <Icon className="size-3.5" />
                </span>
                <span>{text}</span>
              </div>
            ))}
          </div>

          {deferred ? (
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={install}
                disabled={installing}
                className="btn-primary w-full h-11 text-sm"
              >
                <Download className="size-4" />
                {installing ? "Memasang..." : "Pasang Sekarang"}
              </button>
              <button type="button" onClick={dismiss} className="btn-ghost w-full h-10 text-xs text-stone-500">
                Nanti saja
              </button>
            </div>
          ) : device === "ios" ? (
            <div className="mt-4 space-y-3">
              <InstallGuide
                title="Cara pasang di iPad / iPhone (Safari):"
                tone="ocean"
                steps={[
                  <>
                    Ketuk ikon <Share className="size-3.5 text-ocean-600 inline" />{" "}
                    <strong className="text-forest-900">Bagikan (Share)</strong> di bilah Safari.
                  </>,
                  <>
                    Pilih <PlusSquare className="size-3.5 text-ocean-600 inline" />{" "}
                    <strong className="text-forest-900">Tambah ke Layar Utama</strong>.
                  </>,
                  <>
                    Ketuk <strong className="text-forest-900">Tambah</strong> di pojok kanan atas.
                  </>,
                ]}
              />
              <button type="button" onClick={dismiss} className="btn-primary w-full h-11 text-sm">
                Mengerti
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {!secureContext && (
                <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs text-amber-900">
                  <ShieldAlert className="size-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Halaman dibuka via HTTP non-HTTPS, sehingga tombol pasang otomatis tidak aktif di browser. Anda tetap bisa menambahkan pintasan secara manual:
                  </span>
                </div>
              )}
              <InstallGuide
                title={`Cara pasang di ${device === "android" ? "Tablet / Android" : "Browser"}:`}
                tone="forest"
                steps={[
                  <>
                    Buka menu browser <MoreVertical className="size-3.5 text-forest-700 inline" />{" "}
                    di pojok kanan atas.
                  </>,
                  <>
                    Pilih <strong className="text-forest-900">Tambahkan ke layar utama</strong> atau{" "}
                    <strong className="text-forest-900">Install app</strong>.
                  </>,
                  <>
                    Ketuk <strong className="text-forest-900">Pasang / Install</strong> untuk mengonfirmasi.
                  </>,
                ]}
              />
              <button type="button" onClick={dismiss} className="btn-primary w-full h-11 text-sm">
                Mengerti
              </button>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
