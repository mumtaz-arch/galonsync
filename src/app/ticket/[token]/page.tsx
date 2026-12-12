"use client";

import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  Headset,
  Loader2,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  Ticket,
  X,
  Zap,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { StudentShell } from "@/components/StudentShell";
import { supabase } from "@/lib/supabase";
import {
  formatAuditTimestampWIB,
  formatDateTimeWIB,
  formatRupiah,
  formatTokenDisplay,
} from "@/lib/format";
import { saveLocalOrder } from "@/lib/local-orders";
import type { OrderWithBuilding } from "@/lib/types";

export default function TicketPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token: rawToken } = use(params);
  const tokenCode = decodeURIComponent(rawToken).toUpperCase();
  const router = useRouter();

  const [order, setOrder] = useState<OrderWithBuilding | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [payingDemo, setPayingDemo] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [submittingSwap, setSubmittingSwap] = useState(false);
  const qrWrapperRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  useEffect(() => {
    let active = true;

    async function fetchTicket() {
      setLoading(true);
      const { data, error } = await supabase
        .from("orders")
        .select("*, buildings(id, code, name)")
        .eq("token_code", tokenCode)
        .maybeSingle();

      if (!active) return;

      if (error || !data) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      const typedOrder = data as OrderWithBuilding;
      setOrder(typedOrder);
      setNotFound(false);
      setLoading(false);

      saveLocalOrder({
        token_code: typedOrder.token_code,
        student_name: typedOrder.student_name,
        room_number: typedOrder.room_number,
        building_code: typedOrder.buildings?.code || "",
        building_name: typedOrder.buildings?.name || "Gedung Asrama",
        qty: typedOrder.qty,
        total_price: typedOrder.total_price,
        created_at: typedOrder.created_at,
      });
    }

    fetchTicket();

    // Realtime subscription for instant status update when admin verifies QR
    const channel = supabase
      .channel(`ticket-${tokenCode}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `token_code=eq.${tokenCode}`,
        },
        (payload) => {
          const updated = payload.new as OrderWithBuilding;
          setOrder((prev) =>
            prev ? { ...prev, ...updated } : updated
          );
          if (updated.ticket_status === "COMPLETED") {
            toast.success(
              "Tiket berhasil diverifikasi! Silakan ambil galon baru Anda di rak lobi."
            );
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [tokenCode]);

  async function handleSimulatePay() {
    if (!order) return;
    setPayingDemo(true);
    try {
      const res = await fetch("/api/demo/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token_code: order.token_code }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Gagal memproses pembayaran demo.");
        return;
      }
      setOrder((prev) =>
        prev ? { ...prev, payment_status: "PAID" } : prev
      );
      toast.success("Pembayaran lunas! Tiket QR kini siap ditukar.");
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setPayingDemo(false);
    }
  }

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("File harus berupa gambar (JPG, PNG, atau WEBP).");
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ukuran foto maksimal 5 MB. Silakan ambil ulang foto.");
      e.target.value = "";
      return;
    }

    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setSelectedPhoto(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
  }

  function handleClearPhoto() {
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setSelectedPhoto(null);
    setPhotoPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleConfirmSwap() {
    if (!order || !selectedPhoto) {
      toast.error("Ambil foto galon kosong di rak lobi terlebih dahulu.");
      return;
    }

    setSubmittingSwap(true);
    try {
      const formData = new FormData();
      formData.append("token_code", order.token_code);
      formData.append("photo", selectedPhoto);

      const res = await fetch("/api/orders/confirm-swap", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Gagal menyelesaikan penukaran galon.");
        return;
      }

      if (data.order) {
        setOrder(data.order as OrderWithBuilding);
      }
      handleClearPhoto();
      toast.success(
        "Penukaran selesai! Silakan ambil galon isi baru Anda di rak lobi."
      );
    } catch {
      toast.error("Gagal mengirim foto bukti. Periksa koneksi internet Anda.");
    } finally {
      setSubmittingSwap(false);
    }
  }

  function handleShare() {
    if (!order) return;
    const shareText = `Tiket Penukaran GalonSync ${order.token_code} — ${order.buildings?.name || "Asrama Telkom"} (${order.qty} Galon)`;
    if (typeof navigator !== "undefined" && navigator.share) {
      navigator
        .share({
          title: "Tiket Penukaran GalonSync",
          text: shareText,
          url: window.location.href,
        })
        .catch(() => {});
    } else if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Tautan tiket berhasil disalin.");
    }
  }

  function handleDownloadTicket() {
    if (!order) return;
    try {
      const svgElement = qrWrapperRef.current?.querySelector("svg");
      if (!svgElement) {
        window.print();
        return;
      }

      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svgElement);
      const svgBlob = new Blob([svgString], {
        type: "image/svg+xml;charset=utf-8",
      });
      const url = URL.createObjectURL(svgBlob);

      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 840;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        // Background
        ctx.fillStyle = "#F4F9FD";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Header
        const grad = ctx.createLinearGradient(0, 0, 640, 150);
        grad.addColorStop(0, "#1565A8");
        grad.addColorStop(1, "#3B9AE1");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 640, 150);

        ctx.fillStyle = "#FFFFFF";
        ctx.font = "bold 28px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("GalonSync — Tiket Penukaran", 320, 65);
        ctx.font = "600 18px sans-serif";
        ctx.fillText(
          order.ticket_status === "COMPLETED"
            ? "STATUS: SELESAI DITUKAR"
            : order.payment_status === "PAID"
            ? "STATUS: LUNAS • SIAP DITUKAR"
            : "STATUS: MENUNGGU PEMBAYARAN",
          320,
          108
        );

        // White Card
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(48, 178, 544, 610);
        ctx.strokeStyle = "#DCEAF7";
        ctx.lineWidth = 2;
        ctx.strokeRect(48, 178, 544, 610);

        // Draw QR
        ctx.drawImage(img, 195, 215, 250, 250);

        // Token code
        ctx.fillStyle = "#0F172A";
        ctx.font = "bold 36px monospace";
        ctx.fillText(formatTokenDisplay(order.token_code), 320, 520);

        // Details
        ctx.textAlign = "left";
        ctx.font = "600 18px sans-serif";
        ctx.fillStyle = "#64748B";
        ctx.fillText("Pemesan", 85, 580);
        ctx.fillText("Lokasi", 85, 622);
        ctx.fillText("Jumlah", 85, 664);
        ctx.fillText("Total Bayar", 85, 706);

        ctx.textAlign = "right";
        ctx.fillStyle = "#0F172A";
        ctx.fillText(order.student_name, 555, 580);
        ctx.fillText(
          `${order.buildings?.name?.split("—")[0]?.trim() || "Gedung"} / ${order.room_number}`,
          555,
          622
        );
        ctx.fillText(`${order.qty} Galon Isi (19L)`, 555, 664);
        ctx.fillStyle = "#1565A8";
        ctx.fillText(`${formatRupiah(order.total_price)} (QRIS)`, 555, 706);

        ctx.textAlign = "center";
        ctx.fillStyle = "#64748B";
        ctx.font = "14px sans-serif";
        ctx.fillText(
          "Selesaikan penukaran mandiri via foto live di halaman tiket GalonSync.",
          320,
          758
        );

        URL.revokeObjectURL(url);

        const pngUrl = canvas.toDataURL("image/png");
        const link = document.createElement("a");
        link.href = pngUrl;
        link.download = `Tiket-GalonSync-${order.token_code}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setDownloaded(true);
        toast.success("Bukti tiket berhasil diunduh.");
        setTimeout(() => setDownloaded(false), 2500);
      };
      img.src = url;
    } catch {
      toast.error("Gagal mengunduh tiket. Silakan coba tangkap layar.");
    }
  }

  const buildingShortName =
    order?.buildings?.name?.split("—")[0]?.trim() ||
    (order?.buildings?.code ? `Gedung ${parseInt(order.buildings.code, 10)}` : "Lobi Gedung");

  return (
    <StudentShell subtitle="Tiket Penukaran Digital" hideBottomNav>
      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center py-24 gap-3 text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-[#1565A8]" />
          <span className="text-[14px] font-medium">Memuat tiket penukaran...</span>
        </div>
      ) : notFound || !order ? (
        <div className="px-4 py-16 flex flex-col items-center text-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
            <AlertCircle className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-[20px] font-bold text-[#0F172A]">
              Tiket Tidak Ditemukan
            </h1>
            <p className="text-[13px] text-slate-600 mt-1 max-w-xs">
              Kode token <span className="font-mono font-bold">{tokenCode}</span>{" "}
              tidak terdaftar di sistem GalonSync.
            </p>
          </div>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-xl bg-[#1565A8] text-white text-[14px] font-semibold hover:bg-[#0F4C81] transition-colors"
          >
            Kembali ke Beranda
          </Link>
        </div>
      ) : (
        <div className="flex flex-col w-full">
          {/* Ocean Blue Header Band */}
          <div className="bg-ocean-gradient text-white px-4 pt-4 pb-12 rounded-b-3xl relative overflow-hidden">
            <div className="absolute -right-8 -bottom-10 w-40 h-40 rounded-full bg-white/10 pointer-events-none" />
            <div className="absolute -left-10 -top-8 w-32 h-32 rounded-full bg-white/10 pointer-events-none" />

            <div className="relative z-10 flex flex-col items-center text-center">
              <div className="w-full flex items-center justify-between mb-3">
                <button
                  type="button"
                  aria-label="Kembali"
                  onClick={() => router.push("/")}
                  className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <span className="text-[16px] font-bold">Tiket Penukaran</span>
                <button
                  type="button"
                  aria-label="Bagikan Tiket"
                  onClick={handleShare}
                  className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>

              {/* Status Pill */}
              {order.ticket_status === "COMPLETED" ? (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-400 text-[#0F172A] shadow-xs mt-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="text-[11px] font-extrabold tracking-wider uppercase">
                    SELESAI • TELAH DITUKAR
                  </span>
                </div>
              ) : order.payment_status === "PAID" ? (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#C4F435] text-[#0F172A] shadow-xs mt-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="text-[11px] font-extrabold tracking-wider uppercase">
                    LUNAS • SIAP DITUKAR
                  </span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-300 text-[#0F172A] shadow-xs mt-1">
                  <Clock className="w-4 h-4" />
                  <span className="text-[11px] font-extrabold tracking-wider uppercase">
                    MENUNGGU PEMBAYARAN
                  </span>
                </div>
              )}

              <p className="text-[13px] text-sky-100 max-w-xs mt-2.5 leading-relaxed">
                {order.ticket_status === "COMPLETED"
                  ? "Penukaran mandiri telah selesai. Silakan ambil galon isi baru Anda di rak lobi."
                  : order.payment_status === "PAID"
                  ? "Letakkan galon kosong di rak lobi, lalu unggah foto live di bawah untuk menyelesaikan penukaran."
                  : "Selesaikan pembayaran QRIS untuk mengaktifkan penukaran galon mandiri."}
              </p>
            </div>
          </div>

          {/* Overlapping Content */}
          <div className="px-4 -mt-7 relative z-20 flex flex-col gap-4">
            {/* Pending payment demo helper */}
            {order.payment_status !== "PAID" && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col gap-2.5">
                <p className="text-[12px] text-amber-900 font-medium">
                  Pembayaran QRIS untuk tiket ini masih berstatus{" "}
                  <span className="font-bold">{order.payment_status}</span>.
                  Selesaikan pembayaran atau gunakan tombol simulasi demo di bawah.
                </p>
                <button
                  type="button"
                  disabled={payingDemo}
                  onClick={handleSimulatePay}
                  className="w-full h-10 rounded-xl bg-[#C4F435] hover:bg-[#b5e429] text-[#0F172A] font-bold text-[13px] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {payingDemo ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Zap className="w-4 h-4" />
                  )}
                  <span>Simulasi Bayar Lunas (Demo)</span>
                </button>
              </div>
            )}

            {/* Self-Service Photo Verification Card (PAID + WAITING) */}
            {order.payment_status === "PAID" &&
              order.ticket_status === "WAITING" && (
                <section className="bg-white border-2 border-[#1565A8]/25 rounded-2xl p-4 shadow-md flex flex-col gap-3.5">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#E8F3FC] text-[#1565A8] flex items-center justify-center shrink-0">
                      <Camera className="w-5 h-5" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#1565A8]">
                        Penukaran Mandiri 1-on-1 Swap
                      </span>
                      <h2 className="text-[15px] font-bold text-[#0F172A] leading-snug mt-0.5">
                        Foto Galon Kosong &amp; Selesaikan Penukaran
                      </h2>
                      <p className="text-[12px] text-slate-600 mt-1 leading-relaxed">
                        Taruh {order.qty} galon kosong di rak lobi{" "}
                        {buildingShortName}, lalu foto secara langsung sebagai
                        bukti penukaran.
                      </p>
                    </div>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />

                  {!photoPreviewUrl ? (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full h-12 rounded-xl bg-[#C4F435] hover:bg-[#b5e429] text-[#0F172A] font-bold text-[14px] flex items-center justify-center gap-2 shadow-xs transition-all active:scale-[0.99] cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Ambil Foto Galon Kosong</span>
                    </button>
                  ) : (
                    <div className="flex flex-col gap-3">
                      <div className="relative rounded-xl overflow-hidden border border-[#DCEAF7] bg-slate-900">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photoPreviewUrl}
                          alt="Preview foto galon kosong di rak lobi"
                          className="w-full max-h-60 object-cover"
                        />
                        <button
                          type="button"
                          aria-label="Hapus foto"
                          disabled={submittingSwap}
                          onClick={handleClearPhoto}
                          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-slate-900/75 hover:bg-slate-900 text-white flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={submittingSwap}
                          onClick={() => fileInputRef.current?.click()}
                          className="h-11 px-3.5 rounded-xl bg-[#F4F9FD] hover:bg-[#E8F3FC] border border-[#DCEAF7] text-[#1565A8] font-bold text-[13px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Camera className="w-4 h-4" />
                          <span>Ulangi</span>
                        </button>
                        <button
                          type="button"
                          disabled={submittingSwap}
                          onClick={handleConfirmSwap}
                          className="flex-1 h-11 rounded-xl bg-[#C4F435] hover:bg-[#b5e429] disabled:opacity-60 text-[#0F172A] font-bold text-[13px] flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
                        >
                          {submittingSwap ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Mengirim Bukti...</span>
                            </>
                          ) : (
                            <>
                              <Send className="w-4 h-4" />
                              <span>Kirim Bukti &amp; Selesaikan</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#1565A8] shrink-0" />
                    <span>
                      Foto &amp; waktu penukaran dicatat otomatis untuk audit
                      CCTV lobi TJ Mart.
                    </span>
                  </div>
                </section>
              )}

            {/* Completed Swap Proof Card (COMPLETED) */}
            {order.ticket_status === "COMPLETED" && (
              <section className="bg-emerald-50/90 border border-emerald-200 rounded-2xl p-4 shadow-xs flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-extrabold uppercase tracking-wider">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>SELESAI</span>
                  </div>
                  {order.verified_at && (
                    <span className="text-[11px] font-mono font-bold text-emerald-900">
                      {formatAuditTimestampWIB(order.verified_at)} WIB
                    </span>
                  )}
                </div>

                <p className="text-[12px] text-emerald-950 leading-relaxed">
                  Penukaran {order.qty} galon telah selesai. Anda dapat langsung
                  mengambil {order.qty} galon isi baru di rak lobi{" "}
                  {buildingShortName}.
                </p>

                {order.proof_photo_url && (
                  <a
                    href={order.proof_photo_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-emerald-200 hover:border-emerald-400 transition-colors"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={order.proof_photo_url}
                      alt="Bukti foto galon kosong di rak lobi"
                      className="w-16 h-16 rounded-lg object-cover border border-[#DCEAF7] shrink-0"
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="text-[12px] font-bold text-[#0F172A]">
                        Bukti Foto Galon Kosong
                      </span>
                      <span className="text-[11px] text-slate-600 mt-0.5">
                        Tercatat untuk audit CCTV lobi • Ketuk untuk memperbesar
                      </span>
                    </div>
                  </a>
                )}
              </section>
            )}

            {/* Digital Ticket Card */}
            <div className="bg-white border border-[#DCEAF7] rounded-2xl shadow-md overflow-hidden">
              {/* Ticket Top Strip */}
              <div className="px-4 py-3 bg-[#F4F9FD] border-b border-[#DCEAF7] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Ticket className="w-4 h-4 text-[#1565A8]" />
                  <span className="text-[13px] font-bold text-[#0F172A]">
                    Tiket Pengambilan Galon
                  </span>
                </div>
                <span className="text-[12px] font-mono font-semibold text-slate-500">
                  #{order.token_code}
                </span>
              </div>

              {/* QR & Token Display */}
              <div className="p-5 flex flex-col items-center text-center">
                <div
                  ref={qrWrapperRef}
                  className={`p-4 bg-white rounded-2xl border border-[#DCEAF7] shadow-2xs relative ${
                    order.ticket_status === "COMPLETED" ? "opacity-45" : ""
                  }`}
                >
                  <QRCodeSVG
                    value={order.token_code}
                    size={184}
                    level="H"
                    fgColor="#0F172A"
                    bgColor="#FFFFFF"
                  />
                </div>

                {/* Monospace Token Box */}
                <div className="mt-4 w-full py-2.5 bg-[#F4F9FD] border border-[#DCEAF7] rounded-xl">
                  <span className="font-mono text-[24px] font-extrabold tracking-[0.2em] text-[#0F172A]">
                    {formatTokenDisplay(order.token_code)}
                  </span>
                </div>

                <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8F3FC] text-[#1565A8]">
                  <Clock className="w-3.5 h-3.5" />
                  <span className="text-[11px] font-bold">
                    {order.ticket_status === "COMPLETED"
                      ? `Selesai ${order.verified_at ? formatAuditTimestampWIB(order.verified_at) : ""}`
                      : "Bukti transaksi digital • Cadangan verifikasi darurat Admin"}
                  </span>
                </div>
              </div>

              {/* Ticket Perforation Divider */}
              <div className="relative w-full h-6 flex items-center justify-between">
                <div className="w-3.5 h-6 rounded-r-full bg-[#F4F9FD] border-r border-y border-[#DCEAF7] -ml-px" />
                <div className="flex-1 mx-2 border-b-2 border-dashed border-[#DCEAF7]" />
                <div className="w-3.5 h-6 rounded-l-full bg-[#F4F9FD] border-l border-y border-[#DCEAF7] -mr-px" />
              </div>

              {/* 2-Column Order Details Grid (NO NIM) */}
              <div className="px-4 pt-2 pb-4 grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-[#F4F9FD] flex flex-col">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Pemesan
                  </span>
                  <span className="text-[13px] font-bold text-[#0F172A] mt-0.5 truncate">
                    {order.student_name}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[#F4F9FD] flex flex-col">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Lokasi Ambil
                  </span>
                  <span className="text-[13px] font-bold text-[#0F172A] mt-0.5 truncate">
                    {buildingShortName}
                  </span>
                  <span className="text-[11px] text-slate-600 truncate">
                    {order.room_number}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[#F4F9FD] flex flex-col">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Jumlah Galon
                  </span>
                  <span className="text-[13px] font-bold text-[#0F172A] mt-0.5">
                    {order.qty} Galon Isi (19L)
                  </span>
                  <span className="text-[11px] text-slate-600">
                    Tukar Galon 1-on-1
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[#F4F9FD] flex flex-col">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Metode Bayar
                  </span>
                  <span className="text-[13px] font-bold text-[#0F172A] mt-0.5">
                    QRIS TJ Mart
                  </span>
                  <span className="text-[12px] font-bold text-[#1565A8]">
                    {formatRupiah(order.total_price)}{" "}
                    {order.payment_status === "PAID" ? "(Lunas)" : "(Pending)"}
                  </span>
                </div>
              </div>

              {/* Timestamp Footer */}
              <div className="px-4 py-2.5 bg-[#E8F3FC]/60 border-t border-[#DCEAF7] flex items-center justify-between text-slate-600">
                <span className="text-[12px] font-medium">
                  {formatDateTimeWIB(order.created_at)}
                </span>
                <span className="text-[11px] font-mono font-bold text-slate-500">
                  {order.doku_invoice_number || order.token_code}
                </span>
              </div>
            </div>

            {/* 3-Step 1-on-1 Swap Guide Card */}
            <section className="bg-white border border-[#DCEAF7] rounded-2xl p-4 shadow-xs flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#E8F3FC] text-[#1565A8] flex items-center justify-center shrink-0">
                  <RefreshCw className="w-4 h-4" />
                </div>
                <h2 className="text-[15px] font-bold text-[#0F172A]">
                  Cara Tukar di Lobi (1-on-1 Swap)
                </h2>
              </div>

              <div className="flex flex-col gap-2.5">
                <div className="flex items-start gap-3 bg-[#F4F9FD] p-3 rounded-xl">
                  <div className="w-6 h-6 rounded-full bg-[#1565A8] text-white flex items-center justify-center text-[12px] font-bold shrink-0 mt-0.5">
                    1
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[13px] font-bold text-[#0F172A]">
                      Bawa &amp; Letakkan Galon Kosong
                    </span>
                    <p className="text-[12px] text-slate-600 mt-0.5">
                      Bawa &amp; letakkan {order.qty} galon kosong di rak
                      penukaran lobi {buildingShortName}.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 bg-[#F4F9FD] p-3 rounded-xl">
                  <div className="w-6 h-6 rounded-full bg-[#1565A8] text-white flex items-center justify-center text-[12px] font-bold shrink-0 mt-0.5">
                    2
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[13px] font-bold text-[#0F172A]">
                      Foto Live Galon Kosong di Rak
                    </span>
                    <p className="text-[12px] text-slate-600 mt-0.5">
                      Ambil foto live galon kosong di rak melalui tombol di atas
                      untuk menyelesaikan penukaran.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 bg-[#F4F9FD] p-3 rounded-xl">
                  <div className="w-6 h-6 rounded-full bg-[#C4F435] text-[#0F172A] flex items-center justify-center text-[12px] font-bold shrink-0 mt-0.5">
                    3
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[13px] font-bold text-[#0F172A]">
                      Ambil Galon Baru
                    </span>
                    <p className="text-[12px] text-slate-600 mt-0.5">
                      Ambil {order.qty} galon isi baru setelah status tiket
                      berubah menjadi SELESAI.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Action Buttons */}
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={handleDownloadTicket}
                className="w-full h-12 rounded-xl bg-white border border-[#DCEAF7] hover:bg-[#F4F9FD] text-[#0F172A] font-bold text-[14px] flex items-center justify-center gap-2 shadow-2xs transition-colors cursor-pointer"
              >
                {downloaded ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span className="text-emerald-700">Bukti Tiket Tersimpan</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 text-[#1565A8]" />
                    <span>Unduh Bukti Tiket</span>
                  </>
                )}
              </button>

              <Link
                href="/"
                className="w-full py-2.5 flex items-center justify-center text-[#1565A8] hover:text-[#0F4C81] font-semibold text-[14px] transition-colors"
              >
                Kembali ke Beranda
              </Link>
            </div>

            {/* Help Note */}
            <div className="p-3.5 rounded-xl bg-[#E8F3FC]/70 border border-[#DCEAF7] flex items-start gap-2.5 mb-2">
              <Headset className="w-4 h-4 text-[#1565A8] mt-0.5 shrink-0" />
              <p className="text-[12px] text-slate-600 leading-relaxed">
                Kamera HP bermasalah atau butuh bantuan verifikasi darurat?
                Hubungi Admin TJ Mart melalui{" "}
                <Link href="/bantuan" className="text-[#1565A8] font-bold underline">
                  Pusat Bantuan
                </Link>{" "}
                dengan menyertakan kode token tiket ini.
              </p>
            </div>
          </div>
        </div>
      )}
    </StudentShell>
  );
}
