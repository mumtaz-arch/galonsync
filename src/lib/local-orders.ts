import type { LocalOrderRecord } from "@/lib/types";

const STORAGE_KEY = "galonsync_student_orders";

export function getLocalOrders(): LocalOrderRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalOrder(record: LocalOrderRecord): void {
  if (typeof window === "undefined") return;
  try {
    const existing = getLocalOrders().filter(
      (item) => item.token_code !== record.token_code
    );
    const updated = [record, ...existing].slice(0, 50);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
}
