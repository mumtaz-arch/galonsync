"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Info,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Truck,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/AdminShell";
import { supabase } from "@/lib/supabase";
import { formatDateTimeWIB, getStockLevel } from "@/lib/format";
import type {
  Building,
  RestockScheduleWithBuilding,
  RestockStatus,
} from "@/lib/types";

export default function AdminRestockPage() {
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [schedules, setSchedules] = useState<RestockScheduleWithBuilding[]>([]);
  const [loading, setLoading] = useState(true);

  // Quick Restock Form State
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>("");
  const [fullIn, setFullIn] = useState(15);
  const [emptyOut, setEmptyOut] = useState(15);
  const [courierName, setCourierName] = useState("Pak Joko (Distribusi 1)");
  const [statusMode, setStatusMode] = useState<RestockStatus>("COMPLETED");
  const [submitting, setSubmitting] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [bRes, sRes] = await Promise.all([
      supabase.from("buildings").select("*").order("code", { ascending: true }),
      supabase
        .from("restock_schedules")
        .select("*, buildings(id, code, name, full_stock, empty_stock)")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    if (!bRes.error && bRes.data) {
      const list = bRes.data as Building[];
      setBuildings(list);
      setSelectedBuildingId((prev) => {
        if (prev) return prev;
        const critical = list.find((b) => b.full_stock === 0) || list[0];
        return critical ? String(critical.id) : "";
      });
    }
    if (!sRes.error && sRes.data) {
      setSchedules(sRes.data as RestockScheduleWithBuilding[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Auto-suggest empty_out when switching building
  const activeBuilding = useMemo(
    () => buildings.find((b) => String(b.id) === selectedBuildingId) || null,
    [buildings, selectedBuildingId]
  );

  async function handleSubmitRestock(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBuildingId) {
      toast.error("Pilih gedung tujuan terlebih dahulu.");
      return;
    }
    if (!courierName.trim()) {
      toast.error("Nama petugas distribusi wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/restock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          building_id: Number(selectedBuildingId),
          full_in: fullIn,
          empty_out: emptyOut,
          courier_name: courierName.trim(),
          status: statusMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Gagal menyimpan data restock.");
        return;
      }

      toast.success(data.message || "Restock berhasil disimpan!");
      await loadData();
    } catch {
      toast.error("Terjadi gangguan jaringan saat menyimpan restock.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmArrival(scheduleId: string) {
    setConfirmingId(scheduleId);
    try {
      const res = await fetch("/api/admin/restock", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: scheduleId, status: "COMPLETED" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Gagal mengonfirmasi kedatangan.");
        return;
      }
      toast.success(
        data.message || "Kedatangan restock dikonfirmasi dan stok diperbarui."
      );
      await loadData();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setConfirmingId(null);
    }
  }

  const totalFullIn = useMemo(
    () => schedules.reduce((sum, s) => sum + s.full_in, 0),
    [schedules]
  );
  const totalEmptyOut = useMemo(
    () => schedules.reduce((sum, s) => sum + s.empty_out, 0),
    [schedules]
  );

  return (
    <AdminShell breadcrumb="Jadwal Restock">
      <div className="flex flex-col space-y-6">
        {/* Top Header */}
        <div className="bg-white border border-[#DCEAF7] rounded-2xl p-6 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#1565A8]">
              Logistik Masuk Asrama
            </span>
            <h1 className="text-[24px] font-bold text-[#0F172A] tracking-tight mt-0.5">
              Jadwal Pengiriman &amp; Restock Galon
            </h1>
            <p className="text-[14px] text-slate-500 mt-0.5">
              Manajemen alur masuk galon isi dari supplier TJ Mart dan penarikan
              galon kosong lobi
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#E8F3FC] text-[#1565A8] text-[12px] font-bold shrink-0 self-start md:self-auto">
            <Truck className="w-4 h-4" />
            <span>Sinkronisasi Stok Otomatis</span>
          </div>
        </div>

        {/* 4 Metric Strips */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#DCEAF7] p-4 rounded-2xl shadow-2xs flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#E8F3FC] text-[#1565A8] flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <span className="block text-[11px] font-bold text-slate-500 uppercase">
                Total Muatan Masuk
              </span>
              <span className="text-[22px] font-extrabold text-[#0F172A]">
                {totalFullIn}{" "}
                <span className="text-[12px] font-medium text-slate-500">
                  Galon
                </span>
              </span>
            </div>
          </div>

          <div className="bg-white border border-[#DCEAF7] p-4 rounded-2xl shadow-2xs flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-sky-50 text-[#3B9AE1] flex items-center justify-center shrink-0">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <span className="block text-[11px] font-bold text-slate-500 uppercase">
                Galon Kosong Ditarik
              </span>
              <span className="text-[22px] font-extrabold text-[#0F172A]">
                {totalEmptyOut}{" "}
                <span className="text-[12px] font-medium text-slate-500">
                  Galon
                </span>
              </span>
            </div>
          </div>

          <div className="bg-white border border-[#DCEAF7] p-4 rounded-2xl shadow-2xs flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <span className="block text-[11px] font-bold text-slate-500 uppercase">
                Total Catatan Restock
              </span>
              <span className="text-[22px] font-extrabold text-[#0F172A]">
                {schedules.length}{" "}
                <span className="text-[12px] font-medium text-slate-500">
                  Batch
                </span>
              </span>
            </div>
          </div>

          <div className="bg-white border border-[#DCEAF7] p-4 rounded-2xl shadow-2xs flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="block text-[11px] font-bold text-slate-500 uppercase">
                Status Sanitasi Segel
              </span>
              <span className="text-[22px] font-extrabold text-emerald-700">
                100%{" "}
                <span className="text-[12px] font-medium text-slate-500">
                  Steril
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* 2-Column Operational Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Schedule Table (8/12) */}
          <section className="lg:col-span-8 bg-white border border-[#DCEAF7] rounded-2xl p-5 shadow-2xs flex flex-col space-y-4">
            <div>
              <h2 className="text-[17px] font-bold text-[#0F172A]">
                Daftar Pengiriman &amp; Riwayat Restock
              </h2>
              <p className="text-[13px] text-slate-500 mt-0.5">
                Pantau pengiriman supplier masuk dan konfirmasi ketibaan untuk
                memperbarui stok gedung
              </p>
            </div>

            <div className="overflow-x-auto">
              {loading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin text-[#1565A8]" />
                  <span className="text-[13px]">Memuat jadwal restock...</span>
                </div>
              ) : schedules.length === 0 ? (
                <div className="py-12 text-center text-[13px] text-slate-500 bg-[#F4F9FD] rounded-xl border border-[#DCEAF7]">
                  Belum ada catatan restock hari ini. Gunakan form Input Restock
                  Cepat di sebelah kanan untuk menambah stok gedung.
                </div>
              ) : (
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="bg-[#F4F9FD] text-slate-500 text-[11px] uppercase tracking-wider">
                      <th className="py-3 px-3 rounded-l-lg font-bold">
                        Gedung Tujuan
                      </th>
                      <th className="py-3 px-3 font-bold text-right">
                        Galon Isi
                      </th>
                      <th className="py-3 px-3 font-bold text-right">
                        Galon Kosong
                      </th>
                      <th className="py-3 px-3 font-bold">Petugas Distribusi</th>
                      <th className="py-3 px-3 font-bold">Status</th>
                      <th className="py-3 px-3 rounded-r-lg font-bold text-center">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {schedules.map((item) => {
                      const isDone = item.status === "COMPLETED";
                      const isInTransit = item.status === "IN_TRANSIT";
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-[#F4F9FD]/60 transition-colors"
                        >
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <span className="w-8 h-8 rounded-lg bg-[#E8F3FC] text-[#1565A8] flex items-center justify-center font-bold text-[12px]">
                                {item.buildings?.code || "--"}
                              </span>
                              <div className="flex flex-col">
                                <span className="font-bold text-[#0F172A]">
                                  {item.buildings?.name?.split("—")[0]?.trim() ||
                                    "Gedung"}
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  {formatDateTimeWIB(item.created_at)}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-right font-bold text-[#1565A8] whitespace-nowrap">
                            +{item.full_in} Galon
                          </td>
                          <td className="py-3.5 px-3 text-right text-slate-600 font-medium whitespace-nowrap">
                            -{item.empty_out} Kosong
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-1.5 text-slate-700">
                              <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                              <span>{item.courier_name}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            {isDone ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                Selesai
                              </span>
                            ) : isInTransit ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[11px] font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                Dalam Perjalanan
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                                Dijadwalkan
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-3 text-center whitespace-nowrap">
                            {isDone ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Tercatat
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={confirmingId === item.id}
                                onClick={() => handleConfirmArrival(item.id)}
                                className="px-3 py-1.5 rounded-lg bg-[#1565A8] hover:bg-[#0F4C81] text-white text-[11px] font-bold transition-colors cursor-pointer"
                              >
                                {confirmingId === item.id
                                  ? "Menyimpan..."
                                  : "Konfirmasi Tiba"}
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
          </section>

          {/* Right: Quick Restock Form (4/12) */}
          <section className="lg:col-span-4 flex flex-col space-y-4">
            <div className="bg-white border border-[#DCEAF7] rounded-2xl p-5 shadow-2xs">
              <div className="flex items-start gap-3 pb-4 border-b border-[#F1F5F9]">
                <div className="w-10 h-10 rounded-xl bg-[#E8F3FC] text-[#1565A8] flex items-center justify-center shrink-0">
                  <ClipboardCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-[16px] font-bold text-[#0F172A]">
                    Input Restock Cepat
                  </h2>
                  <p className="text-[12px] text-slate-500">
                    Catat penerimaan galon isi &amp; pengangkutan galon kosong
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmitRestock} className="mt-4 space-y-4">
                {/* Building Select */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="restock-building"
                    className="block text-[12px] font-bold text-[#0F172A]"
                  >
                    Pilih Gedung Asrama
                  </label>
                  <select
                    id="restock-building"
                    value={selectedBuildingId}
                    onChange={(e) => {
                      setSelectedBuildingId(e.target.value);
                      const found = buildings.find(
                        (b) => String(b.id) === e.target.value
                      );
                      if (found) {
                        setEmptyOut(found.empty_stock);
                        setFullIn(
                          Math.max(1, found.max_capacity - found.full_stock)
                        );
                      }
                    }}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F4F9FD] border border-[#DCEAF7] text-[13px] font-semibold text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#1565A8]"
                  >
                    {buildings.map((b) => {
                      const lvl = getStockLevel(b.full_stock);
                      return (
                        <option key={b.id} value={String(b.id)}>
                          {b.name} — Stok {b.full_stock}/{b.max_capacity} (
                          {lvl === "HABIS"
                            ? "HABIS"
                            : lvl === "MENIPIS"
                            ? "MENIPIS"
                            : "Tersedia"}
                          )
                        </option>
                      );
                    })}
                  </select>
                  {activeBuilding && (
                    <p className="text-[11px] text-slate-500">
                      Saat ini: {activeBuilding.full_stock} galon isi,{" "}
                      {activeBuilding.empty_stock} galon kosong di rak lobi.
                    </p>
                  )}
                </div>

                {/* Full In Stepper */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="full-in"
                      className="text-[12px] font-bold text-[#0F172A]"
                    >
                      Jumlah Galon Isi Masuk
                    </label>
                    <span className="text-[11px] font-bold text-[#1565A8]">
                      +Stok Isi
                    </span>
                  </div>
                  <div className="flex items-center h-11 rounded-xl bg-[#F4F9FD] border border-[#DCEAF7] p-1">
                    <button
                      type="button"
                      onClick={() => setFullIn((v) => Math.max(0, v - 1))}
                      className="w-9 h-full rounded-lg bg-white border border-[#DCEAF7] flex items-center justify-center text-[#0F172A] hover:bg-[#E8F3FC]"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      id="full-in"
                      type="number"
                      min={0}
                      max={100}
                      value={fullIn}
                      onChange={(e) =>
                        setFullIn(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="flex-1 text-center bg-transparent text-[16px] font-bold text-[#0F172A] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setFullIn((v) => Math.min(100, v + 1))}
                      className="w-9 h-full rounded-lg bg-white border border-[#DCEAF7] flex items-center justify-center text-[#0F172A] hover:bg-[#E8F3FC]"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Empty Out Stepper */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="empty-out"
                      className="text-[12px] font-bold text-[#0F172A]"
                    >
                      Jumlah Galon Kosong Diangkut
                    </label>
                    <span className="text-[11px] font-semibold text-slate-500">
                      -Rak Kosong
                    </span>
                  </div>
                  <div className="flex items-center h-11 rounded-xl bg-[#F4F9FD] border border-[#DCEAF7] p-1">
                    <button
                      type="button"
                      onClick={() => setEmptyOut((v) => Math.max(0, v - 1))}
                      className="w-9 h-full rounded-lg bg-white border border-[#DCEAF7] flex items-center justify-center text-[#0F172A] hover:bg-[#E8F3FC]"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      id="empty-out"
                      type="number"
                      min={0}
                      max={100}
                      value={emptyOut}
                      onChange={(e) =>
                        setEmptyOut(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="flex-1 text-center bg-transparent text-[16px] font-bold text-[#0F172A] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setEmptyOut((v) => Math.min(100, v + 1))}
                      className="w-9 h-full rounded-lg bg-white border border-[#DCEAF7] flex items-center justify-center text-[#0F172A] hover:bg-[#E8F3FC]"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Courier Name */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="courier-name"
                    className="block text-[12px] font-bold text-[#0F172A]"
                  >
                    Nama Petugas Distribusi / Sopir
                  </label>
                  <input
                    id="courier-name"
                    type="text"
                    required
                    value={courierName}
                    onChange={(e) => setCourierName(e.target.value)}
                    placeholder="Contoh: Pak Joko (Distribusi 1)"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F4F9FD] border border-[#DCEAF7] text-[13px] text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#1565A8]"
                  />
                </div>

                {/* Status Select */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="restock-status"
                    className="block text-[12px] font-bold text-[#0F172A]"
                  >
                    Status Pengiriman
                  </label>
                  <select
                    id="restock-status"
                    value={statusMode}
                    onChange={(e) =>
                      setStatusMode(e.target.value as RestockStatus)
                    }
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F4F9FD] border border-[#DCEAF7] text-[13px] font-semibold text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#1565A8]"
                  >
                    <option value="COMPLETED">
                      Selesai (Langsung Update Stok Sekarang)
                    </option>
                    <option value="IN_TRANSIT">
                      Dalam Perjalanan (Update saat Konfirmasi Tiba)
                    </option>
                    <option value="SCHEDULED">
                      Dijadwalkan (Rencana Pengiriman)
                    </option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 rounded-xl bg-[#C4F435] hover:bg-[#b5e429] disabled:opacity-50 text-[#0F172A] font-bold text-[14px] flex items-center justify-center gap-2 shadow-2xs transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>Simpan &amp; Update Stok</span>
                    </>
                  )}
                </button>
              </form>
            </div>

            <div className="bg-white border border-[#DCEAF7] rounded-2xl p-4 shadow-2xs flex items-start gap-2.5">
              <Info className="w-4 h-4 text-[#1565A8] shrink-0 mt-0.5" />
              <p className="text-[12px] text-slate-600 leading-relaxed">
                Saat restock berstatus Selesai, stok galon isi pada aplikasi
                mahasiswa otomatis bertambah secara real-time.
              </p>
            </div>
          </section>
        </div>
      </div>
    </AdminShell>
  );
}
