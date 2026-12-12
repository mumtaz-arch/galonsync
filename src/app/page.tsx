"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  DoorOpen,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
  Zap,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { StudentShell } from "@/components/StudentShell";
import { supabase } from "@/lib/supabase";
import {
  formatDateTimeWIB,
  formatRupiah,
  getStockLevel,
} from "@/lib/format";
import { saveLocalOrder } from "@/lib/local-orders";
import { GALLON_PRICE, type Building } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();

  const [buildings, setBuildings] = useState<Building[]>([]);
  const [loadingBuildings, setLoadingBuildings] = useState(true);
  const [selectedBuildingId, setSelectedBuildingId] = useState<number | null>(
    null
  );

  // Order form state (Strictly Nama Mahasiswa & Nomor Kamar, NO NIM)
  const [studentName, setStudentName] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [qty, setQty] = useState(1);

  const [submittingQris, setSubmittingQris] = useState(false);
  const [submittingDemo, setSubmittingDemo] = useState(false);

  // Fallback QRIS Modal state (when DOKU env is not configured or slow)
  const [qrisModal, setQrisModal] = useState<{
    tokenCode: string;
    invoiceNumber: string;
    totalPrice: number;
    paymentUrl: string | null;
    notice: string | null;
  } | null>(null);
  const [confirmingModalPay, setConfirmingModalPay] = useState(false);

  // Fetch buildings & subscribe to Supabase Realtime
  useEffect(() => {
    let active = true;

    async function loadBuildings() {
      setLoadingBuildings(true);
      const { data, error } = await supabase
        .from("buildings")
        .select("*")
        .order("code", { ascending: true });

      if (!active) return;

      if (error) {
        toast.error("Gagal memuat stok gedung dari server.");
        setLoadingBuildings(false);
        return;
      }

      const list = (data || []) as Building[];
      setBuildings(list);
      setSelectedBuildingId((prev) => prev ?? list[0]?.id ?? null);
      setLoadingBuildings(false);
    }

    loadBuildings();

    const channel = supabase
      .channel("student-buildings-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "buildings" },
        (payload) => {
          if (payload.eventType === "UPDATE" || payload.eventType === "INSERT") {
            const updated = payload.new as Building;
            setBuildings((prev) => {
              const exists = prev.some((b) => b.id === updated.id);
              if (!exists) {
                return [...prev, updated].sort((a, b) =>
                  a.code.localeCompare(b.code)
                );
              }
              return prev.map((b) => (b.id === updated.id ? updated : b));
            });
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  const selectedBuilding = useMemo(
    () => buildings.find((b) => b.id === selectedBuildingId) || buildings[0] || null,
    [buildings, selectedBuildingId]
  );

  const nearbyBuildings = useMemo(
    () =>
      buildings.filter((b) => b.id !== selectedBuilding?.id),
    [buildings, selectedBuilding]
  );

  const availableNearby = useMemo(
    () => nearbyBuildings.filter((b) => b.full_stock > 0),
    [nearbyBuildings]
  );

  const isOutOfStock = !selectedBuilding || selectedBuilding.full_stock <= 0;
  const maxOrderQty = selectedBuilding
    ? Math.max(1, Math.min(3, selectedBuilding.full_stock))
    : 1;

  useEffect(() => {
    if (qty > maxOrderQty) {
      setQty(maxOrderQty);
    }
  }, [maxOrderQty, qty]);

  const totalPrice = qty * GALLON_PRICE;

  function validateForm(): boolean {
    if (!selectedBuilding) {
      toast.error("Pilih gedung asrama terlebih dahulu.");
      return false;
    }
    if (selectedBuilding.full_stock < qty) {
      toast.error("Stok galon di gedung ini tidak mencukupi.");
      return false;
    }
    if (studentName.trim().length < 2) {
      toast.error("Masukkan Nama Mahasiswa terlebih dahulu.");
      return false;
    }
    if (roomNumber.trim().length < 2) {
      toast.error("Masukkan Nomor Kamar dan Lantai terlebih dahulu.");
      return false;
    }
    return true;
  }

  async function handleCheckoutQris() {
    if (!validateForm() || !selectedBuilding) return;

    setSubmittingQris(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          building_id: selectedBuilding.id,
          student_name: studentName.trim(),
          room_number: roomNumber.trim(),
          qty,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Gagal memproses pesanan.");
        return;
      }

      saveLocalOrder({
        token_code: data.token_code,
        student_name: studentName.trim(),
        room_number: roomNumber.trim(),
        building_code: selectedBuilding.code,
        building_name: selectedBuilding.name,
        qty,
        total_price: data.total_price,
        created_at: data.order?.created_at || new Date().toISOString(),
      });

      if (data.payment_url && !data.demo_mode) {
        toast.success("Mengarahkan ke halaman pembayaran QRIS DOKU...");
        window.location.href = data.payment_url;
        return;
      }

      // Open built-in QRIS modal for seamless demo / sandbox fallback
      setQrisModal({
        tokenCode: data.token_code,
        invoiceNumber: data.invoice_number,
        totalPrice: data.total_price,
        paymentUrl: data.payment_url || null,
        notice: data.doku_notice || null,
      });
    } catch {
      toast.error("Terjadi gangguan jaringan saat membuat pesanan.");
    } finally {
      setSubmittingQris(false);
    }
  }

  async function handleInstantDemoPay() {
    if (!validateForm() || !selectedBuilding) return;

    setSubmittingDemo(true);
    try {
      const checkoutRes = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          building_id: selectedBuilding.id,
          student_name: studentName.trim(),
          room_number: roomNumber.trim(),
          qty,
          demo_only: true,
        }),
      });

      const checkoutData = await checkoutRes.json();
      if (!checkoutRes.ok) {
        toast.error(checkoutData.error || "Gagal membuat pesanan demo.");
        return;
      }

      saveLocalOrder({
        token_code: checkoutData.token_code,
        student_name: studentName.trim(),
        room_number: roomNumber.trim(),
        building_code: selectedBuilding.code,
        building_name: selectedBuilding.name,
        qty,
        total_price: checkoutData.total_price,
        created_at: checkoutData.order?.created_at || new Date().toISOString(),
      });

      const payRes = await fetch("/api/demo/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token_code: checkoutData.token_code }),
      });

      const payData = await payRes.json();
      if (!payRes.ok) {
        toast.error(payData.error || "Simulasi pembayaran gagal.");
        return;
      }

      toast.success("Pembayaran lunas terverifikasi! Tiket QR siap digunakan.");
      router.push(`/ticket/${checkoutData.token_code}`);
    } catch {
      toast.error("Terjadi gangguan saat memproses simulasi pembayaran.");
    } finally {
      setSubmittingDemo(false);
    }
  }

  async function handleConfirmModalDemoPay() {
    if (!qrisModal) return;
    setConfirmingModalPay(true);
    try {
      const res = await fetch("/api/demo/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token_code: qrisModal.tokenCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Gagal mengonfirmasi pembayaran.");
        return;
      }
      toast.success("Pembayaran QRIS terverifikasi! Membuka tiket digital...");
      const token = qrisModal.tokenCode;
      setQrisModal(null);
      router.push(`/ticket/${token}`);
    } catch {
      toast.error("Gagal menghubungi server pembayaran.");
    } finally {
      setConfirmingModalPay(false);
    }
  }

  const selectedLevel = selectedBuilding
    ? getStockLevel(selectedBuilding.full_stock)
    : "HABIS";

  return (
    <StudentShell subtitle="Pesan Galon">
      {/* Hero Banner Gradient */}
      <section className="relative bg-ocean-gradient px-4 pt-6 pb-12 overflow-hidden">
        <div className="absolute -right-10 -bottom-12 w-48 h-48 rounded-full bg-white/10 pointer-events-none" />
        <div className="absolute -left-12 -top-10 w-36 h-36 rounded-full bg-white/10 pointer-events-none" />

        <div className="relative z-10 flex flex-col gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md self-start text-white">
            <MapPin className="w-3.5 h-3.5" />
            <span className="text-[11px] font-bold tracking-wide">
              Asrama Telkom University
            </span>
          </div>
          <h1 className="text-[24px] font-bold text-white leading-[32px] tracking-tight mt-0.5">
            Cek stok &amp; pesan galon tanpa antre.
          </h1>
          <p className="text-[13px] text-sky-100 leading-relaxed max-w-[340px]">
            Pantau stok lobi real-time dan bayar via QRIS sebelum turun mengambil
            galon baru.
          </p>
        </div>
      </section>

      {/* Overlapping Content Container */}
      <div className="px-4 -mt-6 relative z-20 flex flex-col gap-4">
        {/* Real-Time Stock Selector Card */}
        <section className="bg-white border border-[#DCEAF7] rounded-2xl p-4 shadow-xs flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-[#1565A8]" />
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Pilih Gedung Asrama
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1565A8]">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Live Update
            </span>
          </div>

          {loadingBuildings ? (
            <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-[#1565A8]" />
              <span className="text-[13px]">Memuat stok gedung real-time...</span>
            </div>
          ) : buildings.length === 0 ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[13px]">
              Data gedung belum tersedia di database Supabase. Pastikan Anda telah
              menjalankan `supabase/schema.sql`.
            </div>
          ) : (
            <>
              {/* Horizontal Building Chips */}
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {buildings.map((building) => {
                  const isSelected = building.id === selectedBuilding?.id;
                  const level = getStockLevel(building.full_stock);
                  return (
                    <button
                      key={building.id}
                      type="button"
                      onClick={() => setSelectedBuildingId(building.id)}
                      className={`px-3.5 py-2 rounded-full text-[12px] font-semibold flex items-center gap-1.5 shrink-0 transition-all active:scale-95 ${
                        isSelected
                          ? "bg-[#C4F435] text-[#0F172A] shadow-xs"
                          : "bg-[#F4F9FD] text-slate-700 border border-[#DCEAF7] hover:bg-[#E8F3FC]"
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                      <span>Gedung {parseInt(building.code, 10) || building.code}</span>
                      {level === "HABIS" && !isSelected && (
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Selected Building Stock Detail */}
              {selectedBuilding && (
                <div className="bg-[#F4F9FD] border border-[#DCEAF7] rounded-xl p-4 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-[16px] font-bold text-[#0F172A] leading-snug">
                        {selectedBuilding.name}
                      </h2>
                      <p className="text-[12px] text-slate-500">
                        Kapasitas Rak Lobi: {selectedBuilding.max_capacity} Galon
                      </p>
                    </div>

                    {selectedLevel === "TERSEDIA" && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Tersedia
                      </span>
                    )}
                    {selectedLevel === "MENIPIS" && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-bold shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        Menipis
                      </span>
                    )}
                    {selectedLevel === "HABIS" && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                        HABIS
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline justify-between pt-1">
                    <div className="flex items-baseline gap-2">
                      <span
                        className={`text-[36px] font-extrabold leading-none tracking-tight ${
                          selectedLevel === "HABIS"
                            ? "text-rose-600"
                            : "text-[#1565A8]"
                        }`}
                      >
                        {selectedBuilding.full_stock}
                      </span>
                      <span className="text-[13px] font-semibold text-slate-600">
                        Galon Siap Tukar
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] font-medium text-slate-500 block">
                        Harga Satuan
                      </span>
                      <span className="text-[17px] font-bold text-[#0F172A]">
                        {formatRupiah(GALLON_PRICE)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 pt-2 border-t border-[#DCEAF7] text-slate-500">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span className="text-[11px] font-medium">
                      Diperbarui: {formatDateTimeWIB(selectedBuilding.updated_at)}
                    </span>
                  </div>
                </div>
              )}

              {/* Out of stock warning + nearby recommendation */}
              {isOutOfStock && selectedBuilding && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="text-[12px] text-rose-900 leading-relaxed">
                    <p className="font-bold">
                      Stok di {selectedBuilding.name} sedang habis.
                    </p>
                    {availableNearby.length > 0 ? (
                      <p className="mt-0.5">
                        Gedung terdekat yang tersedia:{" "}
                        {availableNearby.map((b, idx) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setSelectedBuildingId(b.id)}
                            className="font-bold underline text-[#1565A8] hover:text-[#0F172A] mr-1.5"
                          >
                            Gedung {parseInt(b.code, 10) || b.code} ({b.full_stock}{" "}
                            galon){idx < availableNearby.length - 1 ? "," : ""}
                          </button>
                        ))}
                      </p>
                    ) : (
                      <p className="mt-0.5">
                        Seluruh gedung sedang menunggu pengiriman restock dari TJ
                        Mart.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Mini Status Row for Nearby Buildings */}
              {nearbyBuildings.length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  {nearbyBuildings.slice(0, 2).map((b) => {
                    const lvl = getStockLevel(b.full_stock);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBuildingId(b.id)}
                        className="p-2.5 rounded-xl bg-white border border-[#DCEAF7] hover:border-[#3B9AE1] flex items-center justify-between text-left transition-colors"
                      >
                        <div className="flex flex-col min-w-0">
                          <span className="text-[12px] font-bold text-[#0F172A] truncate">
                            Gedung {parseInt(b.code, 10) || b.code}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {b.full_stock} Galon
                          </span>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            lvl === "TERSEDIA"
                              ? "bg-emerald-50 text-emerald-700"
                              : lvl === "MENIPIS"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              lvl === "TERSEDIA"
                                ? "bg-emerald-500"
                                : lvl === "MENIPIS"
                                ? "bg-amber-500"
                                : "bg-rose-500"
                            }`}
                          />
                          {lvl === "TERSEDIA"
                            ? "Tersedia"
                            : lvl === "MENIPIS"
                            ? "Menipis"
                            : "Habis"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>

        {/* Quick Order Form Card */}
        <section className="bg-white border border-[#DCEAF7] rounded-2xl p-4 shadow-xs flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E8F3FC] text-[#1565A8] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-[16px] font-bold text-[#0F172A] leading-tight">
                Form Pemesanan Cepat
              </h2>
              <p className="text-[12px] text-slate-500">
                Isi nama &amp; nomor kamar untuk menerbitkan tiket QR
              </p>
            </div>
          </div>

          {/* Nama Mahasiswa (NO NIM) */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="student-name"
              className="text-[11px] font-bold text-slate-500 uppercase tracking-wider"
            >
              Nama Mahasiswa
            </label>
            <div className="relative flex items-center">
              <User className="w-4 h-4 text-[#1565A8] absolute left-3.5 pointer-events-none" />
              <input
                id="student-name"
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Contoh: Fakhri Mumtaz"
                className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#F4F9FD] border border-[#DCEAF7] text-[14px] font-medium text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#1565A8] transition-colors"
              />
            </div>
          </div>

          {/* Nomor Kamar & Lantai */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="room-number"
              className="text-[11px] font-bold text-slate-500 uppercase tracking-wider"
            >
              Nomor Kamar &amp; Lantai
            </label>
            <div className="relative flex items-center">
              <DoorOpen className="w-4 h-4 text-[#1565A8] absolute left-3.5 pointer-events-none" />
              <input
                id="room-number"
                type="text"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                placeholder="Contoh: Kamar 304 (Lantai 3)"
                className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#F4F9FD] border border-[#DCEAF7] text-[14px] font-medium text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#1565A8] transition-colors"
              />
            </div>
          </div>

          {/* Stepper Jumlah Galon */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Jumlah Galon
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                Maksimal 3 galon per transaksi
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#F4F9FD] border border-[#DCEAF7] flex items-center justify-between">
              <div className="flex flex-col">
                <span className="text-[16px] font-bold text-[#0F172A]">
                  {qty} Galon
                </span>
                <span className="text-[13px] font-semibold text-[#1565A8]">
                  {formatRupiah(totalPrice)}
                </span>
              </div>

              <div className="inline-flex items-center gap-3 bg-white p-1 rounded-full border border-[#DCEAF7] shadow-2xs">
                <button
                  type="button"
                  aria-label="Kurangi jumlah galon"
                  disabled={qty <= 1 || isOutOfStock}
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="w-8 h-8 rounded-full bg-[#F4F9FD] hover:bg-[#E8F3FC] flex items-center justify-center text-[#0F172A] disabled:opacity-40 transition-colors"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="text-[16px] font-bold text-[#0F172A] w-5 text-center">
                  {qty}
                </span>
                <button
                  type="button"
                  aria-label="Tambah jumlah galon"
                  disabled={qty >= maxOrderQty || isOutOfStock}
                  onClick={() => setQty((q) => Math.min(maxOrderQty, q + 1))}
                  className="w-8 h-8 rounded-full bg-[#1565A8] hover:bg-[#0F4C81] text-white flex items-center justify-center disabled:opacity-40 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Official Partnership Banner */}
        <section className="rounded-2xl bg-ocean-gradient p-4 text-white flex items-center justify-between shadow-xs">
          <div className="flex flex-col max-w-[260px]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-sky-100">
              Kemitraan Resmi
            </span>
            <span className="text-[14px] font-bold leading-snug mt-0.5">
              Air Galon Higienis &amp; Bersegel TJ Mart Asrama
            </span>
          </div>
          <ShieldCheck className="w-8 h-8 text-[#C4F435] shrink-0" />
        </section>

        {/* Payment Summary & Checkout CTA Card */}
        <section className="bg-white border border-[#DCEAF7] rounded-2xl p-4 shadow-xs flex flex-col gap-3.5">
          <div className="p-3 rounded-xl bg-[#F4F9FD] border border-[#DCEAF7] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white border border-[#DCEAF7] text-[#1565A8] flex items-center justify-center">
                <QrCode className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="text-[14px] font-bold text-[#0F172A]">
                  QRIS TJ Mart
                </span>
                <span className="text-[11px] font-semibold text-emerald-700">
                  Bebas Biaya Layanan • Terverifikasi Cepat
                </span>
              </div>
            </div>
            <CheckCircle2 className="w-5 h-5 text-[#1565A8] shrink-0" />
          </div>

          <div className="flex flex-col gap-1.5 text-[13px]">
            <div className="flex items-center justify-between text-slate-500">
              <span>Harga Air Galon ({qty}x)</span>
              <span className="font-semibold text-[#0F172A]">
                {formatRupiah(totalPrice)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-500">
              <span>Biaya Penanganan Lobi</span>
              <span className="font-semibold text-emerald-700">Gratis</span>
            </div>
            <div className="pt-2 mt-1 border-t border-[#DCEAF7] flex items-baseline justify-between">
              <span className="text-[14px] font-semibold text-[#0F172A]">
                Total Pembayaran
              </span>
              <span className="text-[22px] font-extrabold text-[#0F172A] tracking-tight">
                {formatRupiah(totalPrice)}
              </span>
            </div>
          </div>

          {/* Primary CTA Button */}
          <button
            type="button"
            disabled={isOutOfStock || submittingQris || submittingDemo}
            onClick={handleCheckoutQris}
            className="w-full h-12 rounded-xl bg-[#C4F435] hover:bg-[#b5e429] disabled:bg-slate-200 disabled:text-slate-500 text-[#0F172A] font-bold text-[15px] flex items-center justify-center gap-2 shadow-xs transition-all active:scale-[0.99] cursor-pointer disabled:cursor-not-allowed"
          >
            {submittingQris ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Memproses Pembayaran...</span>
              </>
            ) : isOutOfStock ? (
              <span>Stok Gedung Sedang Habis</span>
            ) : (
              <>
                <span>Bayar {formatRupiah(totalPrice)} via QRIS</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          {/* Fallback Demo Button */}
          <button
            type="button"
            disabled={isOutOfStock || submittingQris || submittingDemo}
            onClick={handleInstantDemoPay}
            className="w-full h-10 rounded-xl bg-[#F4F9FD] hover:bg-[#E8F3FC] border border-[#DCEAF7] disabled:opacity-50 text-[#1565A8] font-semibold text-[12px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {submittingDemo ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Menyelesaikan Simulasi...</span>
              </>
            ) : (
              <>
                <Zap className="w-3.5 h-3.5" />
                <span>Simulasi Bayar Lunas (Demo)</span>
              </>
            )}
          </button>

          <div className="flex items-center justify-center gap-1.5 text-slate-500">
            <Lock className="w-3.5 h-3.5 text-[#1565A8]" />
            <span className="text-[11px] font-medium">
              Tiket QR langsung terbit otomatis setelah pembayaran lunas
            </span>
          </div>
        </section>

        {/* 3-Step Swap Summary Card */}
        <section className="bg-white border border-[#DCEAF7] rounded-2xl p-4 shadow-xs flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-[#1565A8]" />
            <h3 className="text-[15px] font-bold text-[#0F172A]">
              3 Langkah Penukaran 1-on-1 Swap
            </h3>
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="flex items-start gap-3 p-3 rounded-xl bg-[#F4F9FD]">
              <div className="w-6 h-6 rounded-full bg-[#1565A8] text-white text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </div>
              <div className="flex flex-col">
                <span className="text-[13px] font-bold text-[#0F172A]">
                  Bawa &amp; Letakkan Galon Kosong
                </span>
                <span className="text-[12px] text-slate-600">
                  Bawa &amp; letakkan galon kosong di rak penukaran lobi gedung.
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-[#F4F9FD]">
              <div className="w-6 h-6 rounded-full bg-[#1565A8] text-white text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </div>
              <div className="flex flex-col">
                <span className="text-[13px] font-bold text-[#0F172A]">
                  Foto Live Galon Kosong di Rak
                </span>
                <span className="text-[12px] text-slate-600">
                  Ambil foto live galon kosong di rak melalui halaman tiket untuk
                  menyelesaikan penukaran secara mandiri.
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-[#F4F9FD]">
              <div className="w-6 h-6 rounded-full bg-[#C4F435] text-[#0F172A] text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                3
              </div>
              <div className="flex flex-col">
                <span className="text-[13px] font-bold text-[#0F172A]">
                  Ambil Galon Baru
                </span>
                <span className="text-[12px] text-slate-600">
                  Ambil galon isi baru setelah status tiket berubah menjadi SELESAI.
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* QRIS Payment Modal (Sandbox Fallback) */}
      {qrisModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <div className="bg-white w-full max-w-[390px] rounded-2xl p-5 shadow-2xl border border-[#DCEAF7] flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-[#1565A8]" />
                <span className="text-[16px] font-bold text-[#0F172A]">
                  Pindai QRIS TJ Mart
                </span>
              </div>
              <button
                type="button"
                onClick={() => setQrisModal(null)}
                className="w-8 h-8 rounded-full bg-[#F4F9FD] hover:bg-[#E8F3FC] flex items-center justify-center text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 bg-[#F4F9FD] border border-[#DCEAF7] rounded-xl flex flex-col items-center gap-3">
              <div className="bg-white p-3 rounded-xl border border-[#DCEAF7]">
                <QRCodeSVG
                  value={`GALONSYNC-QRIS:${qrisModal.invoiceNumber}:${qrisModal.totalPrice}`}
                  size={168}
                  fgColor="#0F172A"
                />
              </div>
              <span className="text-[11px] font-semibold text-slate-500 text-center">
                NMID: ID102039485721 • TJ Mart Asrama Telkom
              </span>
              <span className="text-[11px] font-mono font-semibold text-[#1565A8] bg-white px-2.5 py-1 rounded-md border border-[#DCEAF7]">
                {qrisModal.invoiceNumber}
              </span>
            </div>

            <div className="text-center">
              <span className="text-[12px] text-slate-500 block">
                Total Tagihan
              </span>
              <span className="text-[22px] font-extrabold text-[#0F172A]">
                {formatRupiah(qrisModal.totalPrice)}
              </span>
            </div>

            <button
              type="button"
              disabled={confirmingModalPay}
              onClick={handleConfirmModalDemoPay}
              className="w-full h-12 rounded-xl bg-[#C4F435] hover:bg-[#b5e429] text-[#0F172A] font-bold text-[14px] flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              {confirmingModalPay ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memverifikasi Pembayaran...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Konfirmasi Bayar Lunas (Demo)</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </StudentShell>
  );
}
