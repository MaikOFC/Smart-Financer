import { Reminder, ReminderRepeat, ReminderType } from "../types";

const VALID_TYPES: ReminderType[] = ["payment", "collection"];
const VALID_REPEATS: ReminderRepeat[] = ["once", "daily", "weekly", "monthly"];

export function getLocalTodayDateStr(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getDefaultReminderTimeStr(now = new Date()): string {
  const nextHour = new Date(now.getTime() + 60 * 60 * 1000);
  const hh = String(nextHour.getHours()).padStart(2, "0");
  return `${hh}:00`;
}

export function sanitizeReminder(raw: any): Reminder | null {
  if (!raw || typeof raw !== "object") return null;

  const title = typeof raw.title === "string" ? raw.title.trim().slice(0, 120) : "";
  if (!title) return null;

  const type: ReminderType = VALID_TYPES.includes(raw.type) ? raw.type : "payment";
  const repeat: ReminderRepeat = VALID_REPEATS.includes(raw.repeat) ? raw.repeat : "once";

  const rawDate = typeof raw.date === "string" ? raw.date.trim() : "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getLocalTodayDateStr();

  const rawTime = typeof raw.time === "string" ? raw.time.trim() : "";
  const time = /^\d{2}:\d{2}$/.test(rawTime) ? rawTime : "09:00";

  const parsedAmount =
    typeof raw.amount === "number"
      ? raw.amount
      : parseFloat(String(raw.amount ?? "0").replace(",", "."));
  const amount = Number.isFinite(parsedAmount) && parsedAmount >= 0 ? parsedAmount : 0;

  const description =
    typeof raw.description === "string" ? raw.description.trim().slice(0, 300) : "";

  const id =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id.trim()
      : `rem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const snoozedUntil =
    typeof raw.snoozedUntil === "number" && Number.isFinite(raw.snoozedUntil)
      ? raw.snoozedUntil
      : undefined;

  return {
    id,
    title,
    description: description || undefined,
    type,
    amount,
    date,
    time,
    repeat,
    enabled: raw.enabled !== false,
    isCompleted: Boolean(raw.isCompleted),
    lastNotifiedKey:
      typeof raw.lastNotifiedKey === "string" && raw.lastNotifiedKey.trim()
        ? raw.lastNotifiedKey.trim()
        : undefined,
    snoozedUntil,
    createdAt:
      typeof raw.createdAt === "string" && raw.createdAt.trim()
        ? raw.createdAt
        : new Date().toISOString(),
  };
}

export function sanitizeReminders(rawList: any): Reminder[] {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set<string>();
  const result: Reminder[] = [];
  for (const item of rawList) {
    const clean = sanitizeReminder(item);
    if (clean && !seen.has(clean.id)) {
      seen.add(clean.id);
      result.push(clean);
    }
  }
  return result.slice(0, 80);
}

export function getRemindersStorageKey(userId?: string): string {
  if (!userId || userId === "demo") {
    return "demo_reminders";
  }
  return `smartfin_reminders_${userId}`;
}

export function getStoredReminders(userId?: string): Reminder[] {
  try {
    const raw = localStorage.getItem(getRemindersStorageKey(userId));
    if (!raw) return [];
    return sanitizeReminders(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveStoredReminders(reminders: Reminder[], userId?: string): void {
  try {
    const clean = sanitizeReminders(reminders);
    localStorage.setItem(getRemindersStorageKey(userId), JSON.stringify(clean));
  } catch {
    // ignore storage quota errors
  }
}

export function getReminderTargetTimestamp(reminder: Pick<Reminder, "date" | "time">): number {
  const [yStr, mStr, dStr] = (reminder.date || "").split("-");
  const [hhStr, mmStr] = (reminder.time || "09:00").split(":");
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  const day = parseInt(dStr, 10);
  const hour = parseInt(hhStr, 10);
  const minute = parseInt(mmStr, 10);

  if (!year || !month || !day) return Number.MAX_SAFE_INTEGER;
  return new Date(
    year,
    month - 1,
    day,
    Number.isFinite(hour) ? hour : 9,
    Number.isFinite(minute) ? minute : 0,
    0,
    0
  ).getTime();
}

export function computeNextOccurrenceDate(dateStr: string, repeat: ReminderRepeat): string {
  if (repeat === "once") return dateStr;

  const [yStr, mStr, dStr] = dateStr.split("-");
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  const day = parseInt(dStr, 10);
  if (!year || !month || !day) return dateStr;

  if (repeat === "daily") {
    const next = new Date(year, month - 1, day + 1);
    return getLocalTodayDateStr(next);
  }

  if (repeat === "weekly") {
    const next = new Date(year, month - 1, day + 7);
    return getLocalTodayDateStr(next);
  }

  // monthly: preserve target day clamped to last day of target month
  const targetMonthIndex = month; // 0-indexed next month (since month is 1-indexed)
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = targetMonthIndex % 12;
  const maxDaysInTargetMonth = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const clampedDay = Math.min(day, maxDaysInTargetMonth);
  const next = new Date(targetYear, normalizedMonth, clampedDay);
  return getLocalTodayDateStr(next);
}

export function advanceReminderToNextOccurrence(
  reminder: Reminder,
  nowMs = Date.now()
): Reminder {
  if (reminder.repeat === "once") {
    return {
      ...reminder,
      isCompleted: true,
      enabled: false,
      snoozedUntil: undefined,
    };
  }

  let nextDate = computeNextOccurrenceDate(reminder.date, reminder.repeat);
  let safety = 0;
  // Advance past stale overdue occurrences if multiple cycles elapsed, keeping next upcoming one
  while (
    safety < 366 &&
    getReminderTargetTimestamp({ date: nextDate, time: reminder.time }) <= nowMs - 60_000
  ) {
    nextDate = computeNextOccurrenceDate(nextDate, reminder.repeat);
    safety += 1;
  }

  return {
    ...reminder,
    date: nextDate,
    isCompleted: false,
    enabled: true,
    snoozedUntil: undefined,
    lastNotifiedKey: undefined,
  };
}

/**
 * Returns a unique key when the reminder should trigger right now (notification + alert banner),
 * or null if not due yet or already notified for this occurrence/snooze.
 */
export function getActiveDueReminderKey(
  reminder: Reminder,
  nowMs = Date.now()
): string | null {
  if (!reminder.enabled || reminder.isCompleted) return null;

  if (reminder.snoozedUntil && Number.isFinite(reminder.snoozedUntil)) {
    if (nowMs < reminder.snoozedUntil) {
      return null;
    }
    const snoozeKey = `snooze:${reminder.snoozedUntil}`;
    return reminder.lastNotifiedKey === snoozeKey ? null : snoozeKey;
  }

  const targetMs = getReminderTargetTimestamp(reminder);
  if (nowMs < targetMs) return null;

  const occurrenceKey = `${reminder.date}T${reminder.time}`;
  return reminder.lastNotifiedKey === occurrenceKey ? null : occurrenceKey;
}

export function isReminderOverdue(reminder: Reminder, nowMs = Date.now()): boolean {
  if (!reminder.enabled || reminder.isCompleted) return false;
  if (reminder.snoozedUntil && nowMs < reminder.snoozedUntil) return false;
  return nowMs >= getReminderTargetTimestamp(reminder);
}

export function sortReminders(reminders: Reminder[], nowMs = Date.now()): Reminder[] {
  return [...reminders].sort((a, b) => {
    const aDone = a.isCompleted ? 1 : 0;
    const bDone = b.isCompleted ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;

    const aEnabled = a.enabled ? 0 : 1;
    const bEnabled = b.enabled ? 0 : 1;
    if (aEnabled !== bEnabled) return aEnabled - bEnabled;

    const aDue = isReminderOverdue(a, nowMs) ? 0 : 1;
    const bDue = isReminderOverdue(b, nowMs) ? 0 : 1;
    if (aDue !== bDue) return aDue - bDue;

    return getReminderTargetTimestamp(a) - getReminderTargetTimestamp(b);
  });
}

export function getRepeatLabel(repeat: ReminderRepeat): string {
  switch (repeat) {
    case "daily":
      return "Todo dia";
    case "weekly":
      return "Toda semana";
    case "monthly":
      return "De mês em mês";
    default:
      return "Apenas uma vez";
  }
}

export function getReminderTypeLabel(type: ReminderType): string {
  return type === "collection" ? "Cobrança" : "Pagamento";
}

export function formatReminderDateTime(dateStr: string, timeStr: string): string {
  const [y, m, d] = (dateStr || "").split("-");
  if (!y || !m || !d) return `${dateStr} · ${timeStr}`;
  return `${d}/${m}/${y} · ${timeStr || "09:00"}`;
}

export function formatReminderShortDate(dateStr: string, timeStr: string): string {
  const [y, m, d] = (dateStr || "").split("-");
  if (!y || !m || !d) return `${dateStr} ${timeStr}`;
  return `${d}/${m} · ${timeStr || "09:00"}`;
}

export type BrowserNotificationStatus = "granted" | "denied" | "default" | "unsupported";

export function getNotificationPermissionStatus(): BrowserNotificationStatus {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return "unsupported";
  }
  return Notification.permission;
}

export async function requestReminderNotificationPermission(): Promise<BrowserNotificationStatus> {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return "unsupported";
  }
  if (Notification.permission === "granted" || Notification.permission === "denied") {
    return Notification.permission;
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission || "default";
  }
}

export async function dispatchSystemReminderNotification(reminder: Reminder): Promise<boolean> {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return false;
  }
  if (Notification.permission !== "granted") {
    return false;
  }

  const typeLabel = reminder.type === "collection" ? "Cobrança" : "Pagamento";
  const title = `${typeLabel}: ${reminder.title}`;
  const parts: string[] = [];
  if (reminder.amount > 0) {
    parts.push(
      `Valor: R$ ${reminder.amount.toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`
    );
  }
  if (reminder.description) {
    parts.push(reminder.description);
  }
  parts.push(`${formatReminderShortDate(reminder.date, reminder.time)} (${getRepeatLabel(reminder.repeat)})`);

  const body = parts.join(" · ");
  const tag = `smartfin-reminder-${reminder.id}`;

  try {
    if ("serviceWorker" in navigator) {
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
      ]);
      if (registration && typeof registration.showNotification === "function") {
        await registration.showNotification(title, {
          body,
          icon: "/pwa-192x192.png",
          badge: "/favicon.png",
          tag,
          renotify: true,
          data: { reminderId: reminder.id, url: "/" },
        } as NotificationOptions);
        return true;
      }
    }
  } catch {
    // fallback to Notification constructor
  }

  try {
    new Notification(title, {
      body,
      icon: "/pwa-192x192.png",
      tag,
    });
    return true;
  } catch {
    return false;
  }
}
