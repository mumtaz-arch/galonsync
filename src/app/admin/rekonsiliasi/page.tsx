"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  Download,
  FileCheck2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/AdminShell";
import { supabase } from "@/lib/supabase";
import { formatDateShortID, formatRupiah } from "@/lib/format";
import {
  GALLON_PRICE,
  type Building,
  type Order,
  type RestockSchedule,
} from "@/lib/types";

interface BuildingReconRow {
  building: Building;
  soldQty: number;
  soldRevenue: number;
  restockIn: number;
  emptyOut: number;
  endFullStock: number;
  physicalEmptyStock: number;
  discrepancy: number;
}

export default function AdminRekonsiliasiPage() {
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [restocks, setRestocks] = useState<RestockSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookClosed, setBookClosed] = useState(false);

  const loadData = useCallback(async () => {
    const [bRes, oRes, rRes] = await Promise.all([
      supabase.from("buildings").select("*").order("code", { ascending: true }),
      supabase
        .from("orders")
        .select("*")
        .eq("payment_status", "PAID")
        .eq("ticket_status", "COMPLETED"),
      supabase
        .from("restock_schedules")
        .select("*")
        .eq("status", "COMPLETED"),
    ]);

    if (!bRes.error && bRes.data) setBuildings(bRes.data as Building[]);
    if (!oRes.error && oRes.data) setOrders(oRes.data as Order[]);
    if (!rRes.error && rRes.data) setRestocks(rRes.data as RestockSchedule[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const rows: BuildingReconRow[] = useMemo(() => {
    return buildings.map((b) => {
      const buildingOrders = orders.filter((o) => o.building_id === b.id);
      const buildingRestocks = restocks.filter((r) => r.building_id === b.id);

      const soldQty = buildingOrders.reduce((sum, o) => sum + o.qty, 0);
      const soldRevenue = buildingOrders.reduce(
        (sum, o) => sum + o.total_price,
        0
      );
      const restockIn = buildingRestocks.reduce((sum, r) => sum + r.full_in, 0);
      const emptyOut = buildingRestocks.reduce((sum, r) => sum + r.empty_out, 0);

      // In a perfect 1-on-1 swap rack of capacity max_capacity, full + empty == max_capacity
      const discrepancy =
        b.full_stock + b.empty_stock - b.max_capacity;

      return {
        building: b,
        soldQty,
        soldRevenue,
        restockIn,
        emptyOut,
        endFullStock: b.full_stock,
        physicalEmptyStock: b.empty_stock,
        discrepancy,
      };
    });
  }, [buildings, orders, restocks]);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        soldQty: acc.soldQty + r.soldQty,
        soldRevenue: acc.soldRevenue + r.soldRevenue,
        restockIn: acc.restockIn + r.restockIn,
        endFullStock: acc.endFullStock + r.endFullStock,
        physicalEmptyStock: acc.physicalEmptyStock + r.physicalEmptyStock,
        discrepancy: acc.discrepancy + Math.abs(r.discrepancy),
      }),
      {
        soldQty: 0,
        soldRevenue: 0,
        restockIn: 0,
        endFullStock: 0,
        physicalEmptyStock: 0,
        discrepancy: 0,
      }
    );
  }, [rows]);

  function handleExportCsv() {
    const header = [
      "Gedung",
      "Terjual (Galon)",
      "Nilai Transaksi (Rp)",
      "Restock Masuk (Galon)",
      "Stok Akhir Sistem (Galon)",
      "Galon Kosong Fisik (Galon)",
      "Selisih",
      "Status",
    ];

    const dataRows = rows.map((r) => [
      `"${r.building.name}"`,
      String(r.soldQty),
      String(r.soldRevenue),
      String(r.restockIn),
      String(r.endFullStock),
      String(r.physicalEmptyStock),
      String(r.discrepancy),
      r.discrepancy === 0 ? "Cocok" : "Perlu Cek",
    ]);

    const footer = [
      '"Total Asrama"',
      String(totals.soldQty),
      String(totals.soldRevenue),
      String(totals.restockIn),
      String(totals.endFullStock),
      String(totals.physicalEmptyStock),
      String(totals.discrepancy),
      totals.discrepancy === 0 ? "100% Akurat" : "Perlu Audit",
    ];

    const csv = [header, ...dataRows, footer]
      .map((line) => line.join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `Rekonsiliasi_GalonSync_${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success("Laporan rekonsiliasi CSV berhasil diunduh.");
  }

  function handleCloseBook() {
    setBookClosed(true);
    toast.success(
      `Tutup buku harian (${formatDateShortID()}) berhasil dikonfirmasi oleh Admin TJ Mart.`
    );
  }

  return (
    <AdminShell breadcrumb="Rekonsiliasi Harian">
      <div className="flex flex-col space-y-6">
        {/* Top Header Bar */}
        <div className="bg-white border border-[#DCEAF7] rounded-2xl p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-[#1565A8] uppercase tracking-wider bg-[#E8F3FC] px-2.5 py-0.5 rounded-full">
                Laporan Tutup Buku
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Terverifikasi Otomatis
              </span>
            </div>
            <h1 className="text-[24px] font-bold text-[#0F172A] tracking-tight">
              Rekonsiliasi Harian Galon &amp; Transaksi
            </h1>
            <p className="text-[14px] text-slate-500 max-w-2xl">
              Pencocokan 1-on-1 swap antara galon isi keluar, galon kosong masuk,
              dan pembayaran QRIS TJ Mart
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 bg-white border border-[#DCEAF7] hover:bg-[#F4F9FD] px-4 py-2.5 rounded-xl text-[13px] font-bold text-[#0F172A] shadow-2xs transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#1565A8]" />
              <span>Ekspor Laporan (CSV)</span>
            </button>

            <button
              type="button"
              disabled={bookClosed}
              onClick={handleCloseBook}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-bold shadow-2xs transition-colors ${
                bookClosed
                  ? "bg-slate-100 text-slate-500 cursor-not-allowed"
                  : "bg-[#C4F435] hover:bg-[#b5e429] text-[#0F172A] cursor-pointer"
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {bookClosed ? "Buku Telah Ditutup" : "Tutup Buku Harian"}
              </span>
            </button>
          </div>
        </div>

        {/* 3 Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Card 1 */}
          <div className="bg-white border border-[#DCEAF7] p-5 rounded-2xl shadow-2xs flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold text-slate-500 uppercase tracking-wide">
                Total Transaksi Selesai
              </span>
              <div className="w-10 h-10 rounded-xl bg-[#E8F3FC] text-[#1565A8] flex items-center justify-center">
                <ShoppingBag className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-[36px] font-extrabold text-[#0F172A] leading-none">
                  {totals.soldQty}
                </span>
                <span className="text-[16px] font-bold text-slate-600">
                  Galon
                </span>
              </div>
              <p className="text-[13px] text-slate-500 mt-1.5">
                {orders.length} Transaksi QRIS ({formatRupiah(totals.soldRevenue)})
              </p>
            </div>
            <div className="h-1.5 w-full bg-[#E8F3FC] rounded-full overflow-hidden">
              <div className="h-full bg-[#1565A8] rounded-full w-full" />
            </div>
          </div>

          {/* Card 2 */}
          <div className="bg-white border border-[#DCEAF7] p-5 rounded-2xl shadow-2xs flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold text-slate-500 uppercase tracking-wide">
                Total Galon Kosong Fisik
              </span>
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#3B9AE1] flex items-center justify-center">
                <RefreshCw className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-[36px] font-extrabold text-[#0F172A] leading-none">
                  {totals.physicalEmptyStock}
                </span>
                <span className="text-[16px] font-bold text-slate-600">
                  Galon
                </span>
              </div>
              <p className="text-[13px] text-slate-500 mt-1.5">
                Tersimpan di rak lobi seluruh gedung
              </p>
            </div>
            <div className="h-1.5 w-full bg-[#E8F3FC] rounded-full overflow-hidden">
              <div className="h-full bg-[#3B9AE1] rounded-full w-full" />
            </div>
          </div>

          {/* Card 3 */}
          <div className="bg-white border border-[#DCEAF7] p-5 rounded-2xl shadow-2xs flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold text-slate-500 uppercase tracking-wide">
                Status Selisih
              </span>
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  totals.discrepancy === 0
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-700"
                }`}
              >
                <ShieldCheck className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span
                  className={`text-[36px] font-extrabold leading-none ${
                    totals.discrepancy === 0
                      ? "text-emerald-700"
                      : "text-amber-600"
                  }`}
                >
                  {totals.discrepancy}
                </span>
                <span
                  className={`text-[16px] font-bold ${
                    totals.discrepancy === 0
                      ? "text-emerald-700"
                      : "text-amber-600"
                  }`}
                >
                  Selisih
                </span>
              </div>
              <div
                className={`mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  totals.discrepancy === 0
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    totals.discrepancy === 0 ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                />
                <span>
                  {totals.discrepancy === 0
                    ? "Cocok 100% (1-on-1 Swap Sempurna)"
                    : "Terdapat selisih kapasitas rak — perlu pengecekan"}
                </span>
              </div>
              <p className="mt-2.5 text-[11px] text-slate-600 leading-relaxed flex items-start gap-1.5">
                <Camera className="w-3.5 h-3.5 text-[#1565A8] shrink-0 mt-0.5" />
                <span>
                  Jika terjadi selisih galon kosong fisik vs sistem, cek bukti
                  foto &amp; timestamp di menu{" "}
                  <Link
                    href="/admin/tiket"
                    className="font-bold text-[#1565A8] underline hover:text-[#0F4C81]"
                  >
                    Antrean Tiket
                  </Link>{" "}
                  untuk audit CCTV lobi.
                </span>
              </p>
            </div>
            <div className="h-1.5 w-full bg-[#E8F3FC] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full w-full ${
                  totals.discrepancy === 0 ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
            </div>
          </div>
        </div>

        {/* Reconciliation Table per Building */}
        <section className="bg-white border border-[#DCEAF7] rounded-2xl shadow-2xs overflow-hidden">
          <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F1F5F9]">
            <div>
              <h2 className="text-[18px] font-bold text-[#0F172A]">
                Rincian Rekonsiliasi Stok per Gedung Asrama
              </h2>
              <p className="text-[13px] text-slate-500 mt-0.5">
                Audit otomatis: Stok Isi + Galon Kosong Fisik vs Kapasitas Rak
                Lobi (20 Galon/Gedung)
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4F9FD] border border-[#DCEAF7] text-[12px] font-bold text-[#1565A8] self-start sm:self-auto">
              Harga Satuan: {formatRupiah(GALLON_PRICE)}
            </span>
          </div>

          <div className="overflow-x-auto">
            {loading ? (
              <div className="py-12 flex items-center justify-center gap-2 text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin text-[#1565A8]" />
                <span className="text-[13px]">Menghitung rekonsiliasi...</span>
              </div>
            ) : (
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="bg-[#F4F9FD] border-b border-[#DCEAF7] text-slate-500 text-[11px] uppercase tracking-wider">
                    <th className="py-3.5 px-6 font-bold">Gedung Asrama</th>
                    <th className="py-3.5 px-4 font-bold">Terjual (QRIS)</th>
                    <th className="py-3.5 px-4 font-bold text-right">
                      Restock Masuk
                    </th>
                    <th className="py-3.5 px-4 font-bold text-right">
                      Stok Akhir Sistem
                    </th>
                    <th className="py-3.5 px-4 font-bold text-right">
                      Galon Kosong Fisik
                    </th>
                    <th className="py-3.5 px-4 font-bold text-center">Selisih</th>
                    <th className="py-3.5 px-6 font-bold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {rows.map((row) => (
                    <tr
                      key={row.building.id}
                      className="hover:bg-[#F4F9FD]/60 transition-colors"
                    >
                      <td className="py-4 px-6 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-[#E8F3FC] text-[#1565A8] flex items-center justify-center font-bold text-[12px]">
                            G{parseInt(row.building.code, 10) || row.building.code}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-bold text-[#0F172A]">
                              {row.building.name}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              Kapasitas {row.building.max_capacity} Galon
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-bold text-[#0F172A]">
                            {row.soldQty} Galon
                          </span>
                          <span className="text-[12px] text-slate-500">
                            {formatRupiah(row.soldRevenue)}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-right font-semibold text-[#1565A8] whitespace-nowrap">
                        +{row.restockIn} Galon
                      </td>
                      <td className="py-4 px-4 text-right font-bold text-[#0F172A] whitespace-nowrap">
                        {row.endFullStock} Galon
                      </td>
                      <td className="py-4 px-4 text-right font-medium text-slate-700 whitespace-nowrap">
                        {row.physicalEmptyStock} Galon
                      </td>
                      <td className="py-4 px-4 text-center font-bold whitespace-nowrap">
                        {row.discrepancy}
                      </td>
                      <td className="py-4 px-6 text-right whitespace-nowrap">
                        {row.discrepancy === 0 ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Cocok
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-[11px] font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            Perlu Cek
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[#E8F3FC]/70 border-t border-[#DCEAF7] text-[#0F172A] font-bold">
                    <td className="py-4 px-6">Total Asrama</td>
                    <td className="py-4 px-4">
                      <div className="flex flex-col">
                        <span>{totals.soldQty} Galon</span>
                        <span className="text-[12px] text-[#1565A8]">
                          {formatRupiah(totals.soldRevenue)}
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-4 text-right text-[#1565A8]">
                      +{totals.restockIn} Galon
                    </td>
                    <td className="py-4 px-4 text-right">
                      {totals.endFullStock} Galon
                    </td>
                    <td className="py-4 px-4 text-right">
                      {totals.physicalEmptyStock} Galon
                    </td>
                    <td className="py-4 px-4 text-center">
                      {totals.discrepancy}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#C4F435] text-[#0F172A] text-[11px] font-extrabold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {totals.discrepancy === 0 ? "100% Akurat" : "Audit Diperlukan"}
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        </section>

        {/* Audit Berita Acara Footer */}
        <section className="bg-white border border-[#DCEAF7] p-5 rounded-2xl shadow-2xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3 max-w-3xl">
            <div className="w-10 h-10 rounded-xl bg-[#E8F3FC] text-[#1565A8] flex items-center justify-center shrink-0">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-[14px] font-bold text-[#0F172A]">
                Audit Berita Acara Harian
              </h3>
              <p className="text-[13px] text-slate-600 mt-0.5 leading-relaxed">
                Seluruh transaksi QRIS yang berstatus Selesai tercatat otomatis
                bersamaan dengan penerimaan galon kosong di rak lobi asrama.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#F4F9FD] border border-[#DCEAF7] shrink-0">
            <ShieldCheck className="w-5 h-5 text-[#1565A8]" />
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                Petugas Verifikator
              </span>
              <span className="text-[12px] font-bold text-[#0F172A]">
                Admin TJ Mart • Logistik Asrama
              </span>
            </div>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
