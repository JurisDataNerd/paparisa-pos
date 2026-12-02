import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Paparisa Coffee POS — Banda Neira",
    short_name: "Paparisa POS",
    description: "Point of Sale & Self-Order Menu Paparisa Coffee, Banda Neira, Maluku",
    id: "/",
    scope: "/",
    start_url: "/pos",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    categories: ["business", "food"],
    background_color: "#f8f4ec",
    theme_color: "#1b4d33",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/logo-paparisa-1.png", sizes: "256x256", type: "image/png", purpose: "any" },
    ],
    shortcuts: [
      { name: "Buka Kasir (POS)", short_name: "Kasir", url: "/pos" },
      { name: "Menu Pelanggan", short_name: "Menu", url: "/menu" },
    ],
  };
}
