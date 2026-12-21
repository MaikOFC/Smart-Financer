import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Bell,
  BellOff,
  BellRing,
  Calendar,
  CalendarCheck2,
  CalendarPlus,
  CalendarX2,
  Check,
  Clock,
  Edit3,
  ExternalLink,
  Loader2,
  LogOut,
  Plus,
  Repeat,
  Trash2,
  X,
  ArrowUpRight,
  ArrowDownLeft,
  AlertCircle,
  Pause,
  Play,
  ArrowLeft,
} from "lucide-react";
import { User } from "firebase/auth";
import { Reminder, ReminderRepeat, ReminderType } from "../types";
import { useModalBackHandler } from "../hooks/useBackNavigation";
import GoogleSignInButton from "./GoogleSignInButton";
import {
  CalendarAuthError,
  connectGoogleCalendar,
  createCalendarEvent,
  deleteCalendarEvent,
  disconnectGoogleCalendar,
  getGoogleCalendarAccessToken,
  getMinutesBeforeLabel,
  initGoogleCalendarAuth,
  updateCalendarEvent,
} from "../services/googleCalendarService";
import {
  BrowserNotificationStatus,
  advanceReminderToNextOccurrence,
  dispatchSystemReminderNotification,
  formatReminderDateTime,
  getDefaultReminderTimeStr,
  getLocalTodayDateStr,
  getNotificationPermissionStatus,
  getReminderTypeLabel,
  getRepeatLabel,
  isReminderOverdue,
  isRunningInIframe,
  playReminderChime,
  requestReminderNotificationPermission,
  sortReminders,
} from "../utils/reminderUtils";

interface RemindersModalProps {
  isOpen: boolean;
  onClose: () => void;
  reminders: Reminder[];
  onSaveReminders: (next: Reminder[]) => void;
  initialMode?: "list" | "create";
  onTriggerTestAlert?: (testReminder: Reminder) => void;
}

const REPEAT_OPTIONS: { value: ReminderRepeat; label: string; short: string }[] = [
  { value: "once", label: "Apenas uma vez", short: "Uma vez" },
  { value: "daily", label: "Todo dia", short: "Diário" },
  { value: "weekly", label: "Toda semana", short: "Semanal" },
  { value: "monthly", label: "De mês em mês", short: "Mensal" },
];

const CALENDAR_ALERT_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: "No horário exato" },
  { value: 10, label: "10 min antes" },
  { value: 30, label: "30 min antes" },
  { value: 60, label: "1 hora antes" },
  { value: 1440, label: "1 dia antes" },
];

type PendingCalendarConfirm =
  | {
      kind: "update";
      updatedReminder: Reminder;
      minutesBefore: number;
    }
  | {
      kind: "delete";
      reminder: Reminder;
    }
  | {
      kind: "unlink";
      reminder: Reminder;
    };

