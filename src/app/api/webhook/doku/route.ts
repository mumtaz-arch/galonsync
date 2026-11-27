import { NextRequest, NextResponse } from "next/server";
import { settleOrderPayment } from "@/lib/payment";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST(request: NextRequest) {
  try {
    const payload = (await request.json()) as {
      order?: { invoice_number?: string };
      transaction?: { status?: string };
      invoice_number?: string;
      token_code?: string;
    };

    const invoiceNumber =
      payload.order?.invoice_number || payload.invoice_number;
    const tokenCode = payload.token_code;
    const txStatus = (payload.transaction?.status || "SUCCESS").toUpperCase();

    if (!invoiceNumber && !tokenCode) {
      return NextResponse.json(
        { error: "Payload webhook DOKU tidak memiliki invoice_number." },
        { status: 400 }
      );
    }

    if (txStatus === "FAILED" || txStatus === "EXPIRED") {
      const supabaseAdmin = getSupabaseAdmin();
      if (invoiceNumber) {
        await supabaseAdmin
          .from("orders")
          .update({ payment_status: "FAILED" })
          .eq("doku_invoice_number", invoiceNumber)
          .eq("payment_status", "PENDING");
      }
      return NextResponse.json({ received: true, status: "FAILED" });
    }

    if (txStatus !== "SUCCESS" && txStatus !== "PAID") {
      return NextResponse.json({ received: true, status: txStatus });
    }

    const result = await settleOrderPayment({
      invoiceNumber,
      tokenCode,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: result.statusCode || 400 }
      );
    }

    return NextResponse.json({
      received: true,
      already_paid: result.alreadyPaid,
      token_code: result.tokenCode,
    });
  } catch (error) {
    console.error("POST /api/webhook/doku error:", error);
    return NextResponse.json(
      { error: "Gagal memproses webhook DOKU." },
      { status: 500 }
    );
  }
}
