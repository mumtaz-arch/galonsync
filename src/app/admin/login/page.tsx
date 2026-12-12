"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Droplets,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@tjmart.telkomuniversity.ac.id");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error("Email dan kata sandi wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          remember,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Login gagal. Periksa email dan kata sandi.");
        return;
      }

      toast.success("Berhasil masuk ke Dashboard Admin TJ Mart.");
      router.push("/admin");
      router.refresh();
    } catch {
      toast.error("Gagal menghubungi server autentikasi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F9FD] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-[440px]">
        <div className="mb-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-500 hover:text-[#1565A8] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Aplikasi Mahasiswa</span>
          </Link>
        </div>

        <div className="relative overflow-hidden bg-white border border-[#DCEAF7] rounded-2xl shadow-lg p-6 sm:p-8">
          {/* Top Gradient Bar */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-ocean-gradient" />

          {/* Brand Header */}
          <div className="flex flex-col items-center text-center mb-6">
            <div className="flex items-center justify-center gap-3 px-4 py-2 rounded-2xl bg-[#F4F9FD] border border-[#DCEAF7] mb-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logos/telkom-university.png"
                alt="Logo Universitas Telkom"
                className="h-9 w-auto object-contain shrink-0"
              />
              <div className="w-px h-7 bg-[#DCEAF7] shrink-0" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logos/fri-telkom.png"
                alt="Logo Fakultas Rekayasa Industri Telkom University"
                className="h-7 w-auto max-w-[180px] object-contain"
              />
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#E8F3FC] border border-[#DCEAF7] flex items-center justify-center text-[#1565A8] mb-3 shadow-2xs">
              <Droplets className="w-6 h-6" />
            </div>
            <span className="text-[18px] font-bold text-[#0F172A]">
              GalonSync Admin
            </span>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mt-0.5">
              TJ Mart &amp; Logistik Asrama Telkom
            </span>
          </div>

          <div className="text-left mb-6">
            <h1 className="text-[20px] font-bold text-[#0F172A]">
              Masuk ke Dashboard Operasional
            </h1>
            <p className="text-[13px] text-slate-500 mt-1 leading-relaxed">
              Kelola pemantauan stok real-time, verifikasi tiket QR, dan jadwal
              restock galon.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-email"
                className="block text-[12px] font-bold text-[#0F172A]"
              >
                Email / ID Petugas
              </label>
              <div className="relative flex items-center">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@tjmart.telkomuniversity.ac.id"
                  className="w-full h-11 pl-10 pr-4 bg-[#F4F9FD] border border-[#DCEAF7] text-[#0F172A] text-[14px] rounded-xl focus:bg-white focus:outline-none focus:border-[#1565A8] transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-password"
                className="block text-[12px] font-bold text-[#0F172A]"
              >
                Kata Sandi
              </label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi admin"
                  className="w-full h-11 pl-10 pr-11 bg-[#F4F9FD] border border-[#DCEAF7] text-[#0F172A] text-[14px] rounded-xl focus:bg-white focus:outline-none focus:border-[#1565A8] transition-colors"
                />
                <button
                  type="button"
                  aria-label="Tampilkan atau sembunyikan kata sandi"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 text-slate-400 hover:text-[#0F172A] p-1 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#1565A8] cursor-pointer"
                />
                <span className="text-[12px] text-slate-600">
                  Ingat saya di perangkat ini
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 bg-[#C4F435] hover:bg-[#b5e429] disabled:opacity-60 text-[#0F172A] font-bold text-[14px] rounded-xl flex items-center justify-center gap-2 shadow-xs transition-all active:scale-[0.99] cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <>
                  <span>Masuk Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Footer Strip */}
          <div className="mt-6 pt-4 bg-[#F4F9FD] border-t border-[#DCEAF7] -mx-6 -mb-6 sm:-mx-8 sm:-mb-8 px-6 py-4 flex items-center justify-center gap-2 text-slate-500">
            <ShieldCheck className="w-4 h-4 text-[#1565A8] shrink-0" />
            <p className="text-[11px] font-medium leading-tight">
              Akses Terproteksi HTTP-only Cookie • Khusus Petugas Operasional TJ
              Mart
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
