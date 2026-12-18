import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from "firebase/auth";
import firebaseConfig from "../../firebase-applet-config.json";
import { Reminder } from "../types";
import { getReminderTypeLabel, getRepeatLabel } from "../utils/reminderUtils";

export const GOOGLE_CALENDAR_SCOPES = [
  "https://www.googleapis.com/auth/calendar.events.owned",
];

const CALENDAR_API_BASE = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
GOOGLE_CALENDAR_SCOPES.forEach((scope) => provider.addScope(scope));

let isSigningIn = false;
// Access token is strictly kept in memory (never stored in localStorage/sessionStorage).
let cachedAccessToken: string | null = null;

export class CalendarAuthError extends Error {
  constructor(message = "Sessão do Google Calendar expirada. Conecte novamente.") {
    super(message);
    this.name = "CalendarAuthError";
  }
}

export class CalendarApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "CalendarApiError";
    this.status = status;
  }
}

export function initGoogleCalendarAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function connectGoogleCalendar(): Promise<{
  user: User;
  accessToken: string;
}> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Não foi possível obter a autorização de acesso ao Google Calendar.");
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function disconnectGoogleCalendar(): Promise<void> {
  try {
    await auth.signOut();
  } finally {
    cachedAccessToken = null;
  }
}

export function getGoogleCalendarAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearGoogleCalendarToken(): void {
  cachedAccessToken = null;
}

export function getGoogleCalendarUser(): User | null {
  return cachedAccessToken ? auth.currentUser : null;
}

function getLocalTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo";
  } catch {
    return "America/Sao_Paulo";
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatLocalDateTimeIso(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(
    d.getHours()
  )}:${pad2(d.getMinutes())}:00`;
}

export function buildCalendarEventPayload(
  reminder: Reminder,
  minutesBefore = reminder.googleCalendarMinutesBefore ?? 0
) {
  const [yStr, mStr, dStr] = (reminder.date || "").split("-");
  const [hhStr, mmStr] = (reminder.time || "09:00").split(":");
  const year = parseInt(yStr, 10) || new Date().getFullYear();
  const month = parseInt(mStr, 10) || new Date().getMonth() + 1;
  const day = parseInt(dStr, 10) || new Date().getDate();
  const hour = Number.isFinite(parseInt(hhStr, 10)) ? parseInt(hhStr, 10) : 9;
  const minute = Number.isFinite(parseInt(mmStr, 10)) ? parseInt(mmStr, 10) : 0;

  const startDate = new Date(year, month - 1, day, hour, minute, 0, 0);
  const endDate = new Date(startDate.getTime() + 30 * 60 * 1000);
  const timeZone = getLocalTimeZone();

  const typeLabel = getReminderTypeLabel(reminder.type);
  const amountFormatted =
    reminder.amount > 0
      ? `R$ ${reminder.amount.toLocaleString("pt-BR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`
      : "";

  const summary = amountFormatted
    ? `${typeLabel}: ${reminder.title} (${amountFormatted})`
    : `${typeLabel}: ${reminder.title}`;

  const descLines: string[] = [
    `Tipo: ${typeLabel}`,
    ...(amountFormatted ? [`Valor: ${amountFormatted}`] : []),
    `Frequência: ${getRepeatLabel(reminder.repeat)}`,
  ];
  if (reminder.description) {
    descLines.push("", reminder.description);
  }
  descLines.push("", "Sincronizado pelo SmartFinancer");

  const safeMinutes = Math.max(0, Math.min(40320, Math.round(minutesBefore)));

  const payload: Record<string, unknown> = {
    summary,
    description: descLines.join("\n"),
    start: {
      dateTime: formatLocalDateTimeIso(startDate),
      timeZone,
    },
    end: {
      dateTime: formatLocalDateTimeIso(endDate),
      timeZone,
    },
    reminders: {
      useDefault: false,
      overrides: [{ method: "popup", minutes: safeMinutes }],
    },
    colorId: reminder.type === "collection" ? "10" : "11",
    extendedProperties: {
      private: {
        smartfinReminderId: reminder.id,
      },
    },
  };

  if (reminder.repeat === "daily") {
    payload.recurrence = ["RRULE:FREQ=DAILY"];
  } else if (reminder.repeat === "weekly") {
    payload.recurrence = ["RRULE:FREQ=WEEKLY"];
  } else if (reminder.repeat === "monthly") {
    payload.recurrence = ["RRULE:FREQ=MONTHLY"];
  }

  return payload;
}

export interface CalendarSyncResult {
  eventId: string;
  htmlLink?: string;
  syncedAt: string;
  minutesBefore: number;
}

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const data = await res.json();
    return data?.error?.message || `Erro HTTP ${res.status}`;
  } catch {
    return `Erro HTTP ${res.status}`;
  }
}

