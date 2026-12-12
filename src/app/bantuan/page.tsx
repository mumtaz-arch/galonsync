"use client";

import { useState } from "react";
import {
  ChevronDown,
  Clock,
  Headset,
  Info,
  MessageCircle,
  RefreshCw,
} from "lucide-react";
import { StudentShell } from "@/components/StudentShell";

const FAQ_ITEMS = [
  {
    id: "stok-habis",
    question: "Bagaimana jika stok gedung saya habis?",
    answer:
      "Anda dapat melihat ketersediaan stok gedung terdekat (seperti Gedung 3, 9, 10, atau 11) secara real-time melalui tab Pesan, atau menunggu jadwal pengiriman supplier TJ Mart berikutnya.",
  },
  {
    id: "tiket-sekali-pakai",
    question: "Apakah tiket penukaran bisa dipakai lebih dari sekali?",
    answer:
      "Tidak. Setiap tiket hanya berlaku untuk 1 kali penukaran mandiri (1-on-1 swap) demi menjaga kesesuaian stok fisik. Setelah bukti foto galon kosong diunggah, status tiket otomatis berubah menjadi SELESAI dan tidak bisa digunakan ulang.",
  },
  {
    id: "qris-gagal",
    question: "Bagaimana jika pembayaran QRIS gagal atau kamera HP bermasalah?",
    answer:
      "Jika saldo terpotong namun tiket belum berubah menjadi Lunas, tunggu 1–2 menit untuk auto-settlement. Apabila kamera HP bermasalah saat mengunggah foto bukti, hubungi Admin TJ Mart via WhatsApp dengan menyertakan kode token tiket untuk verifikasi darurat.",
  },
  {
    id: "harga-kuota",
    question: "Berapa harga galon dan batas maksimal pembelian?",
    answer:
      "Harga galon isi ulang standar adalah Rp18.500 per galon (tanpa biaya layanan tambahan) dengan kuota maksimal 3 galon per transaksi penukaran.",
  },
];

export default function BantuanPage() {
  const [openFaqId, setOpenFaqId] = useState<string | null>("stok-habis");

  const whatsappUrl =
    "https://wa.me/6281234567890?text=" +
    encodeURIComponent(
      "Halo Admin TJ Mart GalonSync, saya penghuni Asrama Telkom University butuh bantuan terkait penukaran galon."
    );

  return (
    <StudentShell subtitle="Pusat Bantuan">
      <div className="px-4 pt-5 pb-4 flex flex-col gap-4">
        {/* Intro Header */}
        <div className="flex flex-col gap-1">
          <div className="inline-flex items-center gap-1.5 self-start px-2.5 py-0.5 rounded-full bg-[#E8F3FC] text-[#1565A8] text-[11px] font-bold">
            <Info className="w-3.5 h-3.5" />
            <span>Pusat Informasi</span>
          </div>
          <h1 className="text-[22px] font-bold text-[#0F172A] tracking-tight mt-0.5">
            Pusat Bantuan
          </h1>
          <p className="text-[13px] text-slate-600">
            Panduan penukaran galon mandiri dan pertanyaan umum
          </p>
        </div>

        {/* 1-on-1 Swap Workflow Guide Card */}
        <section className="bg-white border border-[#DCEAF7] rounded-2xl p-4 shadow-xs flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E8F3FC] text-[#1565A8] flex items-center justify-center shrink-0">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <h2 className="text-[16px] font-bold text-[#0F172A]">
                Alur Penukaran 1-on-1 Swap
              </h2>
              <p className="text-[12px] text-slate-500">
                Ikuti 3 langkah berikut agar penukaran berjalan cepat dan tertib:
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 pl-1">
            {/* Step 1 */}
            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                <div className="w-7 h-7 rounded-full bg-[#1565A8] text-white flex items-center justify-center text-[12px] font-bold shadow-2xs">
                  1
                </div>
                <div className="w-0.5 h-9 bg-[#DCEAF7] mt-1" />
              </div>
              <div className="flex flex-col pt-0.5">
                <span className="text-[14px] font-bold text-[#0F172A]">
                  Bawa &amp; Letakkan Galon Kosong
                </span>
                <span className="text-[12px] text-slate-600 leading-relaxed">
                  Bawa &amp; letakkan galon kosong di rak penukaran lobi gedung.
                </span>
              </div>
            </div>

            {/* Step 2 */}
            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                <div className="w-7 h-7 rounded-full bg-[#1565A8] text-white flex items-center justify-center text-[12px] font-bold shadow-2xs">
                  2
                </div>
                <div className="w-0.5 h-9 bg-[#DCEAF7] mt-1" />
              </div>
              <div className="flex flex-col pt-0.5">
                <span className="text-[14px] font-bold text-[#0F172A]">
                  Foto Live Galon Kosong di Rak
                </span>
                <span className="text-[12px] text-slate-600 leading-relaxed">
                  Ambil foto live galon kosong di rak melalui halaman tiket untuk
                  menyelesaikan penukaran secara mandiri (tercatat untuk audit
                  CCTV lobi).
                </span>
              </div>
            </div>

            {/* Step 3 */}
            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-full bg-[#C4F435] text-[#0F172A] flex items-center justify-center text-[12px] font-bold shadow-2xs shrink-0">
                3
              </div>
              <div className="flex flex-col pt-0.5">
                <span className="text-[14px] font-bold text-[#0F172A]">
                  Ambil Galon Baru
                </span>
                <span className="text-[12px] text-slate-600 leading-relaxed">
                  Ambil galon isi baru setelah status tiket berubah menjadi
                  SELESAI.
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Accordion Section */}
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[14px] font-bold text-[#0F172A]">
              Pertanyaan Umum (FAQ)
            </h2>
            <span className="text-[11px] font-semibold text-slate-500">
              {FAQ_ITEMS.length} Topik
            </span>
          </div>

          {FAQ_ITEMS.map((item) => {
            const isOpen = openFaqId === item.id;
            return (
              <div
                key={item.id}
                className="bg-white border border-[#DCEAF7] rounded-2xl overflow-hidden shadow-2xs transition-all"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                  className="w-full p-4 flex items-center justify-between text-left gap-3 cursor-pointer"
                >
                  <span className="text-[13px] font-bold text-[#0F172A] leading-snug">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#1565A8] shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 pt-0 text-[12px] text-slate-600 leading-relaxed">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </section>

        {/* Support Contact Card */}
        <section className="bg-white border border-[#DCEAF7] rounded-2xl p-4 shadow-xs flex flex-col gap-3.5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E8F3FC] text-[#1565A8] flex items-center justify-center shrink-0">
              <Headset className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <h2 className="text-[15px] font-bold text-[#0F172A]">
                Butuh bantuan lebih lanjut?
              </h2>
              <p className="text-[12px] text-slate-600 leading-relaxed">
                Tim operasional Admin TJ Mart siap membantu jika terjadi kendala
                pembayaran atau verifikasi foto penukaran galon.
              </p>
            </div>
          </div>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full h-12 rounded-xl bg-[#C4F435] hover:bg-[#b5e429] text-[#0F172A] font-bold text-[14px] flex items-center justify-center gap-2 shadow-2xs transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Hubungi Admin TJ Mart via WhatsApp</span>
          </a>

          <div className="flex items-center justify-center gap-1.5 text-slate-500">
            <Clock className="w-3.5 h-3.5" />
            <span className="text-[11px] font-semibold">
              Jam Operasional Lobi: 07:00 – 21:00 WIB
            </span>
          </div>
        </section>
      </div>
    </StudentShell>
  );
}
