import crypto from "crypto";

const DOKU_CHECKOUT_TARGET = "/checkout/v1/payment";

export function isDokuConfigured(): boolean {
  return Boolean(process.env.DOKU_CLIENT_ID && process.env.DOKU_SECRET_KEY);
}

export function generateDigest(rawBody: string): string {
  const hash = crypto.createHash("sha256").update(rawBody, "utf8").digest();
  return hash.toString("base64");
}

export interface DokuSignatureInput {
  clientId: string;
  requestId: string;
  requestTimestamp: string;
  requestTarget: string;
  digest?: string;
  secretKey: string;
}

export function generateDokuSignature({
  clientId,
  requestId,
  requestTimestamp,
  requestTarget,
  digest,
  secretKey,
}: DokuSignatureInput): string {
  let componentSignature =
    `Client-Id:${clientId}\n` +
    `Request-Id:${requestId}\n` +
    `Request-Timestamp:${requestTimestamp}\n` +
    `Request-Target:${requestTarget}`;

  if (digest) {
    componentSignature += `\nDigest:${digest}`;
  }

  const hmac = crypto
    .createHmac("sha256", secretKey)
    .update(componentSignature, "utf8")
    .digest("base64");

  return `HMACSHA256=${hmac}`;
}

export interface DokuCheckoutParams {
  invoiceNumber: string;
  amount: number;
  studentName: string;
  roomNumber: string;
  tokenCode: string;
  qty: number;
  callbackUrl: string;
}

export interface DokuCheckoutResult {
  paymentUrl: string | null;
  demoMode: boolean;
  rawResponse?: unknown;
  errorMessage?: string;
}

export async function createDokuCheckoutPayment(
  params: DokuCheckoutParams
): Promise<DokuCheckoutResult> {
  const clientId = process.env.DOKU_CLIENT_ID;
  const secretKey = process.env.DOKU_SECRET_KEY;
  const baseUrl = (
    process.env.DOKU_BASE_URL || "https://api-sandbox.doku.com"
  ).replace(/\/+$/, "");

  if (!clientId || !secretKey) {
    return {
      paymentUrl: null,
      demoMode: true,
    };
  }

  const requestId = crypto.randomUUID();
  const requestTimestamp = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

  const payload = {
    order: {
      amount: params.amount,
      invoice_number: params.invoiceNumber,
      currency: "IDR",
      callback_url: params.callbackUrl,
      line_items: [
        {
          name: `Air Galon Isi Ulang 19L (${params.tokenCode})`,
          price: Math.round(params.amount / Math.max(1, params.qty)),
          quantity: params.qty,
        },
      ],
    },
    payment: {
      payment_due_date: 60,
      payment_method_types: ["QRIS"],
    },
    customer: {
      name: params.studentName,
      address: params.roomNumber,
      country: "ID",
    },
  };

  const rawBody = JSON.stringify(payload);
  const digest = generateDigest(rawBody);
  const signature = generateDokuSignature({
    clientId,
    requestId,
    requestTimestamp,
    requestTarget: DOKU_CHECKOUT_TARGET,
    digest,
    secretKey,
  });

  try {
    const response = await fetch(`${baseUrl}${DOKU_CHECKOUT_TARGET}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Client-Id": clientId,
        "Request-Id": requestId,
        "Request-Timestamp": requestTimestamp,
        Signature: signature,
      },
      body: rawBody,
    });

    const data = (await response.json().catch(() => null)) as {
      response?: { payment?: { url?: string } };
      error?: { message?: string };
    } | null;

    const paymentUrl = data?.response?.payment?.url || null;

    if (!response.ok || !paymentUrl) {
      return {
        paymentUrl: null,
        demoMode: true,
        rawResponse: data,
        errorMessage:
          data?.error?.message ||
          `DOKU Sandbox mengembalikan status ${response.status}`,
      };
    }

    return {
      paymentUrl,
      demoMode: false,
      rawResponse: data,
    };
  } catch (err) {
    return {
      paymentUrl: null,
      demoMode: true,
      errorMessage:
        err instanceof Error ? err.message : "Gagal menghubungi DOKU Sandbox",
    };
  }
}
