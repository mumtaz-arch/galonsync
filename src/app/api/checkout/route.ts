import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createDokuCheckoutPayment } from "@/lib/doku";
import { GALLON_PRICE } from "@/lib/types";

function generateTokenCode(buildingCode: string): string {
  const paddedCode = buildingCode.padStart(2, "0");
  const randomDigits = Math.floor(100 + Math.random() * 900);
  return `GS-${paddedCode}-${randomDigits}`;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      building_id?: number;
      student_name?: string;
      room_number?: string;
      qty?: number;
      demo_only?: boolean;
    };

    const buildingId = Number(body.building_id);
    const studentName = (body.student_name || "").trim();
    const roomNumber = (body.room_number || "").trim();
    const qty = Number(body.qty ?? 1);

    if (!Number.isInteger(buildingId) || buildingId <= 0) {
      return NextResponse.json(
        { error: "Gedung asrama tidak valid." },
        { status: 400 }
      );
    }

    if (!studentName || studentName.length < 2) {
      return NextResponse.json(
        { error: "Nama mahasiswa wajib diisi minimal 2 karakter." },
        { status: 400 }
      );
    }

    if (!roomNumber || roomNumber.length < 2) {
      return NextResponse.json(
        { error: "Nomor kamar dan lantai wajib diisi." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(qty) || qty < 1 || qty > 3) {
      return NextResponse.json(
        { error: "Jumlah galon harus antara 1 sampai 3 galon per pesanan." },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    // 1. Validate building stock
    const { data: building, error: buildingError } = await supabaseAdmin
      .from("buildings")
      .select("id, code, name, full_stock, empty_stock, max_capacity")
      .eq("id", buildingId)
      .single();

    if (buildingError || !building) {
      return NextResponse.json(
        { error: "Gedung asrama tidak ditemukan." },
        { status: 404 }
      );
    }

    if (building.full_stock < qty) {
      return NextResponse.json(
        {
          error:
            building.full_stock === 0
              ? `Stok di ${building.name} sedang habis. Silakan pilih gedung terdekat yang masih tersedia.`
              : `Stok di ${building.name} hanya tersisa ${building.full_stock} galon.`,
        },
        { status: 400 }
      );
    }

    // 2. Generate unique token_code GS-[code]-[3digit]
    let tokenCode = generateTokenCode(building.code);
    for (let attempt = 0; attempt < 5; attempt++) {
      const { data: existing } = await supabaseAdmin
        .from("orders")
        .select("id")
        .eq("token_code", tokenCode)
        .maybeSingle();

      if (!existing) break;
      tokenCode = generateTokenCode(building.code);
    }

    const totalPrice = qty * GALLON_PRICE;
    const invoiceNumber = `INV-${tokenCode}-${Date.now().toString().slice(-5)}`;

    // 3. Insert PENDING order
    const { data: order, error: insertError } = await supabaseAdmin
      .from("orders")
      .insert({
        token_code: tokenCode,
        building_id: building.id,
        student_name: studentName,
        room_number: roomNumber,
        qty,
        total_price: totalPrice,
        payment_status: "PENDING",
        ticket_status: "WAITING",
        doku_invoice_number: invoiceNumber,
      })
      .select("*, buildings(id, code, name)")
      .single();

    if (insertError || !order) {
      return NextResponse.json(
        {
          error: "Gagal membuat pesanan. Silakan coba lagi.",
          detail: insertError?.message,
        },
        { status: 500 }
      );
    }

    // 4. Call DOKU Sandbox Checkout (or fallback demo mode)
    const appUrl = (
      process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin
    ).replace(/\/+$/, "");

    const dokuResult = body.demo_only
      ? { paymentUrl: null, demoMode: true }
      : await createDokuCheckoutPayment({
          invoiceNumber,
          amount: totalPrice,
          studentName,
          roomNumber,
          tokenCode,
          qty,
          callbackUrl: `${appUrl}/ticket/${tokenCode}`,
        });

    return NextResponse.json(
      {
        order,
        token_code: tokenCode,
        invoice_number: invoiceNumber,
        total_price: totalPrice,
        payment_url: dokuResult.paymentUrl,
        demo_mode: dokuResult.demoMode,
        doku_notice: dokuResult.errorMessage || null,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/checkout error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Terjadi kesalahan saat memproses checkout.",
      },
      { status: 500 }
    );
  }
}
