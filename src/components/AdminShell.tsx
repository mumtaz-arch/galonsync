"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Calendar,
  ChevronRight,
  Droplets,
  ExternalLink,
  LogOut,
  Menu,
  Package,
  QrCode,
  ReceiptText,
  Store,
  Truck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { formatDateShortID } from "@/lib/format";

interface AdminShellProps {
  children: React.ReactNode;
  breadcrumb?: string;
}

const NAV_ITEMS = [
  { href: "/admin", label: "Ringkasan Stok", icon: Package },
  { href: "/admin/tiket", label: "Antrean Tiket QR", icon: QrCode },
  { href: "/admin/restock", label: "Jadwal Restock", icon: Truck },
  { href: "/admin/rekonsiliasi", label: "Rekonsiliasi Harian", icon: ReceiptText },
];

export function AdminShell({
  children,
  breadcrumb = "Pusat Logistik Galon",
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
      toast.success("Berhasil keluar dari Dashboard Admin.");
      router.push("/admin/login");
      router.refresh();
    } catch {
      toast.error("Gagal keluar sesi.");
    } finally {
      setLoggingOut(false);
    }
  }

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full">
      <div className="flex flex-col">
        {/* Brand */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#DCEAF7]">
          <Link href="/admin" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#1565A8] flex items-center justify-center text-white shadow-2xs">
              <Droplets className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-[16px] font-bold text-[#0F172A] leading-tight">
                GalonSync
              </span>
              <span className="text-[11px] font-semibold text-slate-500 leading-none mt-0.5">
                Admin Dormitory
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-[#F4F9FD]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-4 pb-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Manajemen Logistik
          </span>
        </div>

        {/* Navigation Links */}
        <nav className="px-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] transition-all ${
                  isActive
                    ? "bg-[#1565A8] text-white font-semibold shadow-xs"
                    : "text-slate-600 hover:bg-[#F4F9FD] hover:text-[#0F172A] font-medium"
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="px-3 mt-6">
          <Link
            href="/"
            className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F4F9FD] border border-[#DCEAF7] text-[12px] font-semibold text-[#1565A8] hover:bg-[#E8F3FC] transition-colors"
          >
            <span>Lihat Aplikasi Mahasiswa</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Bottom Institutional Logos + Profile + Logout */}
      <div className="p-4 border-t border-[#DCEAF7] space-y-2.5">
        <div className="p-2.5 rounded-xl bg-white border border-[#DCEAF7] flex items-center justify-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logos/telkom-university.png"
            alt="Logo Universitas Telkom"
            className="h-8 w-auto object-contain shrink-0"
          />
          <div className="w-px h-6 bg-[#DCEAF7] shrink-0" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logos/fri-telkom.png"
            alt="Logo Fakultas Rekayasa Industri"
            className="h-6 w-auto max-w-[140px] object-contain"
          />
        </div>

        <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#F4F9FD] border border-[#DCEAF7]">
          <div className="w-9 h-9 rounded-full bg-[#1565A8] flex items-center justify-center text-white shrink-0">
            <Store className="w-4 h-4" />
          </div>
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-[13px] font-bold text-[#0F172A] truncate">
              Admin TJ Mart
            </span>
            <span className="text-[11px] text-slate-500 truncate">
              Petugas Lobi &amp; Gudang
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={loggingOut}
          onClick={handleLogout}
          className="w-full h-9 rounded-xl bg-white border border-[#DCEAF7] hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-slate-600 text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{loggingOut ? "Keluar..." : "Keluar Sesi"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F9FD] text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex fixed left-0 top-0 h-screen w-64 bg-white border-r border-[#DCEAF7] flex-col z-40">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] h-full bg-white border-r border-[#DCEAF7] z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Layout Column */}
      <div className="lg:pl-64 flex flex-col min-h-screen">
        {/* Top Sticky Header */}
        <header className="sticky top-0 h-16 bg-white/90 backdrop-blur-md border-b border-[#DCEAF7] z-30 px-4 lg:px-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-[#F4F9FD]"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-1.5 text-[13px]">
              <span className="text-slate-500 hidden sm:inline">
                Asrama Telkom University
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 hidden sm:inline" />
              <span className="font-bold text-[#1565A8]">{breadcrumb}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden xl:flex items-center gap-2.5 px-3 py-1 rounded-xl bg-white border border-[#DCEAF7]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logos/telkom-university.png"
                alt="Logo Universitas Telkom"
                className="h-7 w-auto object-contain"
              />
              <div className="w-px h-5 bg-[#DCEAF7]" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logos/fri-telkom.png"
                alt="Logo Fakultas Rekayasa Industri Telkom University"
                className="h-6 w-auto object-contain"
              />
            </div>
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[11px] font-bold text-emerald-800">
                Sistem Distribusi Aktif
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 text-slate-600 text-[12px] font-semibold px-3 py-1.5 rounded-xl bg-[#F4F9FD] border border-[#DCEAF7]">
              <Calendar className="w-3.5 h-3.5 text-[#1565A8]" />
              <span>{formatDateShortID()}</span>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 lg:px-6 py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
