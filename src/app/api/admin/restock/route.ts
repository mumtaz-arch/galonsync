import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  ADMIN_SESSION_COOKIE,
  isValidAdminCookie,
} from "@/lib/admin-auth";
import type { RestockStatus } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const sessionCookie = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    if (!(await isValidAdminCookie(sessionCookie))) {
      return NextResponse.json(
        { error: "Sesi admin tidak valid. Silakan login kembali." },
        { status: 401 }
      );
    }

    const body = (await request.json()) as {
      building_id?: number;
      full_in?: number;
      empty_out?: number;
      courier_name?: string;
      status?: RestockStatus;
    };

    const buildingId = Number(body.building_id);
    const fullIn = Math.max(0, Math.floor(Number(body.full_in ?? 0)));
    const emptyOut = Math.max(0, Math.floor(Number(body.empty_out ?? 0)));
    const courierName = (body.courier_name || "").trim();
    const status: RestockStatus =
      body.status && ["SCHEDULED", "IN_TRANSIT", "COMPLETED"].includes(body.status)
        ? body.status
        : "COMPLETED";

    if (!Number.isInteger(buildingId) || buildingId <= 0) {
      return NextResponse.json(
        { error: "Gedung tujuan wajib dipilih." },
        { status: 400 }
      );
    }

    if (fullIn <= 0 && emptyOut <= 0) {
      return NextResponse.json(
        { error: "Jumlah galon isi masuk atau galon kosong diangkut harus lebih dari 0." },
        { status: 400 }
      );
    }

    if (!courierName) {
      return NextResponse.json(
        { error: "Nama petugas distribusi wajib diisi." },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    const { data: building, error: buildingError } = await supabaseAdmin
      .from("buildings")
      .select("id, code, name, full_stock, empty_stock, max_capacity")
      .eq("id", buildingId)
      .single();

    if (buildingError || !building) {
      return NextResponse.json(
        { error: "Gedung tidak ditemukan." },
        { status: 404 }
      );
    }

    const { data: schedule, error: insertError } = await supabaseAdmin
      .from("restock_schedules")
      .insert({
        building_id: buildingId,
        full_in: fullIn,
        empty_out: emptyOut,
        courier_name: courierName,
        status,
      })
      .select("*, buildings(id, code, name, full_stock, empty_stock)")
      .single();

    if (insertError || !schedule) {
      return NextResponse.json(
        { error: "Gagal menyimpan data restock." },
        { status: 500 }
      );
    }

    let updatedBuilding = building;

    if (status === "COMPLETED") {
      const nextFullStock = Number(building.full_stock) + fullIn;
      const nextEmptyStock = Math.max(0, Number(building.empty_stock) - emptyOut);

      const { data: bUpdated } = await supabaseAdmin
        .from("buildings")
        .update({
          full_stock: nextFullStock,
          empty_stock: nextEmptyStock,
          updated_at: new Date().toISOString(),
        })
        .eq("id", building.id)
        .select("*")
        .single();

      if (bUpdated) {
        updatedBuilding = bUpdated;
      }
    }

    return NextResponse.json(
      {
        success: true,
        schedule,
        building: updatedBuilding,
        message:
          status === "COMPLETED"
            ? `Restock ${building.name} berhasil dicatat dan stok diperbarui.`
            : `Jadwal restock ${building.name} berhasil ditambahkan.`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/restock error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyimpan restock." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const sessionCookie = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    if (!(await isValidAdminCookie(sessionCookie))) {
      return NextResponse.json(
        { error: "Sesi admin tidak valid. Silakan login kembali." },
        { status: 401 }
      );
    }

    const body = (await request.json()) as {
      id?: string;
      status?: RestockStatus;
    };

    if (!body.id) {
      return NextResponse.json(
        { error: "ID jadwal restock wajib diisi." },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    const { data: existing, error: fetchError } = await supabaseAdmin
      .from("restock_schedules")
      .select("*")
      .eq("id", body.id)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json(
        { error: "Jadwal restock tidak ditemukan." },
        { status: 404 }
      );
    }

    if (existing.status === "COMPLETED") {
      return NextResponse.json({
        success: true,
        already_completed: true,
        schedule: existing,
      });
    }

    const nextStatus: RestockStatus = body.status || "COMPLETED";

    const { data: updated, error: updateError } = await supabaseAdmin
      .from("restock_schedules")
      .update({ status: nextStatus })
      .eq("id", existing.id)
      .neq("status", "COMPLETED")
      .select("*, buildings(id, code, name, full_stock, empty_stock)")
      .maybeSingle();

    if (updateError || !updated) {
      return NextResponse.json(
        { error: "Gagal memperbarui status jadwal restock." },
        { status: 500 }
      );
    }

    if (nextStatus === "COMPLETED") {
      const { data: building } = await supabaseAdmin
        .from("buildings")
        .select("id, full_stock, empty_stock")
        .eq("id", existing.building_id)
        .single();

      if (building) {
        await supabaseAdmin
          .from("buildings")
          .update({
            full_stock: Number(building.full_stock) + Number(existing.full_in),
            empty_stock: Math.max(
              0,
              Number(building.empty_stock) - Number(existing.empty_out)
            ),
            updated_at: new Date().toISOString(),
          })
          .eq("id", building.id);
      }
    }

    return NextResponse.json({
      success: true,
      schedule: updated,
      message: "Konfirmasi kedatangan restock berhasil dicatat dan stok telah diperbarui.",
    });
  } catch (error) {
    console.error("PATCH /api/admin/restock error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mengonfirmasi restock." },
      { status: 500 }
    );
  }
}
