import { NextRequest, NextResponse } from "next/server";
import { settleOrderPayment } from "@/lib/payment";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      token_code?: string;
      invoice_number?: string;
    };

    const result = await settleOrderPayment({
      tokenCode: body.token_code,
      invoiceNumber: body.invoice_number,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: result.statusCode || 400 }
      );
    }

    return NextResponse.json({
      success: true,
      already_paid: result.alreadyPaid,
      token_code: result.tokenCode,
      order: result.order,
    });
  } catch (error) {
    console.error("POST /api/demo/pay error:", error);
    return NextResponse.json(
      { error: "Gagal memproses simulasi pembayaran demo." },
      { status: 500 }
    );
  }
}
