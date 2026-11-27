"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Droplets,
  Loader2,
  Package,
  PlusCircle,
  QrCode,
  RefreshCw,
  Search,
  Ticket,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/AdminShell";
import { supabase } from "@/lib/supabase";
import {
  formatDateShortID,
  formatRupiah,
  getStockLevel,
} from "@/lib/format";
import {
  GALLON_PRICE,
  type Building,
  type OrderWithBuilding,
} from "@/lib/types";

export default function AdminDashboardPage() {
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [orders, setOrders] = useState<OrderWithBuilding[]>([]);
  const [loading, setLoading] = useState(true);

  const [quickToken, setQuickToken] = useState("");
  const [verifyingToken, setVerifyingToken] = useState<string | null>(null);

  const fetchDashboardData = useCallback(async () => {
    const [buildingsRes, ordersRes] = await Promise.all([
      supabase.from("buildings").select("*").order("code", { ascending: true }),
      supabase
        .from("orders")
        .select("*, buildings(id, code, name)")
        .eq("payment_status", "PAID")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    if (!buildingsRes.error && buildingsRes.data) {
      setBuildings(buildingsRes.data as Building[]);
    }
    if (!ordersRes.error && ordersRes.data) {
      setOrders(ordersRes.data as OrderWithBuilding[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchDashboardData();

    const channel = supabase
      .channel("admin-dashboard-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "buildings" },
        () => {
          fetchDashboardData();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => {
          fetchDashboardData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchDashboardData]);

  async function handleVerify(tokenToVerify: string) {
    const normalized = tokenToVerify.replace(/\s+/g, "").toUpperCase();
    if (!normalized) {
      toast.error("Masukkan kode token terlebih dahulu.");
      return;
    }

    setVerifyingToken(normalized);
    try {
      const res = await fetch("/api/admin/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token_code: normalized }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Tiket Sudah Digunakan / Tidak Valid");
        return;
      }

      toast.success(
        `Tiket ${normalized} berhasil diverifikasi! Galon kosong +${data.order?.qty || 1} di rak lobi.`
      );
      setQuickToken("");
      await fetchDashboardData();
    } catch {
      toast.error("Gagal menghubungi server verifikasi.");
    } finally {
      setVerifyingToken(null);
    }
  }

  // KPI calculations
  const totalFullStock = useMemo(
    () => buildings.reduce((sum, b) => sum + b.full_stock, 0),
    [buildings]
  );

  const totalEmptyStock = useMemo(
    () => buildings.reduce((sum, b) => sum + b.empty_stock, 0),
    [buildings]
  );

  const lowStockBuildings = useMemo(
    () => buildings.filter((b) => b.full_stock < 5),
    [buildings]
  );

  const todayOrders = useMemo(() => {
    const todayStr = new Date().toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
    });
    return orders.filter((o) => {
      const dStr = new Date(o.created_at).toLocaleDateString("id-ID", {
        timeZone: "Asia/Jakarta",
      });
      return dStr === todayStr;
    });
  }, [orders]);

  const todayRevenue = useMemo(
    () => todayOrders.reduce((sum, o) => sum + o.total_price, 0),
    [todayOrders]
  );

  const waitingCount = useMemo(
    () => orders.filter((o) => o.ticket_status === "WAITING").length,
    [orders]
  );

  return (
    <AdminShell breadcrumb="Ringkasan Stok">
      <div className="flex flex-col space-y-6">
        {/* Top Action Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-[22px] font-bold text-[#0F172A] tracking-tight">
              Pemantauan Stok &amp; Distribusi Asrama
            </h1>
            <p className="text-[14px] text-slate-500 mt-0.5">
              Status ketersediaan galon real-time Asrama Mahasiswa Telkom University
            </p>
          </div>

          <div className="flex items-center flex-wrap gap-2.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#DCEAF7] text-[12px] font-semibold text-[#0F172A]">
              <Clock className="w-3.5 h-3.5 text-[#1565A8]" />
              <span>{formatDateShortID()}</span>
            </div>
            <Link
              href="/admin/rekonsiliasi"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#DCEAF7] hover:bg-[#F4F9FD] text-[13px] font-semibold text-[#0F172A] transition-colors shadow-2xs"
            >
              <Download className="w-4 h-4 text-[#1565A8]" />
              <span>Ekspor Laporan (CSV)</span>
            </Link>
            <Link
              href="/admin/restock"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C4F435] hover:bg-[#b5e429] text-[13px] font-bold text-[#0F172A] transition-colors shadow-2xs"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Input Restock</span>
            </Link>
          </div>
        </div>

        {/* Automatic Low-Stock Alert Banner */}
        {lowStockBuildings.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-[14px] font-bold text-amber-950">
                  Peringatan Stok Menipis &amp; Kritis
                </h2>
                <p className="text-[13px] text-amber-900 mt-0.5 leading-relaxed">
                  {lowStockBuildings
                    .map((b) =>
                      b.full_stock === 0
                        ? `Gedung ${parseInt(b.code, 10) || b.code} habis (0 galon)`
                        : `Gedung ${parseInt(b.code, 10) || b.code} tersisa ${b.full_stock} galon (< 5)`
                    )
                    .join(", ")}
                  . Segera jadwalkan pengiriman restock agar tidak terjadi antrean
                  mahasiswa.
                </p>
              </div>
            </div>
            <Link
              href="/admin/restock"
              className="shrink-0 px-4 py-2 rounded-xl bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 text-[13px] font-bold transition-colors self-start md:self-auto"
            >
              Buat Jadwal Restock
            </Link>
          </div>
        )}

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* KPI 1 */}
          <div className="bg-white border border-[#DCEAF7] rounded-2xl p-5 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[12px] font-semibold text-slate-500">
                Total Galon Isi (Semua Gedung)
              </span>
              <div className="w-8 h-8 rounded-xl bg-[#E8F3FC] text-[#1565A8] flex items-center justify-center">
                <Droplets className="w-4 h-4" />
              </div>
            </div>
            <div>
              <span className="text-[28px] font-extrabold text-[#0F172A] leading-none block">
                {totalFullStock} Galon
              </span>
              <span className="text-[11px] font-semibold text-[#1565A8] mt-1.5 inline-flex items-center gap-1">
                Tersebar di {buildings.length} gedung asrama
              </span>
            </div>
          </div>

          {/* KPI 2 */}
          <div className="bg-white border border-[#DCEAF7] rounded-2xl p-5 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[12px] font-semibold text-slate-500">
                Galon Kosong di Rak Lobi
              </span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <RefreshCw className="w-4 h-4" />
              </div>
            </div>
            <div>
              <span className="text-[28px] font-extrabold text-[#0F172A] leading-none block">
                {totalEmptyStock} Galon
              </span>
              <span className="text-[11px] font-semibold text-emerald-700 mt-1.5 inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Tercatat otomatis (1-on-1 Swap)
              </span>
            </div>
          </div>

          {/* KPI 3 */}
          <div className="bg-white border border-[#DCEAF7] rounded-2xl p-5 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[12px] font-semibold text-slate-500">
                Transaksi QRIS Hari Ini
              </span>
              <div className="w-8 h-8 rounded-xl bg-sky-50 text-[#3B9AE1] flex items-center justify-center">
                <QrCode className="w-4 h-4" />
              </div>
            </div>
            <div>
              <span className="text-[28px] font-extrabold text-[#0F172A] leading-none block">
                {todayOrders.length} Pesanan
              </span>
              <span className="text-[11px] font-semibold text-slate-500 mt-1.5 block truncate">
                Total {formatRupiah(todayRevenue)} • QRIS Lunas
              </span>
            </div>
          </div>

          {/* KPI 4 */}
          <div className="bg-white border border-[#DCEAF7] rounded-2xl p-5 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[12px] font-semibold text-slate-500">
                Gedung Perlu Restock
              </span>
              <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <Truck className="w-4 h-4" />
              </div>
            </div>
            <div>
              <span
                className={`text-[28px] font-extrabold leading-none block ${
                  lowStockBuildings.length > 0 ? "text-rose-600" : "text-emerald-600"
                }`}
              >
                {lowStockBuildings.length} Gedung
              </span>
              <span className="text-[11px] font-medium text-slate-500 mt-1.5 block truncate">
                {lowStockBuildings.length > 0
                  ? lowStockBuildings
                      .map((b) => `Gedung ${parseInt(b.code, 10) || b.code}`)
                      .join(" & ")
                  : "Semua gedung stok aman"}
              </span>
            </div>
          </div>
        </div>

        {/* Main 2-Column Workspace (60% Left / 40% Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (7/12): Quick Verify + Ticket Queue */}
          <section className="lg:col-span-7 bg-white border border-[#DCEAF7] rounded-2xl p-5 shadow-2xs flex flex-col space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-[17px] font-bold text-[#0F172A]">
                  Antrean &amp; Verifikasi Tiket QR
                </h2>
                <p className="text-[13px] text-slate-500">
                  {waitingCount} mahasiswa sedang menunggu penukaran mandiri di lobi
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8F3FC] text-[#1565A8] text-[11px] font-bold self-start sm:self-auto">
                <Ticket className="w-3.5 h-3.5" />
                <span>Tarif: {formatRupiah(GALLON_PRICE)}/galon</span>
              </div>
            </div>

            {/* Quick-Verify Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleVerify(quickToken);
              }}
              className="flex flex-col sm:flex-row gap-2 bg-[#F4F9FD] border border-[#DCEAF7] p-2 rounded-xl"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={quickToken}
                  onChange={(e) => setQuickToken(e.target.value)}
                  placeholder="Ketik kode token cth: GS-03-849..."
                  className="w-full h-10 pl-9 pr-3 rounded-lg bg-white border border-[#DCEAF7] text-[13px] font-mono font-semibold text-[#0F172A] placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-[#1565A8] uppercase"
                />
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  disabled={Boolean(verifyingToken)}
                  className="px-4 h-10 rounded-lg bg-[#C4F435] hover:bg-[#b5e429] text-[#0F172A] text-[13px] font-bold inline-flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                >
                  {verifyingToken === quickToken.replace(/\s+/g, "").toUpperCase() &&
                  quickToken ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  <span>Verifikasi</span>
                </button>
                <Link
                  href="/admin/tiket?scan=1"
                  className="px-3.5 h-10 rounded-lg bg-white border border-[#DCEAF7] hover:bg-[#E8F3FC] text-[#1565A8] text-[13px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Scan QR</span>
                </Link>
              </div>
            </form>

            {/* Ticket Table (NO NIM column) */}
            <div className="overflow-x-auto">
              {loading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin text-[#1565A8]" />
                  <span className="text-[13px]">Memuat antrean tiket...</span>
                </div>
              ) : orders.length === 0 ? (
                <div className="py-12 text-center text-[13px] text-slate-500">
                  Belum ada tiket QR yang berstatus Lunas.
                </div>
              ) : (
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="bg-[#F4F9FD] text-slate-500 text-[11px] uppercase tracking-wider">
                      <th className="py-2.5 px-3 rounded-l-lg font-bold">Token</th>
                      <th className="py-2.5 px-3 font-bold">Gedung / Kamar</th>
                      <th className="py-2.5 px-3 font-bold">Nama Mahasiswa</th>
                      <th className="py-2.5 px-3 font-bold">Galon Kosong</th>
                      <th className="py-2.5 px-3 font-bold">Status</th>
                      <th className="py-2.5 px-3 rounded-r-lg font-bold text-right">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {orders.slice(0, 8).map((order) => {
                      const isCompleted = order.ticket_status === "COMPLETED";
                      const isVerifying = verifyingToken === order.token_code;
                      return (
                        <tr
                          key={order.id}
                          className="hover:bg-[#F4F9FD]/60 transition-colors"
                        >
                          <td className="py-3 px-3 font-mono font-bold text-[#1565A8] whitespace-nowrap">
                            {order.token_code}
                          </td>
                          <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                            Gd. {parseInt(order.buildings?.code || "0", 10) || "-"} /{" "}
                            {order.room_number}
                          </td>
                          <td className="py-3 px-3 font-semibold text-[#0F172A] whitespace-nowrap">
                            {order.student_name}
                          </td>
                          <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1">
                              {isCompleted ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Package className="w-3.5 h-3.5 text-[#3B9AE1]" />
                              )}
                              {order.qty} Unit{" "}
                              {isCompleted ? "(Masuk Rak)" : "(Menunggu)"}
                            </span>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {isCompleted ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                Selesai
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[11px] font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                Menunggu
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            {isCompleted ? (
                              <Link
                                href={`/ticket/${order.token_code}`}
                                className="px-3 py-1.5 rounded-lg bg-[#F4F9FD] hover:bg-[#E8F3FC] text-slate-700 text-[11px] font-semibold transition-colors"
                              >
                                Detail
                              </Link>
                            ) : (
                              <button
                                type="button"
                                disabled={isVerifying}
                                onClick={() => handleVerify(order.token_code)}
                                className="px-3 py-1.5 rounded-lg bg-[#C4F435] hover:bg-[#b5e429] text-[#0F172A] text-[11px] font-bold shadow-2xs transition-colors cursor-pointer"
                              >
                                {isVerifying ? "..." : "Verifikasi"}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#F1F5F9] text-[12px] text-slate-500">
              <span>
                Menampilkan {Math.min(8, orders.length)} dari {orders.length} tiket
                terbaru
              </span>
              <Link
                href="/admin/tiket"
                className="font-bold text-[#1565A8] hover:underline"
              >
                Lihat Semua Antrean Tiket
              </Link>
            </div>
          </section>

          {/* Right Column (5/12): Stock Progress per Building */}
          <section className="lg:col-span-5 bg-white border border-[#DCEAF7] rounded-2xl p-5 shadow-2xs flex flex-col space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-bold text-[#0F172A]">
                  Status Stok per Gedung
                </h2>
                <Building2 className="w-5 h-5 text-slate-400" />
              </div>
              <p className="text-[13px] text-slate-500 mt-0.5">
                Kapasitas rak lobi maksimal 20 galon per gedung
              </p>
            </div>

            <div className="space-y-3">
              {buildings.map((b) => {
                const level = getStockLevel(b.full_stock);
                const percent = Math.min(
                  100,
                  Math.round((b.full_stock / Math.max(1, b.max_capacity)) * 100)
                );

                return (
                  <div
                    key={b.id}
                    className="p-3.5 rounded-xl bg-[#F4F9FD] border border-[#DCEAF7] flex flex-col space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-bold text-[#0F172A]">
                        {b.name}
                      </span>
                      {level === "TERSEDIA" && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          Tersedia
                        </span>
                      )}
                      {level === "MENIPIS" && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-bold shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                          Menipis
                        </span>
                      )}
                      {level === "HABIS" && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                          Habis
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[12px] text-slate-600 font-medium">
                      <span>
                        Lobi: {b.full_stock}/{b.max_capacity} Galon Siap
                      </span>
                      <span>{b.empty_stock} Galon Kosong</span>
                    </div>

                    <div className="w-full h-2.5 rounded-full bg-[#DCEAF7] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          level === "TERSEDIA"
                            ? "bg-[#1565A8]"
                            : level === "MENIPIS"
                            ? "bg-amber-500"
                            : "bg-rose-500"
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-3.5 rounded-xl bg-[#E8F3FC] border border-[#DCEAF7] flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-[#1565A8] text-white flex items-center justify-center shrink-0">
                <Truck className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <span className="text-[12px] font-bold text-[#1565A8]">
                  Sinkronisasi Real-Time Aktif
                </span>
                <span className="text-[12px] text-slate-700">
                  Perubahan stok otomatis tersinkron ke aplikasi mahasiswa.
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </AdminShell>
  );
}
