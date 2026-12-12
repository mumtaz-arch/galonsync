import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

const STORAGE_BUCKET = "swap-proofs";
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

function normalizeToken(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase();
}

function getExtensionFromMime(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes("png")) return "png";
  if (lower.includes("webp")) return "webp";
  if (lower.includes("heic")) return "heic";
  if (lower.includes("heif")) return "heif";
  return "jpg";
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const rawToken = formData.get("token_code");
    const photoEntry = formData.get("photo");

    const tokenCode =
      typeof rawToken === "string" ? normalizeToken(rawToken) : "";

    if (!tokenCode) {
      return NextResponse.json(
        { error: "Kode token tiket wajib disertakan." },
        { status: 400 }
      );
    }

    if (!(photoEntry instanceof File) || photoEntry.size === 0) {
      return NextResponse.json(
        { error: "Foto bukti galon kosong di rak lobi wajib diunggah." },
        { status: 400 }
      );
    }

    if (!photoEntry.type || !photoEntry.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "File bukti harus berupa gambar (JPG, PNG, atau WEBP)." },
        { status: 400 }
      );
    }

    if (photoEntry.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Ukuran foto terlalu besar. Maksimal 5 MB." },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    // 1. Validate existing order status
    const { data: order, error: fetchError } = await supabaseAdmin
      .from("orders")
      .select("*, buildings(id, code, name, full_stock, empty_stock)")
      .eq("token_code", tokenCode)
      .maybeSingle();

    if (fetchError || !order) {
      return NextResponse.json(
        { error: "Tiket tidak ditemukan di sistem GalonSync." },
        { status: 404 }
      );
    }

    if (order.payment_status !== "PAID") {
      return NextResponse.json(
        {
          error:
            "Pembayaran untuk tiket ini belum lunas. Selesaikan pembayaran QRIS terlebih dahulu.",
        },
        { status: 400 }
      );
    }

    if (order.ticket_status === "COMPLETED") {
      return NextResponse.json(
        { error: "Tiket ini sudah selesai ditukar sebelumnya." },
        { status: 409 }
      );
    }

    // 2. Upload photo to Supabase Storage bucket `swap-proofs`
    const ext = getExtensionFromMime(photoEntry.type);
    const filePath = `proofs/${tokenCode}-${Date.now()}.${ext}`;
    const fileBuffer = Buffer.from(await photoEntry.arrayBuffer());

    let { error: uploadError } = await supabaseAdmin.storage
      .from(STORAGE_BUCKET)
      .upload(filePath, fileBuffer, {
        contentType: photoEntry.type,
        upsert: false,
      });

    // Auto-create public bucket if missing, then retry upload once
    if (
      uploadError &&
      /bucket not found/i.test(uploadError.message || "")
    ) {
      await supabaseAdmin.storage.createBucket(STORAGE_BUCKET, {
        public: true,
        fileSizeLimit: MAX_FILE_SIZE_BYTES,
      });
      const retry = await supabaseAdmin.storage
        .from(STORAGE_BUCKET)
        .upload(filePath, fileBuffer, {
          contentType: photoEntry.type,
          upsert: false,
        });
      uploadError = retry.error;
    }

    if (uploadError) {
      console.error("Supabase Storage upload error:", uploadError);
      return NextResponse.json(
        {
          error:
            "Gagal mengunggah foto bukti ke server penyimpanan. Silakan coba lagi.",
        },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = supabaseAdmin.storage
      .from(STORAGE_BUCKET)
      .getPublicUrl(filePath);
    const publicUrl = publicUrlData.publicUrl;

    // 3. Atomic conditional update on orders (anti double-submit)
    const verifiedAt = new Date().toISOString();
    const { data: updatedOrder, error: updateError } = await supabaseAdmin
      .from("orders")
      .update({
        ticket_status: "COMPLETED",
        verified_at: verifiedAt,
        proof_photo_url: publicUrl,
      })
      .eq("token_code", tokenCode)
      .eq("payment_status", "PAID")
      .eq("ticket_status", "WAITING")
      .select("*, buildings(id, code, name)")
      .maybeSingle();

    if (updateError) {
      console.error("Order confirm-swap update error:", updateError);
      return NextResponse.json(
        { error: "Gagal menyimpan status penukaran tiket." },
        { status: 500 }
      );
    }

    if (!updatedOrder) {
      return NextResponse.json(
        { error: "Tiket sudah selesai ditukar atau tidak valid." },
        { status: 409 }
      );
    }

    // 4. Increment buildings.empty_stock by +qty (1-on-1 swap)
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

    return NextResponse.json(
      {
        success: true,
        message: "Bukti foto berhasil dikirim! Silakan ambil galon baru Anda.",
        order: updatedOrder,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("POST /api/orders/confirm-swap error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses konfirmasi penukaran." },
      { status: 500 }
    );
  }
}
