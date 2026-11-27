import { getSupabaseAdmin } from "@/lib/supabase";

export interface SettleOrderResult {
  success: boolean;
  alreadyPaid?: boolean;
  tokenCode?: string;
  order?: Record<string, unknown>;
  error?: string;
  statusCode?: number;
}

/**
 * Idempotent payment settlement shared by DOKU webhook and Demo Pay endpoint.
 * Marks order as PAID and decrements buildings.full_stock by order.qty exactly once.
 */
export async function settleOrderPayment(identifier: {
  tokenCode?: string;
  invoiceNumber?: string;
}): Promise<SettleOrderResult> {
  const supabaseAdmin = getSupabaseAdmin();

  let query = supabaseAdmin
    .from("orders")
    .select("*, buildings(id, code, name, full_stock)");

  if (identifier.tokenCode) {
    query = query.eq("token_code", identifier.tokenCode.trim().toUpperCase());
  } else if (identifier.invoiceNumber) {
    query = query.eq("doku_invoice_number", identifier.invoiceNumber.trim());
  } else {
    return {
      success: false,
      error: "Identifier token_code atau invoice_number wajib disertakan.",
      statusCode: 400,
    };
  }

  const { data: order, error: fetchError } = await query.maybeSingle();

  if (fetchError || !order) {
    return {
      success: false,
      error: "Pesanan tidak ditemukan.",
      statusCode: 404,
    };
  }

  if (order.payment_status === "PAID") {
    return {
      success: true,
      alreadyPaid: true,
      tokenCode: order.token_code,
      order,
      statusCode: 200,
    };
  }

  // Atomic conditional update to guarantee idempotency under concurrent callbacks
  const { data: updatedOrder, error: updateOrderError } = await supabaseAdmin
    .from("orders")
    .update({ payment_status: "PAID" })
    .eq("id", order.id)
    .eq("payment_status", "PENDING")
    .select("*, buildings(id, code, name)")
    .maybeSingle();

  if (updateOrderError) {
    return {
      success: false,
      error: "Gagal memperbarui status pembayaran.",
      statusCode: 500,
    };
  }

  // Another request already transitioned PENDING -> PAID
  if (!updatedOrder) {
    return {
      success: true,
      alreadyPaid: true,
      tokenCode: order.token_code,
      order: { ...order, payment_status: "PAID" },
      statusCode: 200,
    };
  }

  // Decrement building full_stock safely
  const { data: building } = await supabaseAdmin
    .from("buildings")
    .select("id, full_stock")
    .eq("id", order.building_id)
    .single();

  if (building) {
    const nextFullStock = Math.max(0, Number(building.full_stock) - Number(order.qty));
    await supabaseAdmin
      .from("buildings")
      .update({
        full_stock: nextFullStock,
        updated_at: new Date().toISOString(),
      })
      .eq("id", building.id);
  }

  return {
    success: true,
    alreadyPaid: false,
    tokenCode: updatedOrder.token_code,
    order: updatedOrder,
    statusCode: 200,
  };
}
