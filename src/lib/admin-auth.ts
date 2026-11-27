export const ADMIN_SESSION_COOKIE = "galonsync_admin_session";

function getAdminCredentials() {
  return {
    email:
      process.env.ADMIN_EMAIL || "admin@tjmart.telkomuniversity.ac.id",
    password: process.env.ADMIN_PASSWORD || "galonsync-admin",
  };
}

/**
 * Deterministic token derived from admin credentials using Web Crypto API
 * so it works identically in both Node.js Route Handlers and Edge Middleware.
 */
export async function computeAdminSessionToken(): Promise<string> {
  const { email, password } = getAdminCredentials();
  const payload = `galonsync-session::${email}::${password}`;
  const data = new TextEncoder().encode(payload);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function isValidAdminCookie(
  cookieValue: string | undefined | null
): Promise<boolean> {
  if (!cookieValue) return false;
  const expected = await computeAdminSessionToken();
  return cookieValue === expected;
}

export function verifyAdminCredentials(
  email: string,
  password: string
): boolean {
  const creds = getAdminCredentials();
  return (
    email.trim().toLowerCase() === creds.email.trim().toLowerCase() &&
    password === creds.password
  );
}
