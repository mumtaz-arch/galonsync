"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Scanner } from "@yudiel/react-qr-scanner";
import {
  AlertCircle,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Filter,
  ImageIcon,
  Info,
  Loader2,
  QrCode,
  ReceiptText,
  Search,
  Ticket,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/AdminShell";
import { supabase } from "@/lib/supabase";
import {
  formatAuditTimestampWIB,
  formatDateTimeWIB,
  formatRupiah,
  formatTimeWIB,
} from "@/lib/format";
import type { Building, OrderWithBuilding } from "@/lib/types";

export default function AdminTiketPage() {
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [orders, setOrders] = useState<OrderWithBuilding[]>([]);
  const [loading, setLoading] = useState(true);

  // Verification controls
  const [manualToken, setManualToken] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<{
    type: "success" | "error";
    title: string;
    description: string;
  } | null>(null);
  const lastScannedRef = useRef<{ code: string; at: number }>({
    code: "",
    at: 0,
  });

  // Table filters
  const [searchQuery, setSearchQuery] = useState("");
  const [buildingFilter, setBuildingFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Detail & Photo Lightbox modals
  const [detailOrder, setDetailOrder] = useState<OrderWithBuilding | null>(
    null
  );
  const [lightboxOrder, setLightboxOrder] = useState<OrderWithBuilding | null>(
    null
  );

  const loadData = useCallback(async () => {
    const [bRes, oRes] = await Promise.all([
      supabase.from("buildings").select("*").order("code", { ascending: true }),
      supabase
        .from("orders")
        .select("*, buildings(id, code, name)")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    if (!bRes.error && bRes.data) {
      setBuildings(bRes.data as Building[]);
    }
    if (!oRes.error && oRes.data) {
      setOrders(oRes.data as OrderWithBuilding[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("scan") === "1") {
        setCameraOpen(true);
      }
    }

    const channel = supabase
      .channel("admin-tiket-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => {
          loadData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadData]);

  const verifyToken = useCallback(
    async (rawCode: string) => {
      const tokenCode = rawCode.replace(/\s+/g, "").toUpperCase();
      if (!tokenCode) {
        toast.error("Masukkan kode token terlebih dahulu.");
        return;
      }

      setVerifying(true);
      try {
        const res = await fetch("/api/admin/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token_code: tokenCode }),
        });

        const data = await res.json();

        if (!res.ok) {
          const errMsg = data.error || "Tiket Sudah Digunakan / Tidak Valid";
          setVerifyFeedback({
            type: "error",
            title: errMsg,
            description: `Token ${tokenCode} ditolak oleh sistem. Pastikan pembayaran sudah lunas dan tiket belum pernah dipakai.`,
          });
          toast.error(errMsg);
          return;
        }

        const verifiedOrder = data.order as OrderWithBuilding;
        setVerifyFeedback({
          type: "success",
          title: `Token ${verifiedOrder.token_code} Berhasil Divalidasi`,
          description: `${verifiedOrder.student_name} (${verifiedOrder.room_number}) — ${verifiedOrder.qty} Galon siap diserahkan dan galon kosong tercatat masuk rak.`,
        });
        toast.success(`Tiket ${verifiedOrder.token_code} selesai diverifikasi!`);
        setManualToken("");
        await loadData();
      } catch {
        toast.error("Terjadi gangguan jaringan saat memverifikasi tiket.");
      } finally {
        setVerifying(false);
      }
    },
    [loadData]
  );

  function handleCameraScan(detectedCodes: { rawValue: string }[]) {
    if (!detectedCodes || detectedCodes.length === 0 || verifying) return;
    const rawValue = detectedCodes[0]?.rawValue?.trim();
    if (!rawValue) return;

    const now = Date.now();
    if (
      lastScannedRef.current.code === rawValue &&
      now - lastScannedRef.current.at < 3500
    ) {
      return;
    }

    lastScannedRef.current = { code: rawValue, at: now };
    setManualToken(rawValue);
    verifyToken(rawValue);
  }

  const waitingCount = useMemo(
    () =>
      orders.filter(
        (o) => o.payment_status === "PAID" && o.ticket_status === "WAITING"
      ).length,
    [orders]
  );

  const completedCount = useMemo(
    () => orders.filter((o) => o.ticket_status === "COMPLETED").length,
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return orders.filter((order) => {
      const matchesQuery =
        !q ||
        order.token_code.toLowerCase().includes(q) ||
        order.student_name.toLowerCase().includes(q) ||
        order.room_number.toLowerCase().includes(q);

      const matchesBuilding =
        buildingFilter === "all" ||
        String(order.building_id) === buildingFilter;

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "WAITING" &&
          order.payment_status === "PAID" &&
          order.ticket_status === "WAITING") ||
        (statusFilter === "COMPLETED" && order.ticket_status === "COMPLETED") ||
        (statusFilter === "PENDING" && order.payment_status === "PENDING");

      return matchesQuery && matchesBuilding && matchesStatus;
    });
  }, [orders, searchQuery, buildingFilter, statusFilter]);

  return (
    <AdminShell breadcrumb="Antrean Tiket QR">
      <div className="flex flex-col space-y-6">
        {/* Top Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              <span>Logistik Distribusi</span>
              <span>/</span>
              <span className="text-[#1565A8]">Validasi Loket</span>
            </div>
            <h1 className="text-[24px] font-bold text-[#0F172A] tracking-tight">
              Antrean Tiket &amp; Audit Bukti Foto Penukaran
            </h1>
            <p className="text-[14px] text-slate-500 mt-0.5">
              Pantau bukti foto mandiri galon kosong, cocokkan timestamp CCTV
              lobi, atau lakukan verifikasi manual darurat
            </p>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[12px] font-bold self-start lg:self-auto">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{cameraOpen ? "Kamera Scanner Aktif" : "Scanner Siap"}</span>
          </div>
        </div>

        {/* 2-Column Verification Card */}
        <section className="bg-white border border-[#DCEAF7] rounded-2xl p-6 shadow-2xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left: Manual Token Entry */}
            <div className="lg:col-span-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    Cadangan Kamera Bermasalah
                  </span>
                </div>
                <h2 className="text-[18px] font-bold text-[#0F172A]">
                  Verifikasi Manual (Darurat)
                </h2>
                <p className="text-[13px] text-slate-500 mt-1">
                  Gunakan sebagai cadangan apabila kamera HP mahasiswa
                  bermasalah saat mengunggah foto bukti di rak lobi
                </p>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    verifyToken(manualToken);
                  }}
                  className="mt-5 space-y-4"
                >
                  <div>
                    <label
                      htmlFor="manual-token"
                      className="block text-[12px] font-bold text-[#0F172A] mb-2"
                    >
                      Kode Token Mahasiswa
                    </label>
                    <div className="relative flex items-center">
                      <Ticket className="w-5 h-5 text-slate-400 absolute left-3.5 pointer-events-none" />
                      <input
                        id="manual-token"
                        type="text"
                        value={manualToken}
                        onChange={(e) => setManualToken(e.target.value)}
                        placeholder="GS-03-849"
                        className="w-full h-12 pl-11 pr-4 bg-[#F4F9FD] border border-[#DCEAF7] rounded-xl font-mono text-[18px] font-bold text-[#0F172A] tracking-wider uppercase focus:outline-none focus:bg-white focus:border-[#1565A8] transition-colors"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-2 flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5 text-[#3B9AE1] shrink-0" />
                      <span>
                        Pastikan galon kosong sudah diletakkan di rak lobi sebelum
                        verifikasi.
                      </span>
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={verifying || !manualToken.trim()}
                    className="w-full h-12 bg-[#C4F435] hover:bg-[#b5e429] disabled:opacity-50 text-[#0F172A] font-bold text-[14px] rounded-xl flex items-center justify-center gap-2 shadow-2xs transition-colors cursor-pointer"
                  >
                    {verifying ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Memverifikasi Token...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-5 h-5" />
                        <span>Verifikasi Sekarang</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>

            {/* Divider */}
            <div className="hidden lg:flex lg:col-span-1 justify-center py-2">
              <div className="w-px h-full bg-[#DCEAF7]" />
            </div>

            {/* Right: Live Camera QR Scanner */}
            <div className="lg:col-span-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#3B9AE1]" />
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Pemindaian Langsung Web Admin
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                      cameraOpen
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-[#E8F3FC] text-[#1565A8]"
                    }`}
                  >
                    {cameraOpen ? "Kamera Aktif" : "Siaga"}
                  </span>
                </div>
                <h2 className="text-[18px] font-bold text-[#0F172A]">
                  Verifikasi Manual (Darurat) — Scan QR
                </h2>
                <p className="text-[13px] text-slate-500 mt-1">
                  Cadangan pemindaian QR langsung oleh admin jika kamera HP
                  mahasiswa tidak dapat mengunggah bukti foto
                </p>

                {/* Viewfinder Container */}
                <div className="mt-4 relative w-full h-56 rounded-xl bg-[#0F172A] border border-[#DCEAF7] overflow-hidden flex items-center justify-center">
                  {cameraOpen ? (
                    <div className="w-full h-full">
                      <Scanner
                        onScan={handleCameraScan}
                        onError={() => {
                          toast.error(
                            "Tidak dapat mengakses kamera. Pastikan izin kamera diaktifkan pada browser."
                          );
                        }}
                        styles={{
                          container: { width: "100%", height: "100%" },
                          video: { objectFit: "cover" },
                        }}
                      />
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center text-center px-6 gap-2">
                      <div className="w-14 h-14 rounded-2xl bg-white/10 text-sky-300 flex items-center justify-center">
                        <QrCode className="w-8 h-8" />
                      </div>
                      <span className="text-[13px] font-semibold text-white">
                        Kamera Belum Diaktifkan
                      </span>
                      <span className="text-[11px] text-slate-300">
                        Klik tombol di bawah untuk memindai QR langsung dari web
                        admin
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-4">
                <button
                  type="button"
                  onClick={() => setCameraOpen((prev) => !prev)}
                  className={`w-full h-12 font-bold text-[14px] rounded-xl flex items-center justify-center gap-2 transition-colors shadow-2xs cursor-pointer ${
                    cameraOpen
                      ? "bg-rose-600 hover:bg-rose-700 text-white"
                      : "bg-[#1565A8] hover:bg-[#0F4C81] text-white"
                  }`}
                >
                  {cameraOpen ? (
                    <>
                      <CameraOff className="w-4 h-4" />
                      <span>Tutup Kamera Scan QR</span>
                    </>
                  ) : (
                    <>
                      <Camera className="w-4 h-4" />
                      <span>Buka Kamera Scan QR</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Verification Feedback Banner */}
        {verifyFeedback && (
          <div
            className={`rounded-2xl p-4 border flex items-center justify-between gap-4 shadow-2xs ${
              verifyFeedback.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                : "bg-rose-50 border-rose-200 text-rose-950"
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  verifyFeedback.type === "success"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-rose-100 text-rose-700"
                }`}
              >
                {verifyFeedback.type === "success" ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <AlertCircle className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="text-[15px] font-bold">{verifyFeedback.title}</h3>
                <p className="text-[13px] opacity-90">
                  {verifyFeedback.description}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setVerifyFeedback(null)}
              className="p-1.5 rounded-lg hover:bg-black/5 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Filter & Search Toolbar */}
        <section className="bg-white border border-[#DCEAF7] rounded-2xl p-4 shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari Nama Mahasiswa atau Token (cth: Fakhri / GS-03)..."
                className="w-full h-10 pl-10 pr-4 bg-[#F4F9FD] border border-[#DCEAF7] rounded-xl text-[13px] text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#1565A8]"
              />
            </div>

            <div className="relative flex items-center">
              <select
                value={buildingFilter}
                onChange={(e) => setBuildingFilter(e.target.value)}
                className="h-10 pl-3.5 pr-8 bg-[#F4F9FD] border border-[#DCEAF7] text-[#0F172A] text-[13px] font-semibold rounded-xl focus:outline-none focus:border-[#1565A8] cursor-pointer"
              >
                <option value="all">Semua Gedung</option>
                {buildings.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    Gedung {parseInt(b.code, 10) || b.code}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative flex items-center">
              <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 pl-8 pr-8 bg-[#F4F9FD] border border-[#DCEAF7] text-[#0F172A] text-[13px] font-semibold rounded-xl focus:outline-none focus:border-[#1565A8] cursor-pointer"
              >
                <option value="all">Semua Status</option>
                <option value="WAITING">Menunggu Tukar</option>
                <option value="COMPLETED">Selesai</option>
                <option value="PENDING">Menunggu Bayar</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[12px] font-bold">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              {waitingCount} Menunggu
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[12px] font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              {completedCount} Selesai
            </span>
          </div>
        </section>

        {/* Full-Width Filterable Ticket Table */}
        <section className="bg-white border border-[#DCEAF7] rounded-2xl shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            {loading ? (
              <div className="py-16 flex items-center justify-center gap-2 text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin text-[#1565A8]" />
                <span className="text-[13px]">Memuat daftar tiket QR...</span>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="py-14 text-center flex flex-col items-center gap-2">
                <Search className="w-8 h-8 text-slate-300" />
                <h3 className="text-[15px] font-bold text-[#0F172A]">
                  Tidak Ada Tiket yang Sesuai
                </h3>
                <p className="text-[13px] text-slate-500">
                  Sesuaikan kata kunci pencarian atau filter status di atas.
                </p>
              </div>
            ) : (
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="bg-[#F4F9FD] border-b border-[#DCEAF7] text-slate-500 text-[11px] uppercase tracking-wider">
                    <th className="py-3.5 px-5 font-bold">Token QR</th>
                    <th className="py-3.5 px-4 font-bold">Waktu Pesan</th>
                    <th className="py-3.5 px-4 font-bold">Nama Mahasiswa</th>
                    <th className="py-3.5 px-4 font-bold">Gedung / Kamar</th>
                    <th className="py-3.5 px-4 font-bold">Pembayaran</th>
                    <th className="py-3.5 px-4 font-bold">Bukti Foto &amp; Waktu</th>
                    <th className="py-3.5 px-4 font-bold">Status</th>
                    <th className="py-3.5 px-5 font-bold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredOrders.map((order) => {
                    const isCompleted = order.ticket_status === "COMPLETED";
                    const isPaidWaiting =
                      order.payment_status === "PAID" &&
                      order.ticket_status === "WAITING";

                    return (
                      <tr
                        key={order.id}
                        className="hover:bg-[#F4F9FD]/60 transition-colors"
                      >
                        <td className="py-3.5 px-5 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-[#E8F3FC] text-[#1565A8] flex items-center justify-center font-mono text-[11px] font-bold">
                              QR
                            </div>
                            <span className="font-mono font-bold text-[15px] text-[#0F172A]">
                              {order.token_code}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                          {formatTimeWIB(order.created_at)}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-[#0F172A] whitespace-nowrap">
                          {order.student_name}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2.5 py-1 rounded-lg bg-[#F4F9FD] border border-[#DCEAF7] text-slate-700 text-[12px] font-medium">
                            Gd. {parseInt(order.buildings?.code || "0", 10) || "-"}{" "}
                            — {order.room_number}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="font-bold text-[#0F172A]">
                              {formatRupiah(order.total_price)} ({order.qty}x)
                            </span>
                            <span
                              className={`text-[11px] font-semibold ${
                                order.payment_status === "PAID"
                                  ? "text-emerald-700"
                                  : "text-amber-700"
                              }`}
                            >
                              {order.payment_status === "PAID"
                                ? "QRIS Lunas"
                                : "Menunggu Bayar"}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {order.proof_photo_url ? (
                            <button
                              type="button"
                              onClick={() => setLightboxOrder(order)}
                              className="flex items-center gap-2.5 text-left group cursor-pointer"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={order.proof_photo_url}
                                alt={`Bukti foto ${order.token_code}`}
                                className="w-11 h-11 rounded-lg object-cover border border-[#DCEAF7] group-hover:border-[#1565A8] group-hover:ring-2 group-hover:ring-[#1565A8]/20 transition-all shrink-0"
                              />
                              <div className="flex flex-col">
                                <span className="text-[11px] font-bold text-[#1565A8] group-hover:underline">
                                  Lihat Foto Audit
                                </span>
                                <span className="text-[11px] font-mono text-slate-500">
                                  {order.verified_at
                                    ? formatAuditTimestampWIB(order.verified_at)
                                    : "-"}
                                </span>
                              </div>
                            </button>
                          ) : isCompleted ? (
                            <div className="flex flex-col">
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                                <ImageIcon className="w-3.5 h-3.5 text-slate-400" />
                                Verifikasi Manual
                              </span>
                              <span className="text-[11px] font-mono text-slate-500">
                                {order.verified_at
                                  ? formatAuditTimestampWIB(order.verified_at)
                                  : "-"}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[12px] text-slate-400">
                              Belum diunggah
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {isCompleted ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              Selesai
                            </span>
                          ) : isPaidWaiting ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[11px] font-bold">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                              Menunggu Tukar
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                              Belum Lunas
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2">
                            {isPaidWaiting && (
                              <button
                                type="button"
                                disabled={verifying}
                                onClick={() => verifyToken(order.token_code)}
                                className="h-8 px-3 bg-[#C4F435] hover:bg-[#b5e429] text-[#0F172A] text-[12px] font-bold rounded-lg inline-flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Verifikasi</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDetailOrder(order)}
                              className="h-8 px-3 bg-[#F4F9FD] hover:bg-[#E8F3FC] text-slate-700 text-[12px] font-semibold rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <ReceiptText className="w-3.5 h-3.5 text-[#1565A8]" />
                              <span>Detail</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="px-5 py-3 bg-[#F4F9FD]/50 border-t border-[#DCEAF7] text-[12px] text-slate-500">
            Menampilkan{" "}
            <span className="font-bold text-[#0F172A]">
              {filteredOrders.length}
            </span>{" "}
            dari {orders.length} data tiket
          </div>
        </section>
      </div>

      {/* Detail Modal */}
      {detailOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#DCEAF7] rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#DCEAF7]">
              <div className="flex items-center gap-2">
                <Ticket className="w-5 h-5 text-[#1565A8]" />
                <h3 className="text-[16px] font-bold text-[#0F172A]">
                  Rincian Tiket Galon
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                className="w-8 h-8 rounded-lg hover:bg-[#F4F9FD] flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 space-y-3 text-[13px]">
              <div className="flex justify-between">
                <span className="text-slate-500">Token Transaksi</span>
                <span className="font-mono font-bold text-[#1565A8] text-[15px]">
                  {detailOrder.token_code}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Nama Mahasiswa</span>
                <span className="font-bold text-[#0F172A]">
                  {detailOrder.student_name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Unit Asrama</span>
                <span className="font-medium text-[#0F172A]">
                  {detailOrder.buildings?.name?.split("—")[0]?.trim()} —{" "}
                  {detailOrder.room_number}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Waktu Pesan</span>
                <span className="font-medium text-[#0F172A]">
                  {formatDateTimeWIB(detailOrder.created_at)}
                </span>
              </div>
              {detailOrder.verified_at && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Waktu Selesai (CCTV)</span>
                  <span className="font-mono font-semibold text-emerald-700">
                    {formatAuditTimestampWIB(detailOrder.verified_at)} WIB
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Jumlah &amp; Total Biaya</span>
                <span className="font-bold text-[#0F172A]">
                  {detailOrder.qty} Galon • {formatRupiah(detailOrder.total_price)}
                </span>
              </div>
              {detailOrder.proof_photo_url && (
                <div className="pt-2">
                  <span className="text-slate-500 block mb-1.5">
                    Bukti Foto Galon Kosong
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const target = detailOrder;
                      setDetailOrder(null);
                      setLightboxOrder(target);
                    }}
                    className="w-full rounded-xl overflow-hidden border border-[#DCEAF7] hover:border-[#1565A8] transition-colors cursor-pointer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={detailOrder.proof_photo_url}
                      alt={`Bukti foto ${detailOrder.token_code}`}
                      className="w-full h-44 object-cover"
                    />
                  </button>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#DCEAF7]">
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                className="w-full h-10 bg-[#F4F9FD] hover:bg-[#E8F3FC] text-[#0F172A] font-bold text-[13px] rounded-xl transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Size Audit Photo Lightbox Modal */}
      {lightboxOrder && lightboxOrder.proof_photo_url && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxOrder(null)}
        >
          <div
            className="bg-white border border-[#DCEAF7] rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#F4F9FD] border-b border-[#DCEAF7] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Camera className="w-4 h-4 text-[#1565A8] shrink-0" />
                <h3 className="text-[15px] font-bold text-[#0F172A] truncate">
                  Bukti Foto Penukaran — {lightboxOrder.token_code}
                </h3>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={lightboxOrder.proof_photo_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-2.5 rounded-lg bg-white border border-[#DCEAF7] hover:bg-[#E8F3FC] text-[#1565A8] text-[12px] font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka Asli</span>
                </a>
                <button
                  type="button"
                  aria-label="Tutup Lightbox"
                  onClick={() => setLightboxOrder(null)}
                  className="w-8 h-8 rounded-lg hover:bg-slate-200/70 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="bg-slate-950 flex items-center justify-center max-h-[65vh] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightboxOrder.proof_photo_url}
                alt={`Bukti foto ${lightboxOrder.token_code}`}
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>

            <div className="p-4 bg-white border-t border-[#DCEAF7] grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px]">
              <div className="p-2.5 rounded-xl bg-[#F4F9FD]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Nama Mahasiswa
                </span>
                <span className="font-bold text-[#0F172A] mt-0.5 block truncate">
                  {lightboxOrder.student_name}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F4F9FD]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Gedung / Kamar
                </span>
                <span className="font-bold text-[#0F172A] mt-0.5 block truncate">
                  Gd. {parseInt(lightboxOrder.buildings?.code || "0", 10) || "-"}{" "}
                  — {lightboxOrder.room_number}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F4F9FD]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Kode Token
                </span>
                <span className="font-mono font-bold text-[#1565A8] mt-0.5 block">
                  {lightboxOrder.token_code}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  Timestamp CCTV
                </span>
                <span className="font-mono font-bold text-emerald-950 mt-0.5 block">
                  {lightboxOrder.verified_at
                    ? formatAuditTimestampWIB(lightboxOrder.verified_at)
                    : "-"}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
