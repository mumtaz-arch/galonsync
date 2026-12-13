import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { PwaRegistrar } from "@/components/PwaRegistrar";
import "./globals.css";

export const metadata: Metadata = {
  title: "GalonSync — Pemesanan & Penukaran Galon Asrama Telkom University",
  description:
    "Layanan pemesanan galon isi ulang real-time dan verifikasi tiket QR mandiri 1-on-1 swap untuk penghuni Asrama Telkom University & TJ Mart.",
  applicationName: "GalonSync",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "GalonSync",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1565A8",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#F4F9FD] text-[#0F172A] antialiased"
      >
        <PwaRegistrar />
        {children}
        <Toaster
          position="top-center"
          richColors
          toastOptions={{
            style: {
              fontFamily: "var(--font-plus-jakarta-sans), sans-serif",
            },
          }}
        />
      </body>
    </html>
  );
}
