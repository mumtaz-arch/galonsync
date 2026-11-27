import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "GalonSync — Pemesanan & Penukaran Galon Asrama Telkom University",
  description:
    "Layanan pemesanan galon isi ulang real-time dan verifikasi tiket QR mandiri 1-on-1 swap untuk penghuni Asrama Telkom University & TJ Mart.",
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
    <html lang="id" className={plusJakartaSans.variable}>
      <body className="min-h-screen bg-[#F4F9FD] text-[#0F172A] antialiased">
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