export default function RemindersModal({
  isOpen,
  onClose,
  reminders,
  onSaveReminders,
  initialMode = "list",
  onTriggerTestAlert,
}: RemindersModalProps) {
  useModalBackHandler(isOpen, onClose, "reminders_modal");

  const [view, setView] = useState<"list" | "form">(initialMode === "create" ? "form" : "list");
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form fields
  const [type, setType] = useState<ReminderType>("payment");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [amountStr, setAmountStr] = useState("");
  const [date, setDate] = useState(getLocalTodayDateStr());
  const [time, setTime] = useState(getDefaultReminderTimeStr());
  const [repeat, setRepeat] = useState<ReminderRepeat>("monthly");
  const [syncToCalendar, setSyncToCalendar] = useState(false);
  const [calendarMinutesBefore, setCalendarMinutesBefore] = useState<number>(0);
  const [formError, setFormError] = useState<string | null>(null);

  // Google Calendar auth & sync state (token is strictly cached in memory inside googleCalendarService)
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [isGoogleConnected, setIsGoogleConnected] = useState(false);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [syncingKey, setSyncingKey] = useState<string | null>(null);
  const [calendarNotice, setCalendarNotice] = useState<{
    text: string;
    tone: "success" | "warning" | "error";
  } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingCalendarConfirm | null>(null);

  // Notification permission state
  const [notifStatus, setNotifStatus] = useState<BrowserNotificationStatus>(() =>
    getNotificationPermissionStatus()
  );
  const [testNotice, setTestNotice] = useState<{ text: string; tone: "success" | "warning" } | null>(null);
  const inIframe = useMemo(() => isRunningInIframe(), []);

  useEffect(() => {
    const unsubscribe = initGoogleCalendarAuth(
      (signedInUser) => {
        setGoogleUser(signedInUser);
        setIsGoogleConnected(true);
      },
      () => {
        setGoogleUser(null);
        setIsGoogleConnected(false);
      }
    );
    return unsubscribe;
  }, []);

  const showCalendarNotice = (
    text: string,
    tone: "success" | "warning" | "error" = "success",
    durationMs = 5500
  ) => {
    setCalendarNotice({ text, tone });
    if (durationMs > 0) {
      window.setTimeout(() => {
        setCalendarNotice((curr) => (curr?.text === text ? null : curr));
      }, durationMs);
    }
  };

  const resetForm = (autoEnableCalendar = isGoogleConnected) => {
    setEditingId(null);
    setType("payment");
    setTitle("");
    setDescription("");
    setAmountStr("");
    setDate(getLocalTodayDateStr());
    setTime(getDefaultReminderTimeStr());
    setRepeat("monthly");
    setSyncToCalendar(autoEnableCalendar);
    setCalendarMinutesBefore(0);
    setFormError(null);
  };

  useEffect(() => {
    if (isOpen) {
      setNotifStatus(getNotificationPermissionStatus());
      setTestNotice(null);
      setPendingConfirm(null);
      const hasToken = Boolean(getGoogleCalendarAccessToken());
      setIsGoogleConnected(hasToken);
      if (!hasToken) {
        setGoogleUser(null);
      }
      if (initialMode === "create") {
        resetForm(hasToken);
        setView("form");
      } else {
        setView("list");
      }
    }
  }, [isOpen, initialMode]);

  const sortedReminders = useMemo(() => sortReminders(reminders), [reminders]);
  const activeReminders = useMemo(
    () => sortedReminders.filter((r) => !r.isCompleted),
    [sortedReminders]
  );
  const completedReminders = useMemo(
    () => sortedReminders.filter((r) => r.isCompleted),
    [sortedReminders]
  );
  const unsyncedActiveReminders = useMemo(
    () => activeReminders.filter((r) => r.enabled && !r.googleCalendarEventId),
    [activeReminders]
  );

  const handleConnectGoogle = async (): Promise<string | null> => {
    setIsConnectingGoogle(true);
    setCalendarNotice(null);
    try {
      const result = await connectGoogleCalendar();
      setGoogleUser(result.user);
      setIsGoogleConnected(true);
      setSyncToCalendar(true);
      showCalendarNotice(
        `Conectado ao Google Calendar (${result.user.email || "conta Google"}).`,
        "success"
      );
      return result.accessToken;
    } catch (err: any) {
      const code = err?.code || "";
      const currentHost =
        typeof window !== "undefined" ? window.location.hostname : "este domínio";
      if (code === "auth/unauthorized-domain") {
        showCalendarNotice(
          `Domínio não autorizado (${currentHost}). No Firebase Console, acesse Authentication → Settings → Authorized domains e adicione "${currentHost}".`,
          "error",
          0
        );
      } else if (code === "auth/popup-blocked") {
        showCalendarNotice(
          "Pop-up bloqueado pelo navegador. Libere pop-ups para este site e tente novamente.",
          "warning"
        );
      } else if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        showCalendarNotice("Conexão com o Google Calendar cancelada.", "warning");
      } else if (code === "auth/operation-not-allowed") {
        showCalendarNotice(
          "O login com Google não está ativado no Firebase Console (Authentication → Sign-in method).",
          "error",
          0
        );
      } else {
        showCalendarNotice(
          err?.message || "Não foi possível conectar ao Google Calendar. Tente novamente.",
          "error"
        );
      }
      return null;
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    await disconnectGoogleCalendar();
    setGoogleUser(null);
    setIsGoogleConnected(false);
    setSyncToCalendar(false);
    showCalendarNotice("Google Calendar desconectado neste dispositivo.", "warning");
  };

  const handleCalendarError = (err: unknown) => {
    if (err instanceof CalendarAuthError) {
      setGoogleUser(null);
      setIsGoogleConnected(false);
      showCalendarNotice(
        "Sua sessão do Google expirou. Conecte novamente para sincronizar.",
        "warning"
      );
      return;
    }
    const msg = err instanceof Error ? err.message : "Erro ao comunicar com o Google Calendar.";
    showCalendarNotice(msg, "error");
  };

  const handleSyncSingleReminder = async (rem: Reminder) => {
    let token = getGoogleCalendarAccessToken();
    if (!token) {
      token = await handleConnectGoogle();
      if (!token) return;
    }

    setSyncingKey(rem.id);
    try {
      const minutes = rem.googleCalendarMinutesBefore ?? 0;
      const syncResult = await createCalendarEvent(rem, token, minutes);
      const next = reminders.map((item) =>
        item.id === rem.id
          ? {
              ...item,
              googleCalendarEventId: syncResult.eventId,
              googleCalendarLink: syncResult.htmlLink,
              googleCalendarSyncedAt: syncResult.syncedAt,
              googleCalendarMinutesBefore: syncResult.minutesBefore,
            }
          : item
      );
      onSaveReminders(next);
      showCalendarNotice(
        `Evento criado no Google Calendar com alerta (${getMinutesBeforeLabel(
          syncResult.minutesBefore
        ).toLowerCase()}).`,
        "success"
      );
    } catch (err) {
      handleCalendarError(err);
    } finally {
      setSyncingKey(null);
    }
  };

  const handleSyncAllPending = async () => {
    if (unsyncedActiveReminders.length === 0) return;
    let token = getGoogleCalendarAccessToken();
    if (!token) {
      token = await handleConnectGoogle();
      if (!token) return;
    }

    setSyncingKey("__all__");
    try {
      const updatedMap = new Map<string, Reminder>();
      let syncedCount = 0;

      for (const rem of unsyncedActiveReminders) {
        const minutes = rem.googleCalendarMinutesBefore ?? 0;
        const syncResult = await createCalendarEvent(rem, token, minutes);
        updatedMap.set(rem.id, {
          ...rem,
          googleCalendarEventId: syncResult.eventId,
          googleCalendarLink: syncResult.htmlLink,
          googleCalendarSyncedAt: syncResult.syncedAt,
          googleCalendarMinutesBefore: syncResult.minutesBefore,
        });
        syncedCount += 1;
      }

      if (syncedCount > 0) {
        onSaveReminders(reminders.map((r) => updatedMap.get(r.id) || r));
        showCalendarNotice(
          `${syncedCount} lembrete${syncedCount === 1 ? "" : "s"} enviado${
            syncedCount === 1 ? "" : "s"
          } ao Google Calendar com notificação configurada.`,
          "success"
        );
      }
    } catch (err) {
      handleCalendarError(err);
    } finally {
      setSyncingKey(null);
    }
  };

  const handleRequestNotifications = async () => {
    const status = await requestReminderNotificationPermission();
    setNotifStatus(status);
    if (status === "granted") {
      setTestNotice({
        text: inIframe
          ? "Permissão concedida! Para notificações fora da aba no sistema, abra o app em uma guia própria."
          : "Notificações ativadas neste dispositivo.",
        tone: "success",
      });
      setTimeout(() => setTestNotice(null), 5000);
    } else if (status === "denied") {
      setTestNotice({
        text: "Permissão negada no navegador. Libere no ícone ao lado da barra de endereço.",
        tone: "warning",
      });
      setTimeout(() => setTestNotice(null), 5000);
    }
  };

  const handleTestNotification = async () => {
    let status = getNotificationPermissionStatus();
    if (status === "default") {
      status = await requestReminderNotificationPermission();
      setNotifStatus(status);
    }

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");

    const testReminder: Reminder = {
      id: "test-notification",
      title: "Notificação de teste ativa",
      description: "Seus lembretes de pagamento e cobrança aparecerão assim.",
      type: "payment",
      amount: 0,
      date: getLocalTodayDateStr(now),
      time: `${hh}:${mm}`,
      repeat: "once",
      enabled: true,
      createdAt: now.toISOString(),
    };

    // Sempre dispara alerta visual na tela + aviso sonoro
    playReminderChime();
    onTriggerTestAlert?.(testReminder);

    if (status !== "granted") {
      setTestNotice({
        text: "Alerta exibido na tela! Para pop-up externo do sistema, permita notificações no navegador.",
        tone: "warning",
      });
      setTimeout(() => setTestNotice(null), 5000);
      return;
    }

    const res = await dispatchSystemReminderNotification(testReminder);
    if (res.delivered) {
      const channelLabel = res.channel === "service-worker" ? "via PWA / Service Worker" : "via navegador";
      setTestNotice({
        text: inIframe
          ? `Alerta exibido na tela e disparado (${channelLabel}). No preview incorporado, o navegador costuma ocultar o pop-up do sistema — abra em uma aba própria para vê-lo fora do app.`
          : `Alerta exibido na tela e notificação do sistema disparada (${channelLabel}). Se não apareceu na barra, verifique "Não perturbe" e permissões do app/navegador no Windows ou Android.`,
        tone: "success",
      });
    } else if (res.reason === "iframe-blocked") {
      setTestNotice({
        text: "Alerta exibido na tela! O pop-up externo foi bloqueado porque você está dentro da janela de preview. Abra o app em uma aba própria para receber fora da tela.",
        tone: "warning",
      });
    } else {
      setTestNotice({
        text: `Alerta exibido na tela, mas o navegador/sistema bloqueou o pop-up externo.${res.detail ? ` (${res.detail})` : ""}`,
        tone: "warning",
      });
    }
    setTimeout(() => setTestNotice(null), 7000);
  };

  const openCreateForm = () => {
    resetForm();
    setView("form");
  };

  const openEditForm = (reminder: Reminder) => {
    setEditingId(reminder.id);
    setType(reminder.type);
    setTitle(reminder.title);
    setDescription(reminder.description || "");
    setAmountStr(reminder.amount > 0 ? String(reminder.amount) : "");
    setDate(reminder.date);
    setTime(reminder.time);
    setRepeat(reminder.repeat);
    setSyncToCalendar(Boolean(reminder.googleCalendarEventId));
    setCalendarMinutesBefore(reminder.googleCalendarMinutesBefore ?? 0);
    setFormError(null);
    setView("form");
  };

  const applyUpdateWithCalendar = async (updatedReminder: Reminder, minutesBefore: number) => {
    const token = getGoogleCalendarAccessToken();
    if (!token) {
      const next = reminders.map((r) => (r.id === updatedReminder.id ? updatedReminder : r));
      onSaveReminders(next);
      showCalendarNotice(
        "Lembrete salvo no app. Conecte ao Google Calendar para atualizar o evento.",
        "warning"
      );
      resetForm();
      setView("list");
      return;
    }

    setSyncingKey(updatedReminder.id);
    try {
      const syncResult = updatedReminder.googleCalendarEventId
        ? await updateCalendarEvent(
            updatedReminder.googleCalendarEventId,
            updatedReminder,
            token,
            minutesBefore
          )
        : await createCalendarEvent(updatedReminder, token, minutesBefore);

      const finalReminder: Reminder = {
        ...updatedReminder,
        googleCalendarEventId: syncResult.eventId,
        googleCalendarLink: syncResult.htmlLink,
        googleCalendarSyncedAt: syncResult.syncedAt,
        googleCalendarMinutesBefore: syncResult.minutesBefore,
      };
      onSaveReminders(reminders.map((r) => (r.id === finalReminder.id ? finalReminder : r)));
      showCalendarNotice(
        "Lembrete e evento do Google Calendar atualizados com sucesso.",
        "success"
      );
      resetForm();
      setView("list");
    } catch (err) {
      handleCalendarError(err);
      onSaveReminders(reminders.map((r) => (r.id === updatedReminder.id ? updatedReminder : r)));
      resetForm();
      setView("list");
    } finally {
      setSyncingKey(null);
      setPendingConfirm(null);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError("Informe o nome do lembrete.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setFormError("Selecione uma data válida.");
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(time)) {
      setFormError("Selecione um horário válido.");
      return;
    }

    const parsedAmount = amountStr.trim()
      ? parseFloat(amountStr.replace(",", "."))
      : 0;
    if (isNaN(parsedAmount) || parsedAmount < 0) {
      setFormError("Informe um valor válido em reais.");
      return;
    }

    if (notifStatus === "default") {
      const nextStatus = await requestReminderNotificationPermission();
      setNotifStatus(nextStatus);
    }

    if (editingId) {
      const existing = reminders.find((r) => r.id === editingId);
      const updatedReminder: Reminder = {
        ...(existing || {
          id: editingId,
          createdAt: new Date().toISOString(),
        }),
        type,
        title: cleanTitle,
        description: description.trim() || undefined,
        amount: parsedAmount,
        date,
        time,
        repeat,
        enabled: true,
        isCompleted: false,
        lastNotifiedKey: undefined,
        snoozedUntil: undefined,
        googleCalendarMinutesBefore: calendarMinutesBefore,
      };

      // If this reminder is already linked to Google Calendar, require explicit confirmation before mutating the calendar event
      if (existing?.googleCalendarEventId && syncToCalendar) {
        if (!getGoogleCalendarAccessToken()) {
          onSaveReminders(reminders.map((r) => (r.id === editingId ? updatedReminder : r)));
          showCalendarNotice(
            "Alterações salvas no app. Conecte o Google Calendar para atualizar o evento vinculado.",
            "warning"
          );
          resetForm();
          setView("list");
          return;
        }
        setPendingConfirm({
          kind: "update",
          updatedReminder,
          minutesBefore: calendarMinutesBefore,
        });
        return;
      }

      // If linking a previously unlinked reminder to Google Calendar
      if (!existing?.googleCalendarEventId && syncToCalendar) {
        await applyUpdateWithCalendar(updatedReminder, calendarMinutesBefore);
        return;
      }

      onSaveReminders(reminders.map((r) => (r.id === editingId ? updatedReminder : r)));
      resetForm();
      setView("list");
      return;
    }

    let created: Reminder = {
      id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      title: cleanTitle,
      description: description.trim() || undefined,
      amount: parsedAmount,
      date,
      time,
      repeat,
      enabled: true,
      isCompleted: false,
      googleCalendarMinutesBefore: calendarMinutesBefore,
      createdAt: new Date().toISOString(),
    };

    if (syncToCalendar) {
      let token = getGoogleCalendarAccessToken();
      if (!token) {
        token = await handleConnectGoogle();
      }
      if (token) {
        setSyncingKey(created.id);
        try {
          const syncResult = await createCalendarEvent(created, token, calendarMinutesBefore);
          created = {
            ...created,
            googleCalendarEventId: syncResult.eventId,
            googleCalendarLink: syncResult.htmlLink,
            googleCalendarSyncedAt: syncResult.syncedAt,
            googleCalendarMinutesBefore: syncResult.minutesBefore,
          };
          showCalendarNotice(
            `Lembrete criado e agendado no Google Calendar (${getMinutesBeforeLabel(
              syncResult.minutesBefore
            ).toLowerCase()}).`,
            "success"
          );
        } catch (err) {
          handleCalendarError(err);
        } finally {
          setSyncingKey(null);
        }
      }
    }

    onSaveReminders([created, ...reminders]);
    resetForm();
    setView("list");
  };

  const handleToggleEnabled = (id: string) => {
    onSaveReminders(
      reminders.map((r) =>
        r.id === id
          ? {
              ...r,
              enabled: !r.enabled,
              isCompleted: false,
              snoozedUntil: undefined,
            }
          : r
      )
    );
  };

  const handleCompleteOrAdvance = (id: string) => {
    onSaveReminders(
      reminders.map((r) => (r.id === id ? advanceReminderToNextOccurrence(r) : r))
    );
  };

  const handleReactivate = (id: string) => {
    onSaveReminders(
      reminders.map((r) =>
        r.id === id
          ? {
              ...r,
              isCompleted: false,
              enabled: true,
              lastNotifiedKey: undefined,
              snoozedUntil: undefined,
            }
          : r
      )
    );
  };

  const handleDelete = (id: string) => {
    const target = reminders.find((r) => r.id === id);
    if (target?.googleCalendarEventId) {
      setPendingConfirm({ kind: "delete", reminder: target });
      return;
    }
    onSaveReminders(reminders.filter((r) => r.id !== id));
  };

  const handleConfirmDelete = async (alsoRemoveFromCalendar: boolean) => {
    if (!pendingConfirm || pendingConfirm.kind !== "delete") return;
    const { reminder } = pendingConfirm;

    if (alsoRemoveFromCalendar && reminder.googleCalendarEventId) {
      let token = getGoogleCalendarAccessToken();
      if (!token) {
        token = await handleConnectGoogle();
        if (!token) return;
      }
      setSyncingKey(reminder.id);
      try {
        await deleteCalendarEvent(reminder.googleCalendarEventId, token);
        showCalendarNotice("Lembrete e evento do Google Calendar removidos.", "success");
      } catch (err) {
        handleCalendarError(err);
        setSyncingKey(null);
        return;
      } finally {
        setSyncingKey(null);
      }
    }

    onSaveReminders(reminders.filter((r) => r.id !== reminder.id));
    setPendingConfirm(null);
  };

  const handleConfirmUnlink = async () => {
    if (!pendingConfirm || pendingConfirm.kind !== "unlink") return;
    const { reminder } = pendingConfirm;

    if (reminder.googleCalendarEventId) {
      let token = getGoogleCalendarAccessToken();
      if (!token) {
        token = await handleConnectGoogle();
        if (!token) return;
      }
      setSyncingKey(reminder.id);
      try {
        await deleteCalendarEvent(reminder.googleCalendarEventId, token);
        onSaveReminders(
          reminders.map((r) =>
            r.id === reminder.id
              ? {
                  ...r,
                  googleCalendarEventId: undefined,
                  googleCalendarLink: undefined,
                  googleCalendarSyncedAt: undefined,
                }
              : r
          )
        );
        showCalendarNotice("Evento removido do Google Calendar.", "success");
      } catch (err) {
        handleCalendarError(err);
      } finally {
        setSyncingKey(null);
        setPendingConfirm(null);
      }
    }
  };

  const formatCurrency = (val: number) =>
    val.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <motion.div
            initial={{ y: 36, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 36, opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-xl max-h-[92dvh] bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Drag handle mobile */}
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center">
              <div className="w-10 h-1 rounded-full bg-slate-700" />
            </div>

            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {view === "form" ? (
                  <button
                    type="button"
                    onClick={() => {
                      resetForm();
                      setView("list");
                    }}
                    className="min-w-[44px] min-h-[44px] -ml-2 rounded-2xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                    title="Voltar para lista de lembretes"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                ) : (
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                    <BellRing className="w-5 h-5" />
                  </div>
                )}

                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-bold text-white truncate">
                    {view === "form"
                      ? editingId
                        ? "Editar Lembrete"
                        : "Novo Lembrete"
                      : "Lembretes de Pagamento & Cobrança"}
                  </h2>
                  <p className="text-[11px] text-slate-400 truncate">
                    {view === "form"
                      ? "Defina data, horário, valor e frequência do alerta"
                      : `${activeReminders.length} ativo${activeReminders.length === 1 ? "" : "s"} · Alertas no app e notificações`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {view === "list" && (
                  <button
                    type="button"
                    onClick={openCreateForm}
                    className="min-h-[44px] px-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>Criar</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Fechar"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {view === "list" ? (
                <>
                  {/* Notification Permission Strip */}
                  <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                            notifStatus === "granted"
                              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                              : notifStatus === "denied"
                              ? "bg-rose-500/10 border-rose-500/30 text-rose-400"
                              : "bg-amber-500/10 border-amber-500/30 text-amber-400"
                          }`}
                        >
                          {notifStatus === "denied" ? (
                            <BellOff className="w-4 h-4" />
                          ) : (
                            <Bell className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white">
                            {notifStatus === "granted"
                              ? "Notificações do dispositivo ativas"
                              : notifStatus === "denied"
                              ? "Notificações bloqueadas no navegador"
                              : notifStatus === "unsupported"
                              ? "Alertas ativos dentro do aplicativo"
                              : "Ative notificações de pagamento e cobrança"}
                          </p>
                          <p className="text-[11px] text-slate-400 leading-snug">
                            {notifStatus === "granted"
                              ? "Avisos no navegador, som e alerta interativo na tela ao vencer."
                              : notifStatus === "denied"
                              ? "Libere a permissão no ícone ao lado da barra de endereço. Alertas na tela seguem ativos."
                              : "Receba avisos no horário programado na tela e no dispositivo."}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {notifStatus === "default" && (
                          <button
                            type="button"
                            onClick={handleRequestNotifications}
                            className="min-h-[40px] px-3.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-bold transition-colors cursor-pointer"
                          >
                            Ativar agora
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={handleTestNotification}
                          className="min-h-[40px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Testar alerta
                        </button>
                      </div>
                    </div>

                    {inIframe && (
                      <div className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-xl px-2.5 py-2 leading-snug flex flex-wrap items-center justify-between gap-2">
                        <span>
                          No preview incorporado, navegadores como Brave e Chrome bloqueiam pop-ups externos do Windows.
                        </span>
                        <a
                          href={typeof window !== "undefined" ? window.location.href : "/"}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-amber-200 underline underline-offset-2 hover:text-white shrink-0"
                        >
                          Abrir em aba própria
                        </a>
                      </div>
                    )}
                  </div>

                  {testNotice && (
                    <div
                      className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium ${
                        testNotice.tone === "success"
                          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                          : "bg-amber-500/10 border-amber-500/30 text-amber-200"
                      }`}
                    >
                      {testNotice.text}
                    </div>
                  )}

                  {/* Google Calendar Integration Card */}
                  <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                            isGoogleConnected
                              ? "bg-sky-500/10 border-sky-500/30 text-sky-400"
                              : "bg-slate-800/80 border-slate-700 text-slate-300"
                          }`}
                        >
                          {isGoogleConnected ? (
                            <CalendarCheck2 className="w-4 h-4" />
                          ) : (
                            <Calendar className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white">
                            {isGoogleConnected
                              ? "Google Calendar conectado"
                              : "Vincular ao Google Calendar"}
                          </p>
                          <p className="text-[11px] text-slate-400 leading-snug break-words">
                            {isGoogleConnected
                              ? googleUser?.email || "Eventos e alertas ativos na sua agenda"
                              : "Alertas na data e hora exatas na sua agenda."}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isGoogleConnected ? (
                          <>
                            {unsyncedActiveReminders.length > 0 && (
                              <button
                                type="button"
                                onClick={handleSyncAllPending}
                                disabled={syncingKey !== null}
                                className="min-h-[38px] px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                              >
                                {syncingKey === "__all__" ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <CalendarPlus className="w-3.5 h-3.5" />
                                )}
                                <span>Sincronizar ({unsyncedActiveReminders.length})</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={handleDisconnectGoogle}
                              title="Desconectar Google Calendar"
                              className="min-w-[38px] min-h-[38px] rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <LogOut className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <GoogleSignInButton
                            onClick={handleConnectGoogle}
                            disabled={isConnectingGoogle}
                            compact
                            label={isConnectingGoogle ? "Conectando..." : "Sign in with Google"}
                          />
                        )}
                      </div>
                    </div>

                    {calendarNotice && (
                      <div
                        className={`px-3 py-2 rounded-xl border text-[11px] font-medium ${
                          calendarNotice.tone === "success"
                            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                            : calendarNotice.tone === "error"
                            ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
                            : "bg-amber-500/10 border-amber-500/30 text-amber-200"
                        }`}
                      >
                        {calendarNotice.text}
                      </div>
                    )}
                  </div>

                  {/* Empty state */}
                  {reminders.length === 0 ? (
                    <div className="py-10 px-4 text-center space-y-3.5 bg-slate-950/40 border border-slate-800/80 rounded-3xl">
                      <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-400 flex items-center justify-center mx-auto">
                        <BellRing className="w-6 h-6" />
                      </div>
                      <div className="space-y-1 max-w-xs mx-auto">
                        <h3 className="text-sm font-bold text-white">
                          Nenhum lembrete criado ainda
                        </h3>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          Programe avisos para pagar contas, faturas ou cobrar valores a receber no dia e horário exatos.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={openCreateForm}
                        className="min-h-[44px] px-5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer shadow-md"
                      >
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                        Criar primeiro lembrete
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Active reminders */}
                      {activeReminders.length > 0 && (
                        <div className="space-y-2.5">
                          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                            Programados ({activeReminders.length})
                          </h3>
                          <div className="space-y-2.5">
                            {activeReminders.map((rem) => {
                              const overdue = isReminderOverdue(rem);
                              const isCollection = rem.type === "collection";
                              return (
                                <div
                                  key={rem.id}
                                  className={`p-4 rounded-2xl border transition-colors ${
                                    !rem.enabled
                                      ? "bg-slate-950/35 border-slate-800/70 opacity-70"
                                      : overdue
                                      ? "bg-amber-500/10 border-amber-500/40"
                                      : "bg-slate-950/70 border-slate-800 hover:border-slate-700"
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-start gap-3 min-w-0">
                                      <div
                                        className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${
                                          isCollection
                                            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                                            : "bg-rose-500/10 border-rose-500/30 text-rose-400"
                                        }`}
                                      >
                                        {isCollection ? (
                                          <ArrowDownLeft className="w-4 h-4" />
                                        ) : (
                                          <ArrowUpRight className="w-4 h-4" />
                                        )}
                                      </div>
                                      <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold">
                                          <span
                                            className={
                                              isCollection ? "text-emerald-400" : "text-rose-400"
                                            }
                                          >
                                            {getReminderTypeLabel(rem.type)}
                                          </span>
                                          <span className="text-slate-600">·</span>
                                          <span className="text-slate-400">
                                            {getRepeatLabel(rem.repeat)}
                                          </span>
                                          {overdue && (
                                            <>
                                              <span className="text-slate-600">·</span>
                                              <span className="text-amber-400 font-bold">
                                                No horário / Atrasado
                                              </span>
                                            </>
                                          )}
                                          {!rem.enabled && (
                                            <>
                                              <span className="text-slate-600">·</span>
                                              <span className="text-slate-500">Pausado</span>
                                            </>
                                          )}
                                        </div>

                                        <h4 className="text-sm font-bold text-white leading-snug break-words">
                                          {rem.title}
                                        </h4>

                                        {rem.description && (
                                          <p className="text-xs text-slate-400 leading-relaxed break-words">
                                            {rem.description}
                                          </p>
                                        )}

                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs text-slate-300 font-mono tabular-nums">
                                          <span className="inline-flex items-center gap-1.5">
                                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                            {formatReminderDateTime(rem.date, rem.time)}
                                          </span>
                                          {rem.googleCalendarEventId && (
                                            <span className="inline-flex items-center gap-1 font-sans text-[11px] font-semibold text-sky-400">
                                              <CalendarCheck2 className="w-3.5 h-3.5" />
                                              <span>
                                                Agenda · {getMinutesBeforeLabel(rem.googleCalendarMinutesBefore)}
                                              </span>
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    {rem.amount > 0 && (
                                      <div className="text-right shrink-0">
                                        <span
                                          className={`text-sm font-black font-mono tabular-nums ${
                                            isCollection ? "text-emerald-400" : "text-white"
                                          }`}
                                        >
                                          R$ {formatCurrency(rem.amount)}
                                        </span>
                                      </div>
                                    )}
                                  </div>

                                  {/* Actions row */}
                                  <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleCompleteOrAdvance(rem.id)}
                                      className="min-h-[40px] px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                    >
                                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                      <span>
                                        {rem.repeat === "once"
                                          ? "Concluir"
                                          : "Concluir e avançar"}
                                      </span>
                                    </button>

                                    <div className="flex items-center gap-1 flex-wrap">
                                      {rem.googleCalendarEventId ? (
                                        <>
                                          {rem.googleCalendarLink && (
                                            <a
                                              href={rem.googleCalendarLink}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-sky-400 hover:text-sky-300 hover:bg-sky-500/10 transition-colors"
                                              title="Abrir no Google Calendar"
                                            >
                                              <ExternalLink className="w-4 h-4" />
                                            </a>
                                          )}
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setPendingConfirm({ kind: "unlink", reminder: rem })
                                            }
                                            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-amber-300 hover:bg-amber-500/10 transition-colors cursor-pointer"
                                            title="Remover do Google Calendar"
                                          >
                                            <CalendarX2 className="w-4 h-4" />
                                          </button>
                                        </>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => handleSyncSingleReminder(rem)}
                                          disabled={syncingKey !== null}
                                          className="min-h-[40px] px-2.5 rounded-xl flex items-center gap-1.5 text-[11px] font-bold text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/25 transition-colors cursor-pointer disabled:opacity-60"
                                          title="Adicionar ao Google Calendar com notificação"
                                        >
                                          {syncingKey === rem.id ? (
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                          ) : (
                                            <CalendarPlus className="w-3.5 h-3.5" />
                                          )}
                                          <span className="hidden sm:inline">Agenda</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => handleToggleEnabled(rem.id)}
                                        className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                                        title={rem.enabled ? "Pausar lembrete" : "Reativar lembrete"}
                                      >
                                        {rem.enabled ? (
                                          <Pause className="w-4 h-4" />
                                        ) : (
                                          <Play className="w-4 h-4" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openEditForm(rem)}
                                        className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                                        title="Editar lembrete"
                                      >
                                        <Edit3 className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDelete(rem.id)}
                                        className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                        title="Excluir lembrete"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Completed reminders */}
                      {completedReminders.length > 0 && (
                        <div className="space-y-2 pt-2">
                          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-1">
                            Concluídos ({completedReminders.length})
                          </h3>
                          <div className="space-y-2">
                            {completedReminders.map((rem) => (
                              <div
                                key={rem.id}
                                className="p-3.5 rounded-2xl bg-slate-950/35 border border-slate-800/70 flex items-center justify-between gap-3 opacity-75"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-slate-300 line-through truncate">
                                    {rem.title}
                                  </p>
                                  <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                                    {getReminderTypeLabel(rem.type)} · {formatReminderDateTime(rem.date, rem.time)}
                                    {rem.amount > 0 ? ` · R$ ${formatCurrency(rem.amount)}` : ""}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleReactivate(rem.id)}
                                    className="min-h-[40px] px-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                                  >
                                    Reativar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(rem.id)}
                                    className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                    title="Excluir"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                /* CREATE / EDIT FORM */
                <form onSubmit={handleSubmitForm} className="space-y-4">
                  {formError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {/* Tipo: Pagamento ou Cobrança */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300 block">
                      Tipo de lembrete
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setType("payment")}
                        className={`min-h-[46px] px-3.5 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                          type === "payment"
                            ? "bg-rose-500/15 border-rose-500/50 text-rose-300 shadow-sm"
                            : "bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white"
                        }`}
                      >
                        <ArrowUpRight className="w-4 h-4" />
                        <span>Pagamento</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setType("collection")}
                        className={`min-h-[46px] px-3.5 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                          type === "collection"
                            ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-300 shadow-sm"
                            : "bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white"
                        }`}
                      >
                        <ArrowDownLeft className="w-4 h-4" />
                        <span>Cobrança</span>
                      </button>
                    </div>
                  </div>

                  {/* Nome do lembrete */}
                  <div className="space-y-1.5">
                    <label htmlFor="rem-title" className="text-xs font-bold text-slate-300 block">
                      Nome do lembrete
                    </label>
                    <input
                      id="rem-title"
                      type="text"
                      required
                      maxLength={120}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={
                        type === "collection"
                          ? "Ex.: Cobrar parcela do João, Receber freela..."
                          : "Ex.: Fatura Nubank, Aluguel, Internet..."
                      }
                      className="w-full min-h-[46px] bg-slate-950 border border-slate-800 rounded-2xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  {/* Descrição */}
                  <div className="space-y-1.5">
                    <label htmlFor="rem-desc" className="text-xs font-bold text-slate-300 block">
                      Descrição <span className="text-slate-500 font-normal">(opcional)</span>
                    </label>
                    <textarea
                      id="rem-desc"
                      rows={2}
                      maxLength={300}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Ex.: Enviar chave Pix ou pagar boleto antes das 18h"
                      className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500 resize-none"
                    />
                  </div>

                  {/* Valor */}
                  <div className="space-y-1.5">
                    <label htmlFor="rem-amount" className="text-xs font-bold text-slate-300 block">
                      Valor (R$) <span className="text-slate-500 font-normal">(opcional)</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-slate-400">
                        R$
                      </span>
                      <input
                        id="rem-amount"
                        type="number"
                        step="0.01"
                        min="0"
                        inputMode="decimal"
                        value={amountStr}
                        onChange={(e) => setAmountStr(e.target.value)}
                        placeholder="0,00"
                        className="w-full min-h-[46px] bg-slate-950 border border-slate-800 rounded-2xl pl-10 pr-3.5 py-2.5 text-sm font-mono font-bold tabular-nums text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  {/* Data e Horário */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label htmlFor="rem-date" className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-amber-400" />
                        <span>Data</span>
                      </label>
                      <input
                        id="rem-date"
                        type="date"
                        required
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="w-full min-h-[46px] bg-slate-950 border border-slate-800 rounded-2xl px-3 py-2.5 text-sm font-mono text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="rem-time" className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-400" />
                        <span>Horário</span>
                      </label>
                      <input
                        id="rem-time"
                        type="time"
                        required
                        value={time}
                        onChange={(e) => setTime(e.target.value)}
                        className="w-full min-h-[46px] bg-slate-950 border border-slate-800 rounded-2xl px-3 py-2.5 text-sm font-mono text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  {/* Repetição */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                      <Repeat className="w-3.5 h-3.5 text-amber-400" />
                      <span>Frequência do lembrete</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {REPEAT_OPTIONS.map((opt) => {
                        const selected = repeat === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setRepeat(opt.value)}
                            className={`min-h-[44px] px-3 py-2 rounded-2xl border text-xs font-bold text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                              selected
                                ? "bg-amber-500/15 border-amber-500/50 text-amber-300 shadow-sm"
                                : "bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white"
                            }`}
                          >
                            <span className="truncate">{opt.label}</span>
                            {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Integração com Google Calendar */}
                  <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                            syncToCalendar
                              ? "bg-sky-500/15 border-sky-500/40 text-sky-400"
                              : "bg-slate-900 border-slate-700 text-slate-400"
                          }`}
                        >
                          <CalendarCheck2 className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white">
                            Agendar no Google Calendar
                          </p>
                          <p className="text-[11px] text-slate-400 leading-snug">
                            Cria evento com notificação automática na data e horário escolhidos.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={syncToCalendar}
                        onClick={() => setSyncToCalendar((v) => !v)}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                          syncToCalendar
                            ? "bg-sky-500 border-sky-400"
                            : "bg-slate-800 border-slate-700"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                            syncToCalendar ? "translate-x-6" : "translate-x-1"
                          }`}
                        />
                      </button>
                    </div>

                    {syncToCalendar && (
                      <div className="space-y-3 pt-2 border-t border-slate-800/80">
                        <div className="space-y-1.5">
                          <label
                            htmlFor="rem-cal-alert"
                            className="text-[11px] font-bold text-slate-300 block"
                          >
                            Alerta de notificação no Google Calendar
                          </label>
                          <select
                            id="rem-cal-alert"
                            value={calendarMinutesBefore}
                            onChange={(e) => setCalendarMinutesBefore(Number(e.target.value))}
                            className="w-full min-h-[42px] bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-sky-500"
                          >
                            {CALENDAR_ALERT_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {!isGoogleConnected && (
                          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
                            <span className="text-[11px] text-slate-300">
                              Conecte sua conta Google para criar o evento automaticamente.
                            </span>
                            <GoogleSignInButton
                              onClick={handleConnectGoogle}
                              disabled={isConnectingGoogle}
                              compact
                              label={isConnectingGoogle ? "Conectando..." : "Sign in with Google"}
                            />
                          </div>
                        )}

                        {calendarNotice && (
                          <div
                            className={`px-3 py-2 rounded-xl border text-[11px] font-medium leading-relaxed break-words ${
                              calendarNotice.tone === "success"
                                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                                : calendarNotice.tone === "error"
                                ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
                                : "bg-amber-500/10 border-amber-500/30 text-amber-200"
                            }`}
                          >
                            {calendarNotice.text}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Submit Buttons */}
                  <div className="pt-2 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        resetForm();
                        setView("list");
                      }}
                      className="min-h-[48px] px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={syncingKey !== null}
                      className="flex-1 min-h-[48px] px-5 rounded-2xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-amber-500/20 disabled:opacity-60"
                    >
                      {syncingKey !== null ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Bell className="w-4 h-4 stroke-[2.5]" />
                      )}
                      <span>{editingId ? "Salvar alterações" : "Salvar lembrete"}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Confirmation Overlay for Google Calendar Mutations (Update / Delete / Unlink) */}
            <AnimatePresence>
              {pendingConfirm && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setPendingConfirm(null)}
                  className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
                >
                  <motion.div
                    initial={{ scale: 0.95, opacity: 0, y: 12 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.95, opacity: 0, y: 12 }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-3xl p-5 shadow-2xl space-y-4"
                  >
                    <div className="space-y-1.5">
                      <h3 className="text-base font-bold text-white">
                        {pendingConfirm.kind === "update"
                          ? "Atualizar evento no Google Calendar?"
                          : pendingConfirm.kind === "unlink"
                          ? "Remover do Google Calendar?"
                          : "Excluir lembrete vinculado?"}
                      </h3>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {pendingConfirm.kind === "update" ? (
                          <>
                            O evento <strong>{pendingConfirm.updatedReminder.title}</strong> será
                            atualizado na sua agenda para{" "}
                            <span className="font-mono">
                              {formatReminderDateTime(
                                pendingConfirm.updatedReminder.date,
                                pendingConfirm.updatedReminder.time
                              )}
                            </span>{" "}
                            com alerta{" "}
                            <strong>
                              {getMinutesBeforeLabel(pendingConfirm.minutesBefore).toLowerCase()}
                            </strong>
                            .
                          </>
                        ) : pendingConfirm.kind === "unlink" ? (
                          <>
                            O evento <strong>{pendingConfirm.reminder.title}</strong> será removido
                            do Google Calendar. O lembrete continuará salvo dentro do app.
                          </>
                        ) : (
                          <>
                            O lembrete <strong>{pendingConfirm.reminder.title}</strong> também está
                            salvo no seu Google Calendar. Deseja removê-lo da agenda?
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-col gap-2">
                      {pendingConfirm.kind === "update" && (
                        <>
                          <button
                            type="button"
                            disabled={syncingKey !== null}
                            onClick={() =>
                              applyUpdateWithCalendar(
                                pendingConfirm.updatedReminder,
                                pendingConfirm.minutesBefore
                              )
                            }
                            className="w-full min-h-[42px] px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                          >
                            {syncingKey !== null && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            Confirmar atualização na agenda
                          </button>
                          <button
                            type="button"
                            disabled={syncingKey !== null}
                            onClick={() => {
                              onSaveReminders(
                                reminders.map((r) =>
                                  r.id === pendingConfirm.updatedReminder.id
                                    ? pendingConfirm.updatedReminder
                                    : r
                                )
                              );
                              setPendingConfirm(null);
                              resetForm();
                              setView("list");
                            }}
                            className="w-full min-h-[42px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Salvar apenas no app
                          </button>
                        </>
                      )}

                      {pendingConfirm.kind === "unlink" && (
                        <button
                          type="button"
                          disabled={syncingKey !== null}
                          onClick={handleConfirmUnlink}
                          className="w-full min-h-[42px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                        >
                          {syncingKey !== null && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          Sim, remover da agenda
                        </button>
                      )}

                      {pendingConfirm.kind === "delete" && (
                        <>
                          <button
                            type="button"
                            disabled={syncingKey !== null}
                            onClick={() => handleConfirmDelete(true)}
                            className="w-full min-h-[42px] px-4 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                          >
                            {syncingKey !== null && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            Excluir do app e do Google Calendar
                          </button>
                          <button
                            type="button"
                            disabled={syncingKey !== null}
                            onClick={() => handleConfirmDelete(false)}
                            className="w-full min-h-[42px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Excluir apenas no app
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => setPendingConfirm(null)}
                        className="w-full min-h-[40px] px-4 rounded-xl text-slate-400 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
