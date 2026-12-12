"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Droplets,
  Headset,
  ReceiptText,
  ShieldCheck,
  Truck,
} from "lucide-react";

interface StudentShellProps {
  subtitle: string;
  children: React.ReactNode;
  hideBottomNav?: boolean;
}

export function StudentShell({
  subtitle,
  children,
  hideBottomNav = false,
}: StudentShellProps) {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Pesan", icon: Truck },
    { href: "/riwayat", label: "Riwayat", icon: ReceiptText },
    { href: "/bantuan", label: "Bantuan", icon: Headset },
  ];

  return (
    <div className="min-h-screen bg-[#E9F2FA] flex justify-center">
      <div className="w-full max-w-[430px] min-h-screen bg-[#F4F9FD] flex flex-col relative shadow-[0_0_40px_rgba(21,101,168,0.08)]">
        {/* Top Sticky Header */}
        <header className="sticky top-0 z-40 h-16 px-4 bg-white/95 backdrop-blur-xl border-b border-[#DCEAF7] flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#1565A8] flex items-center justify-center text-white shrink-0 shadow-xs">
              <Droplets className="w-5 h-5" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[17px] font-bold text-[#0F172A] leading-tight tracking-tight">
                  GalonSync
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#E8F3FC] text-[#1565A8] text-[10px] font-bold tracking-wide">
                  Asrama Telkom
                </span>
              </div>
              <span className="text-[11px] font-medium text-slate-500 truncate">
                {subtitle}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <div className="h-9 px-2 rounded-xl bg-white border border-[#DCEAF7] flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logos/telkom-university.png"
                alt="Universitas Telkom"
                className="h-7 w-auto object-contain"
              />
            </div>

            <Link
              href="/admin"
              title="Portal Admin TJ Mart"
              className="w-9 h-9 rounded-full bg-[#F4F9FD] border border-[#DCEAF7] hover:bg-[#E8F3FC] text-[#1565A8] flex items-center justify-center transition-colors shrink-0"
            >
              <ShieldCheck className="w-4 h-4" />
            </Link>
          </div>
        </header>

        {/* Main Content */}
        <main className={`flex-1 flex flex-col ${hideBottomNav ? "pb-8" : "pb-24"}`}>
          {children}

          {/* Official Institutional Logos Footer */}
          <footer className="px-4 pt-5 pb-2 mt-auto">
            <div className="bg-white border border-[#DCEAF7] rounded-2xl px-4 py-3 flex flex-col items-center gap-2.5 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Didukung Oleh
              </span>
              <div className="flex items-center justify-center gap-3.5 w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logos/telkom-university.png"
                  alt="Logo Universitas Telkom"
                  className="h-10 w-auto object-contain shrink-0"
                />
                <div className="w-px h-8 bg-[#DCEAF7] shrink-0" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logos/fri-telkom.png"
                  alt="Logo Fakultas Rekayasa Industri Telkom University"
                  className="h-8 w-auto max-w-[200px] object-contain"
                />
              </div>
            </div>
          </footer>
        </main>

        {/* Fixed Bottom Navigation */}
        {!hideBottomNav && (
          <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-40 bg-white/95 backdrop-blur-xl border-t border-[#DCEAF7] shadow-[0_-4px_16px_rgba(21,101,168,0.06)]">
            <div className="h-16 px-4 grid grid-cols-3 items-center">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex flex-col items-center justify-center min-h-[44px] gap-1 rounded-xl transition-colors ${
                      isActive
                        ? "text-[#1565A8] font-bold"
                        : "text-slate-500 hover:text-slate-800 font-medium"
                    }`}
                  >
                    <Icon
                      className={`w-5 h-5 ${
                        isActive ? "stroke-[2.4]" : "stroke-[1.9]"
                      }`}
                    />
                    <span className="text-[12px] leading-none">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
