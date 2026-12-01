import { ChecklistConfig, Transaction } from "../types";

export const DEFAULT_CHECKLIST_CONFIG: ChecklistConfig = {
  expenses: false,
  planning: false,
};

const STORAGE_KEY_PREFIX = "smartfinancer_checklist_config";

function getStorageKey(userId?: string): string {
  return userId ? `${STORAGE_KEY_PREFIX}_${userId}` : STORAGE_KEY_PREFIX;
}

export function sanitizeChecklistConfig(raw: any): ChecklistConfig {
  return {
    expenses: Boolean(raw?.expenses),
    planning: Boolean(raw?.planning),
  };
}

export function getStoredChecklistConfig(userId?: string): ChecklistConfig {
  if (typeof window === "undefined") return { ...DEFAULT_CHECKLIST_CONFIG };
  try {
    const raw =
      (userId ? localStorage.getItem(getStorageKey(userId)) : null) ||
      localStorage.getItem(STORAGE_KEY_PREFIX);
    if (!raw) return { ...DEFAULT_CHECKLIST_CONFIG };
    return sanitizeChecklistConfig(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_CHECKLIST_CONFIG };
  }
}

export function saveStoredChecklistConfig(config: ChecklistConfig, userId?: string): void {
  if (typeof window === "undefined") return;
  try {
    const sanitized = sanitizeChecklistConfig(config);
    const serialized = JSON.stringify(sanitized);
    localStorage.setItem(STORAGE_KEY_PREFIX, serialized);
    if (userId) {
      localStorage.setItem(getStorageKey(userId), serialized);
    }
  } catch {
    // ignore storage errors
  }
}

function usesMonthlyChecklistScope(t: Transaction): boolean {
  const sec = String(t.tableSection || "").toLowerCase();
  const isInstallment =
    sec === "bottom_left" ||
    sec === "bottom" ||
    sec === "parcelas" ||
    sec === "devedores" ||
    sec === "recebiveis";
  return Boolean(t.isRecurring) || isInstallment;
}

export function isTransactionChecked(t: Transaction, selectedMonth: string): boolean {
  if (usesMonthlyChecklistScope(t)) {
    const monthKey = (selectedMonth || "").substring(0, 7);
    if (!monthKey) return false;
    return Array.isArray(t.checkedMonths) && t.checkedMonths.includes(monthKey);
  }
  return Boolean(t.isChecked);
}

export function getToggleCheckedUpdates(
  t: Transaction,
  selectedMonth: string
): Partial<Transaction> {
  if (usesMonthlyChecklistScope(t)) {
    const monthKey = (selectedMonth || "").substring(0, 7);
    const current = Array.isArray(t.checkedMonths) ? t.checkedMonths : [];
    const exists = monthKey ? current.includes(monthKey) : false;
    const nextMonths = exists
      ? current.filter((m) => m !== monthKey)
      : monthKey
      ? Array.from(new Set([...current, monthKey])).sort()
      : current;
    return {
      checkedMonths: nextMonths,
    };
  }
  return {
    isChecked: !t.isChecked,
  };
}
