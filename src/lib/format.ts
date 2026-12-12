export function formatRupiah(amount: number): string {
  return "Rp" + Math.round(amount).toLocaleString("id-ID");
}

export function formatTimeWIB(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "-";
  const formatted = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(date);
  return `${formatted.replace(".", ":")} WIB`;
}

export function formatDateTimeWIB(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "-";
  const now = new Date();
  const isToday =
    date.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" }) ===
    now.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" });

  const timePart = formatTimeWIB(isoString);
  if (isToday) {
    return `Hari ini, ${timePart}`;
  }
  const datePart = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(date);
  return `${datePart}, ${timePart}`;
}

export function formatDateShortID(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export type StockLevel = "HABIS" | "MENIPIS" | "TERSEDIA";

export function getStockLevel(fullStock: number): StockLevel {
  if (fullStock <= 0) return "HABIS";
  if (fullStock < 5) return "MENIPIS";
  return "TERSEDIA";
}

export function formatAuditTimestampWIB(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "-";
  const datePart = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(date);
  const timePart = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  })
    .format(date)
    .replace(/\./g, ":");
  return `${datePart}, ${timePart}`;
}

export function formatTokenDisplay(token: string): string {
  return token.replace(/-/g, " - ");
}
