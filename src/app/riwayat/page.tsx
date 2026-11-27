"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Droplets,
  Info,
  Loader2,
  QrCode,
  ReceiptText,
  Search,
  ShoppingBag,
} from "lucide-react";
import { toast } from "sonner";
import { StudentShell } from "@/components/StudentShell";
import { supabase } from "@/lib/supabase";
import { getLocalOrders, saveLocalOrder } from "@/lib/local-orders";
import { formatDateTimeWIB, formatRupiah } from "@/lib/format";
import type { OrderWithBuilding } from "@/lib/types";

type FilterType = "all" | "active" | "completed";

export default function RiwayatPage() {
  const [orders, setOrders] = useState<OrderWithBuilding[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>("all");
  const [lookupToken, setLookupToken] = useState("");
  const [lookingUp, setLookingUp] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadHistory() {
      setLoading(true);
      const localRecords = getLocalOrders();
      const tokens = localRecords.map((r) => r.token_code);

      if (tokens.length === 0) {
        if (active) {
          setOrders([]);
          setLoading(false);
        }
        return;
      }

      const { data, error } = await supabase
        .from("orders")
        .select("*, buildings(id, code, name)")
        .in("token_code", tokens)
        .order("created_at", { ascending: false });

      if (!active) return;

      if (error) {
        toast.error("Gagal menyinkronkan status pesanan terbaru.");
        setLoading(false);
        return;
      }

      setOrders((data || []) as OrderWithBuilding[]);
      setLoading(false);
    }

    loadHistory();

    return () => {
      active = false;
    };
  }, []);

  async function handleLookupToken(e: React.FormEvent) {
    e.preventDefault();
    const normalized = lookupToken.replace(/\s+/g, "").toUpperCase();
    if (!normalized) return;

    setLookingUp(true);
    try {
      const { data, error } = await supabase
        .from("orders")
        .select("*, buildings(id, code, name)")
        .eq("token_code", normalized)
        .maybeSingle();

      if (error || !data) {
        toast.error(`Token ${normalized} tidak ditemukan.`);
        return;
      }

      const found = data as OrderWithBuilding;
      saveLocalOrder({
        token_code: found.token_code,
        student_name: found.student_name,
        room_number: found.room_number,
        building_code: found.buildings?.code || "",
        building_name: found.buildings?.name || "Gedung Asrama",
        qty: found.qty,
        total_price: found.total_price,
        created_at: found.created_at,
      });

      setOrders((prev) => {
        const filtered = prev.filter((o) => o.token_code !== found.token_code);
        return [found, ...filtered];
      });
      setLookupToken("");
      toast.success(`Tiket ${found.token_code} ditambahkan ke riwayat Anda.`);
    } finally {
      setLookingUp(false);
    }
  }

  const activeOrders = useMemo(
    () =>
      orders.filter(
        (o) => o.payment_status === "PAID" && o.ticket_status === "WAITING"
      ),
    [orders]
  );

  const pendingOrders = useMemo(
    () => orders.filter((o) => o.payment_status === "PENDING"),
    [orders]
  );

  const completedOrders = useMemo(
    () => orders.filter((o) => o.ticket_status === "COMPLETED"),
    [orders]
  );

  const showActiveSection = filter === "all" || filter === "active";
  const showCompletedSection = filter === "all" || filter === "completed";

  return (
    <StudentShell subtitle="Riwayat Pesanan">
      <div className="px-4 pt-5 pb-4 flex flex-col gap-4">
        {/* Page Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[20px] font-bold text-[#0F172A] tracking-tight">
              Riwayat Pesanan
            </h1>
            <p className="text-[13px] text-slate-500">
              Daftar transaksi dan tiket penukaran galon Anda
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#E8F3FC] text-[#1565A8] flex items-center justify-center shrink-0">
            <Droplets className="w-5 h-5" />
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
          {(
            [
              { id: "all", label: "Semua" },
              { id: "active", label: `Siap Ditukar (${activeOrders.length})` },
              { id: "completed", label: `Selesai (${completedOrders.length})` },
            ] as const
          ).map((tab) => {
            const isSelected = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-4 py-1.5 rounded-full text-[12px] font-bold shrink-0 transition-all cursor-pointer ${
                  isSelected
                    ? "bg-[#C4F435] text-[#0F172A] shadow-2xs"
                    : "bg-white border border-[#DCEAF7] text-slate-600 hover:bg-[#F4F9FD]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Quick Token Lookup Bar */}
        <form
          onSubmit={handleLookupToken}
          className="bg-white border border-[#DCEAF7] rounded-2xl p-2.5 flex items-center gap-2 shadow-2xs"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={lookupToken}
              onChange={(e) => setLookupToken(e.target.value)}
              placeholder="Lacak token (cth: GS-03-849)..."
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#F4F9FD] text-[13px] font-medium text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#1565A8] uppercase"
            />
          </div>
          <button
            type="submit"
            disabled={lookingUp || !lookupToken.trim()}
            className="h-9 px-3.5 rounded-xl bg-[#1565A8] hover:bg-[#0F4C81] disabled:opacity-50 text-white text-[12px] font-bold transition-colors shrink-0 cursor-pointer"
          >
            {lookingUp ? "Mencari..." : "Lacak"}
          </button>
        </form>

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#1565A8]" />
            <span className="text-[13px]">Menyinkronkan riwayat pesanan...</span>
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white border border-[#DCEAF7] rounded-2xl p-8 text-center flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#E8F3FC] text-[#1565A8] flex items-center justify-center">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-[16px] font-bold text-[#0F172A]">
                Belum Ada Riwayat Pesanan
              </h2>
              <p className="text-[13px] text-slate-500 mt-1">
                Pesanan galon yang Anda buat dari perangkat ini akan muncul
                otomatis di sini.
              </p>
            </div>
            <Link
              href="/"
              className="mt-1 px-5 py-2.5 rounded-xl bg-[#C4F435] hover:bg-[#b5e429] text-[#0F172A] text-[13px] font-bold inline-flex items-center gap-1.5"
            >
              <span>Pesan Galon Sekarang</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <>
            {/* Active Tickets Section */}
            {showActiveSection && activeOrders.length > 0 && (
              <section className="flex flex-col gap-3">
                {activeOrders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-2xl bg-white border border-[#DCEAF7] shadow-sm overflow-hidden"
                  >
                    <div className="px-4 py-2.5 bg-[#E8F3FC]/70 border-b border-[#DCEAF7] flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="relative flex h-2.5 w-2.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#1565A8] opacity-75" />
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#1565A8]" />
                        </span>
                        <span className="text-[11px] font-bold text-[#1565A8] uppercase tracking-wider">
                          Tiket Aktif Saat Ini
                        </span>
                      </div>
                      <span className="text-[11px] font-medium text-slate-500">
                        {formatDateTimeWIB(order.created_at)}
                      </span>
                    </div>

                    <div className="p-4 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold text-slate-500 block">
                            Kode Penukaran
                          </span>
                          <span className="text-[18px] font-mono font-extrabold tracking-wider text-[#0F172A]">
                            {order.token_code}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          Siap Ditukar
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-[#F4F9FD] flex flex-col gap-1.5 text-[12px]">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Penerima</span>
                          <span className="font-bold text-[#0F172A]">
                            {order.student_name}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Lokasi Kamar</span>
                          <span className="font-semibold text-[#0F172A]">
                            {order.buildings?.name?.split("—")[0]?.trim() ||
                              "Gedung"}{" "}
                            — {order.room_number}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Rincian</span>
                          <span className="font-semibold text-[#1565A8]">
                            {order.qty} Galon Isi • {formatRupiah(order.total_price)}
                          </span>
                        </div>
                      </div>

                      <Link
                        href={`/ticket/${order.token_code}`}
                        className="w-full h-11 rounded-xl bg-[#C4F435] hover:bg-[#b5e429] text-[#0F172A] font-bold text-[14px] flex items-center justify-center gap-2 shadow-2xs transition-colors"
                      >
                        <QrCode className="w-4 h-4" />
                        <span>Buka Tiket QR</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>
                ))}
              </section>
            )}

            {/* Pending Payment Orders */}
            {filter === "all" && pendingOrders.length > 0 && (
              <section className="flex flex-col gap-2.5">
                <h2 className="text-[14px] font-bold text-[#0F172A]">
                  Menunggu Pembayaran
                </h2>
                {pendingOrders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-2xl bg-white border border-amber-200 p-4 flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[15px] text-[#0F172A]">
                        {order.token_code}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-bold">
                        <Clock className="w-3 h-3" />
                        Menunggu Bayar
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[12px] text-slate-600">
                      <span>
                        {order.buildings?.name?.split("—")[0]?.trim()} •{" "}
                        {order.qty} Galon
                      </span>
                      <span className="font-bold text-[#0F172A]">
                        {formatRupiah(order.total_price)}
                      </span>
                    </div>
                    <Link
                      href={`/ticket/${order.token_code}`}
                      className="text-[12px] font-bold text-[#1565A8] hover:underline inline-flex items-center gap-1 self-end"
                    >
                      <span>Lanjutkan Pembayaran</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ))}
              </section>
            )}

            {/* Completed Orders Section */}
            {showCompletedSection && completedOrders.length > 0 && (
              <section className="flex flex-col gap-3">
                <div className="flex items-center justify-between pt-1">
                  <h2 className="text-[16px] font-bold text-[#0F172A]">
                    Pesanan Selesai
                  </h2>
                  <span className="text-[11px] font-bold text-slate-500 px-2.5 py-0.5 rounded-full bg-white border border-[#DCEAF7]">
                    {completedOrders.length} Selesai
                  </span>
                </div>

                {completedOrders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-2xl bg-white border border-[#DCEAF7] p-4 flex flex-col gap-3 shadow-2xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[15px] font-mono font-bold text-[#0F172A]">
                          {order.token_code}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          Selesai
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500">
                        {formatDateTimeWIB(order.verified_at || order.created_at)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#F4F9FD]">
                      <div className="flex flex-col">
                        <span className="text-[12px] font-bold text-[#0F172A]">
                          {order.buildings?.name?.split("—")[0]?.trim() ||
                            "Gedung"}{" "}
                          • {order.qty} Galon
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Telah Ditukar di Rak Lobi
                        </span>
                      </div>
                      <span className="text-[14px] font-bold text-[#1565A8]">
                        {formatRupiah(order.total_price)}
                      </span>
                    </div>

                    <div className="flex justify-end">
                      <Link
                        href={`/ticket/${order.token_code}`}
                        className="px-3.5 py-1.5 rounded-lg bg-[#F4F9FD] hover:bg-[#E8F3FC] text-[#0F172A] text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <ReceiptText className="w-3.5 h-3.5 text-[#1565A8]" />
                        <span>Lihat Bukti</span>
                      </Link>
                    </div>
                  </div>
                ))}
              </section>
            )}

            {/* Empty filter result */}
            {((filter === "active" && activeOrders.length === 0) ||
              (filter === "completed" && completedOrders.length === 0)) && (
              <div className="bg-white border border-[#DCEAF7] rounded-2xl p-6 text-center text-[13px] text-slate-500">
                Tidak ada pesanan pada kategori ini.
              </div>
            )}
          </>
        )}

        {/* Info Footer */}
        <div className="rounded-2xl bg-[#E8F3FC]/60 border border-[#DCEAF7] p-3.5 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-[#1565A8] mt-0.5 shrink-0" />
          <p className="text-[12px] text-slate-600 leading-relaxed">
            Riwayat tersimpan otomatis di perangkat Anda dan disinkronkan secara
            real-time dengan server GalonSync. Gunakan kolom Lacak Token jika
            memesan dari perangkat lain.
          </p>
        </div>
      </div>
    </StudentShell>
  );
}
