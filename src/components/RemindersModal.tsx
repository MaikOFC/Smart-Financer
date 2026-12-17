import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Bell,
  BellOff,
  BellRing,
  Calendar,
  Check,
  Clock,
  Edit3,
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
import { Reminder, ReminderRepeat, ReminderType } from "../types";
import { useModalBackHandler } from "../hooks/useBackNavigation";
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
  const [formError, setFormError] = useState<string | null>(null);

  // Notification permission state
  const [notifStatus, setNotifStatus] = useState<BrowserNotificationStatus>(() =>
    getNotificationPermissionStatus()
  );
  const [testNotice, setTestNotice] = useState<{ text: string; tone: "success" | "warning" } | null>(null);
  const inIframe = useMemo(() => isRunningInIframe(), []);

  const resetForm = () => {
    setEditingId(null);
    setType("payment");
    setTitle("");
    setDescription("");
    setAmountStr("");
    setDate(getLocalTodayDateStr());
    setTime(getDefaultReminderTimeStr());
    setRepeat("monthly");
    setFormError(null);
  };

  useEffect(() => {
    if (isOpen) {
      setNotifStatus(getNotificationPermissionStatus());
      setTestNotice(null);
      if (initialMode === "create") {
        resetForm();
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
    setFormError(null);
    setView("form");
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
      const next = reminders.map((r) =>
        r.id === editingId
          ? {
              ...r,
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
            }
          : r
      );
      onSaveReminders(next);
    } else {
      const created: Reminder = {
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
        createdAt: new Date().toISOString(),
      };
      onSaveReminders([created, ...reminders]);
    }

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
    onSaveReminders(reminders.filter((r) => r.id !== id));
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

                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleToggleEnabled(rem.id)}
                                        className="min-w-[44px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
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
                                        className="min-w-[44px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                                        title="Editar lembrete"
                                      >
                                        <Edit3 className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDelete(rem.id)}
                                        className="min-w-[44px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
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
                      className="flex-1 min-h-[48px] px-5 rounded-2xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-amber-500/20"
                    >
                      <Bell className="w-4 h-4 stroke-[2.5]" />
                      <span>{editingId ? "Salvar alterações" : "Salvar lembrete"}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
