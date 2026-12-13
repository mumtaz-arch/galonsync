import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GalonSync — Pemesanan & Penukaran Galon Asrama",
    short_name: "GalonSync",
    description:
      "Layanan pemesanan galon isi ulang real-time dan verifikasi penukaran mandiri 1-on-1 swap Asrama Telkom University & TJ Mart.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F4F9FD",
    theme_color: "#1565A8",
    lang: "id",
    categories: ["utilities", "shopping", "lifestyle"],
    icons: [
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512x512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
