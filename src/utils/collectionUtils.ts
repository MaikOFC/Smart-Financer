import { DebtCollection } from "../types";

export function sanitizeCollection(raw: any): DebtCollection | null {
  if (!raw || typeof raw !== "object") return null;

  const personName =
    typeof raw.personName === "string" ? raw.personName.trim().slice(0, 100) : "";
  if (!personName) return null;

  const parsedAmount =
    typeof raw.amount === "number"
      ? raw.amount
      : parseFloat(String(raw.amount ?? "0").replace(",", "."));
  const amount = Number.isFinite(parsedAmount) && parsedAmount >= 0 ? parsedAmount : 0;

  const description =
    typeof raw.description === "string" ? raw.description.trim().slice(0, 240) : "";

  const rawDueDate = typeof raw.dueDate === "string" ? raw.dueDate.trim() : "";
  const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDueDate) ? rawDueDate : undefined;

  const id =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id.trim()
      : `col-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const isPaid = Boolean(raw.isPaid);
  const paidAt =
    isPaid && typeof raw.paidAt === "string" && raw.paidAt.trim()
      ? raw.paidAt.trim()
      : undefined;

  return {
    id,
    personName,
    amount,
    description: description || undefined,
    dueDate,
    isPaid,
    paidAt,
    createdAt:
      typeof raw.createdAt === "string" && raw.createdAt.trim()
        ? raw.createdAt
        : new Date().toISOString(),
  };
}

export function sanitizeCollections(rawList: any): DebtCollection[] {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set<string>();
  const result: DebtCollection[] = [];
  for (const item of rawList) {
    const clean = sanitizeCollection(item);
    if (clean && !seen.has(clean.id)) {
      seen.add(clean.id);
      result.push(clean);
    }
  }
  return result.slice(0, 80);
}

export function getCollectionsStorageKey(userId?: string): string {
  if (!userId || userId === "demo") {
    return "demo_collections";
  }
  return `smartfin_collections_${userId}`;
}

export function getStoredCollections(userId?: string): DebtCollection[] {
  try {
    const raw = localStorage.getItem(getCollectionsStorageKey(userId));
    if (!raw) return [];
    return sanitizeCollections(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveStoredCollections(list: DebtCollection[], userId?: string): void {
  try {
    const clean = sanitizeCollections(list);
    localStorage.setItem(getCollectionsStorageKey(userId), JSON.stringify(clean));
  } catch {
    // ignore storage quota errors
  }
}

export function sortCollections(list: DebtCollection[]): DebtCollection[] {
  return [...list].sort((a, b) => {
    if (a.isPaid !== b.isPaid) {
      return a.isPaid ? 1 : -1;
    }
    if (!a.isPaid) {
      // Pending: dueDate ascending if present, then newest createdAt first
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      if (a.dueDate && !b.dueDate) return -1;
      if (!a.dueDate && b.dueDate) return 1;
      return b.createdAt.localeCompare(a.createdAt);
    }
    // Paid: most recently paid first
    return (b.paidAt || b.createdAt).localeCompare(a.paidAt || a.createdAt);
  });
}

export function formatCollectionDate(dateStr?: string): string {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-");
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
}
