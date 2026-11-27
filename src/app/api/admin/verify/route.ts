import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  ADMIN_SESSION_COOKIE,
  isValidAdminCookie,
} from "@/lib/admin-auth";

const INVALID_TICKET_MESSAGE = "Tiket Sudah Digunakan / Tidak Valid";

function normalizeToken(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase();
}

export async function POST(request: NextRequest) {
  try {
    const sessionCookie = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    const isAuthorized = await isValidAdminCookie(sessionCookie);

    if (!isAuthorized) {
      return NextResponse.json(
        { error: "Sesi admin tidak valid. Silakan login kembali." },
        { status: 401 }
      );
    }

    const body = (await request.json()) as { token_code?: string };
    const rawToken = body.token_code || "";
    const tokenCode = normalizeToken(rawToken);

    if (!tokenCode) {
      return NextResponse.json(
        { error: INVALID_TICKET_MESSAGE },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    const { data: order, error: fetchError } = await supabaseAdmin
      .from("orders")
      .select("*, buildings(id, code, name, full_stock, empty_stock)")
      .eq("token_code", tokenCode)
      .maybeSingle();

    if (
      fetchError ||
      !order ||
      order.payment_status !== "PAID" ||
      order.ticket_status === "COMPLETED"
    ) {
      return NextResponse.json(
        {
          error: INVALID_TICKET_MESSAGE,
          reason: !order
            ? "NOT_FOUND"
            : order.payment_status !== "PAID"
            ? "UNPAID"
            : "ALREADY_USED",
        },
        { status: 400 }
      );
    }

    const verifiedAt = new Date().toISOString();

    // Conditional update prevents double-verification race conditions
    const { data: updatedOrder, error: updateError } = await supabaseAdmin
      .from("orders")
      .update({
        ticket_status: "COMPLETED",
        verified_at: verifiedAt,
      })
      .eq("id", order.id)
      .eq("ticket_status", "WAITING")
      .select("*, buildings(id, code, name)")
      .maybeSingle();

    if (updateError || !updatedOrder) {
      return NextResponse.json(
        { error: INVALID_TICKET_MESSAGE },
        { status: 400 }
      );
    }

    // Increment buildings.empty_stock by +qty (1-on-1 swap)
    const { data: building } = await supabaseAdmin
      .from("buildings")
      .select("id, empty_stock")
      .eq("id", order.building_id)
      .single();

    if (building) {
      const nextEmptyStock = Number(building.empty_stock) + Number(order.qty);
      await supabaseAdmin
        .from("buildings")
        .update({
          empty_stock: nextEmptyStock,
          updated_at: verifiedAt,
        })
        .eq("id", building.id);
    }

    return NextResponse.json({
      success: true,
      message: `Tiket ${updatedOrder.token_code} berhasil diverifikasi.`,
      order: updatedOrder,
    });
  } catch (error) {
    console.error("POST /api/admin/verify error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memverifikasi tiket." },
      { status: 500 }
    );
  }
}