export async function createCalendarEvent(
  reminder: Reminder,
  accessToken: string,
  minutesBefore = reminder.googleCalendarMinutesBefore ?? 0
): Promise<CalendarSyncResult> {
  const safeMinutes = Math.max(0, Math.min(40320, Math.round(minutesBefore)));
  const res = await fetch(CALENDAR_API_BASE, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(buildCalendarEventPayload(reminder, safeMinutes)),
  });

  if (res.status === 401) {
    clearGoogleCalendarToken();
    throw new CalendarAuthError();
  }
  if (!res.ok) {
    const msg = await parseErrorMessage(res);
    throw new CalendarApiError(`Não foi possível criar o evento no Google Calendar: ${msg}`, res.status);
  }

  const data = await res.json();
  return {
    eventId: String(data.id),
    htmlLink: typeof data.htmlLink === "string" ? data.htmlLink : undefined,
    syncedAt: new Date().toISOString(),
    minutesBefore: safeMinutes,
  };
}

export async function updateCalendarEvent(
  eventId: string,
  reminder: Reminder,
  accessToken: string,
  minutesBefore = reminder.googleCalendarMinutesBefore ?? 0
): Promise<CalendarSyncResult> {
  const safeMinutes = Math.max(0, Math.min(40320, Math.round(minutesBefore)));
  const res = await fetch(`${CALENDAR_API_BASE}/${encodeURIComponent(eventId)}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(buildCalendarEventPayload(reminder, safeMinutes)),
  });

  if (res.status === 401) {
    clearGoogleCalendarToken();
    throw new CalendarAuthError();
  }
  if (res.status === 404 || res.status === 410) {
    return createCalendarEvent(reminder, accessToken, safeMinutes);
  }
  if (!res.ok) {
    const msg = await parseErrorMessage(res);
    throw new CalendarApiError(
      `Não foi possível atualizar o evento no Google Calendar: ${msg}`,
      res.status
    );
  }

  const data = await res.json();
  return {
    eventId: String(data.id || eventId),
    htmlLink: typeof data.htmlLink === "string" ? data.htmlLink : undefined,
    syncedAt: new Date().toISOString(),
    minutesBefore: safeMinutes,
  };
}

export async function deleteCalendarEvent(
  eventId: string,
  accessToken: string
): Promise<void> {
  const res = await fetch(`${CALENDAR_API_BASE}/${encodeURIComponent(eventId)}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401) {
    clearGoogleCalendarToken();
    throw new CalendarAuthError();
  }
  if (res.status === 404 || res.status === 410) {
    return;
  }
  if (!res.ok) {
    const msg = await parseErrorMessage(res);
    throw new CalendarApiError(
      `Não foi possível remover o evento do Google Calendar: ${msg}`,
      res.status
    );
  }
}

export function getMinutesBeforeLabel(minutes?: number): string {
  const val = minutes ?? 0;
  if (val === 0) return "No horário exato";
  if (val < 60) return `${val} min antes`;
  if (val === 60) return "1 hora antes";
  if (val < 1440) return `${Math.round(val / 60)}h antes`;
  if (val === 1440) return "1 dia antes";
  return `${Math.round(val / 1440)} dias antes`;
}
