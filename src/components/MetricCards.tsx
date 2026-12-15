import React, { useState } from "react";
import { motion } from "motion/react";
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Wallet,
  Target,
  ChevronRight,
  Eye,
  EyeOff,
  Edit3,
  Check,
  X,
  Layers,
  Sparkles,
  BellRing,
  Plus,
  HandCoins,
} from "lucide-react";
import AnimatedNumber from "./AnimatedNumber";
import { DebtCollection, IncomeConfig, Reminder } from "../types";
import {
  formatReminderShortDate,
  getReminderTypeLabel,
  getRepeatLabel,
  isReminderOverdue,
  sortReminders,
} from "../utils/reminderUtils";
import { sortCollections } from "../utils/collectionUtils";

interface MetricCardsProps {
  budget: number;
  setBudget: (val: number) => void;
  leftExpensesTotal: number;
  rightExpensesTotal: number;
  bottomIncomesTotal: number;
  sobra: number;
  viewMode?: "compact" | "full";
  monthlyInstallmentsTotal?: number;
  directExpensesTotal?: number;
  gainsTotal?: number;
  totalIncomes?: number;
  incomeConfig?: IncomeConfig;
  onOpenIncomeTab?: () => void;
  onOpenExpensesModal?: () => void;
  onOpenPlanningModal?: (tab?: "planning" | "installments") => void;
  onOpenAddModal?: (section: "left" | "right" | "bottom_left") => void;
  expandedTab?: "home" | "income" | "expenses" | "planning" | "installments";
  reminders?: Reminder[];
  onOpenRemindersModal?: (mode?: "list" | "create") => void;
  collections?: DebtCollection[];
  onOpenCollectionsModal?: (mode?: "list" | "create") => void;
}

const BENTO_SHARED_TRANSITION = {
  layout: { duration: 0.34, ease: [0.22, 1, 0.36, 1] as const },
};

export default function MetricCards({
  budget,
  setBudget,
  leftExpensesTotal,
  rightExpensesTotal,
  bottomIncomesTotal,
  sobra,
  viewMode = "compact",
  monthlyInstallmentsTotal = 0,
  directExpensesTotal,
  gainsTotal = 0,
  totalIncomes,
  incomeConfig,
  onOpenIncomeTab,
  onOpenExpensesModal,
  onOpenPlanningModal,
  onOpenAddModal,
  expandedTab = "home",
  reminders = [],
  onOpenRemindersModal,
  collections = [],
  onOpenCollectionsModal,
}: MetricCardsProps) {
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetValueInput, setBudgetValueInput] = useState(budget ? String(budget) : "");
  const [isPrivate, setIsPrivate] = useState<boolean>(() => {
    try {
      return localStorage.getItem("smartfin_privacy_mode") === "true";
    } catch {
      return false;
    }
  });

  const togglePrivacy = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsPrivate((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("smartfin_privacy_mode", String(next));
      } catch {}
      return next;
    });
  };

  const safeBudget = typeof budget === "number" && !isNaN(budget) ? budget : 0;
  const safeGains = typeof gainsTotal === "number" && !isNaN(gainsTotal) ? gainsTotal : 0;
  const safeTotalIncomes = typeof totalIncomes === "number" && !isNaN(totalIncomes) ? totalIncomes : (safeBudget + safeGains);
  const safeLeft = typeof leftExpensesTotal === "number" && !isNaN(leftExpensesTotal) ? Math.max(0, leftExpensesTotal) : 0;
  const safeRight = typeof rightExpensesTotal === "number" && !isNaN(rightExpensesTotal) ? rightExpensesTotal : 0;
  const safeSobra = typeof sobra === "number" && !isNaN(sobra) ? sobra : 0;
  const safeInstallments = typeof monthlyInstallmentsTotal === "number" && !isNaN(monthlyInstallmentsTotal) ? monthlyInstallmentsTotal : 0;
  const safeDirect = typeof directExpensesTotal === "number" && !isNaN(directExpensesTotal)
    ? Math.max(0, directExpensesTotal)
    : Math.max(0, safeLeft - safeInstallments);

  // Índices de saúde financeira baseados na receita total real do mês
  const baseRevenue = safeTotalIncomes > 0 ? safeTotalIncomes : safeBudget;
  const percentSpent = baseRevenue > 0 ? Math.min(100, Math.round((safeLeft / baseRevenue) * 100)) : (safeLeft > 0 ? 100 : 0);
  const percentFree = Math.max(0, 100 - percentSpent);
  const isHealthy = safeSobra >= 0;

  const activeReminders = sortReminders(reminders.filter((r) => !r.isCompleted && r.enabled));
  const overdueRemindersCount = activeReminders.filter((r) => isReminderOverdue(r)).length;
  const nextReminder = activeReminders[0] || null;

  const sortedCollections = sortCollections(collections);
  const pendingCollections = sortedCollections.filter((c) => !c.isPaid);
  const paidCollectionsCount = sortedCollections.length - pendingCollections.length;
  const pendingCollectionsTotal = pendingCollections.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  const nextPendingCollection = pendingCollections[0] || null;

  const handleSaveBudget = () => {
    const parsed = parseFloat(budgetValueInput.replace(",", "."));
    if (!isNaN(parsed) && parsed >= 0) {
      setBudget(parsed);
    }
    setIsEditingBudget(false);
  };

  const formatCurrency = (val: number) => {
    return val.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* =========================================================================
          1. CARTÃO MESTRE DE SALDO (HERO ULTRAVIOLET & OBSIDIAN FINISH)
          Inspirado na estética refinada do Apple Card e Nubank Ultravioleta:
          Fundo obsidiana profundo, hairline metálico e tipografia tabular nítida.
         ========================================================================= */}
      <div
        className="relative overflow-hidden rounded-3xl border border-slate-800/90 bg-gradient-to-b from-[#0f1420] via-[#0c1017] to-[#090d14] p-5 sm:p-7 shadow-xl shadow-black/40 transition-all duration-300 group hover:border-slate-700"
      >
        {/* Hairline metálico superior com gradiente sutil esmeralda/ultravioleta */}
        <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-purple-500/35 via-emerald-400/35 to-transparent pointer-events-none" />

        {/* Glow atmosférico suave no fundo (radial-gradient sem filter blur) */}
        <div
          aria-hidden="true"
          style={{
            background: isHealthy
              ? "radial-gradient(circle, rgba(16,185,129,0.16) 0%, transparent 70%)"
              : "radial-gradient(circle, rgba(244,63,94,0.16) 0%, transparent 70%)",
          }}
          className="absolute -top-24 -right-24 w-64 h-64 rounded-full pointer-events-none"
        />

        {/* Linha Superior: Rótulo + Status de Saúde + Controles Táteis */}
        <div className="relative flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-2xl flex items-center justify-center border shrink-0 transition-colors shadow-sm ${
                isHealthy
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                  : "bg-rose-500/10 text-rose-400 border-rose-500/25"
              }`}
            >
              <Wallet className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-widest text-slate-400 block font-sans">
                Saldo Livre Disponível
              </span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    isHealthy ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" : "bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.8)]"
                  }`}
                />
                <span
                  className={`text-[11px] font-semibold ${
                    isHealthy ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {isHealthy
                    ? `${percentFree}% do orçamento livre`
                    : `Déficit de R$ ${formatCurrency(Math.abs(safeSobra))}`}
                </span>
              </div>
            </div>
          </div>

          {/* Ações Rápidas: Modo Privacidade + Ajustar Orçamento */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={togglePrivacy}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800/50 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/50 text-xs font-semibold transition-all cursor-pointer shadow-sm active:scale-95"
              title={isPrivate ? "Revelar valores" : "Ocultar valores (Modo Privacidade)"}
            >
              {isPrivate ? (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-indigo-400" />
                  <span className="text-[11px]">Oculto</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-[11px]">Privacidade</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (onOpenIncomeTab) {
                  onOpenIncomeTab();
                } else {
                  setBudgetValueInput(budget ? String(budget) : "");
                  setIsEditingBudget(true);
                }
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800/50 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/50 text-xs font-semibold transition-all cursor-pointer shadow-sm active:scale-95"
              title="Configurar Receita do Mês (Mensalista ou Horista)"
            >
              <Edit3 className="w-3.5 h-3.5" style={{ color: "var(--accent-income-text)" }} />
              <span className="text-[11px]">Ajustar</span>
            </button>
          </div>
        </div>

        {/* Saldo Principal com Tipografia Financeira de Alta Precisão */}
        <div className="relative py-1.5 sm:py-2.5">
          <div className="flex items-baseline gap-2">
            <span
              className={`text-xl sm:text-2xl font-black font-mono tracking-tight ${
                isHealthy ? "text-emerald-400/90" : "text-rose-400/90"
              }`}
            >
              R$
            </span>
            <div
              className={`text-3xl sm:text-5xl font-black font-mono tracking-tight tabular-nums transition-opacity duration-200 ${
                isPrivate
                  ? "opacity-50 tracking-widest select-none text-slate-400"
                  : isHealthy
                  ? "text-white"
                  : "text-rose-400"
              }`}
            >
              {isPrivate ? "••••••" : <AnimatedNumber value={safeSobra} duration={700} />}
            </div>
          </div>
        </div>

        {/* Barra de Consumo & Progresso Minimalista (Ultrafina, Estilo Fintech) */}
        <div className="relative mt-3 pt-3 border-t border-slate-800/70">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 mb-2">
            <div className="flex items-center gap-1.5">
              <span>Comprometido:</span>
              <span
                className={`font-mono tabular-nums ${
                  isPrivate ? "opacity-50 select-none" : isHealthy ? "text-slate-200" : "text-rose-400 font-bold"
                }`}
              >
                {isPrivate ? "••••" : `R$ ${formatCurrency(safeLeft)}`}
              </span>
              <span className="text-[10px] text-slate-500 font-mono">({percentSpent}%)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span>Livre:</span>
              <span
                className={`font-mono tabular-nums ${
                  isPrivate ? "opacity-50 select-none" : isHealthy ? "text-emerald-400 font-bold" : "text-slate-400"
                }`}
              >
                {isPrivate ? "••••" : `R$ ${formatCurrency(safeSobra)}`}
              </span>
            </div>
          </div>

          {/* Barra com acabamento refinado de 6px */}
          <div className="h-1.5 w-full bg-slate-950/90 rounded-full overflow-hidden border border-slate-800/80 flex shadow-inner">
            <div
              style={{ width: `${percentSpent}%` }}
              className={`h-full transition-all duration-700 rounded-l-full ${
                percentSpent > 95
                  ? "bg-rose-500"
                  : percentSpent > 75
                  ? "bg-amber-500"
                  : "bg-indigo-500"
              }`}
            />
            <div
              style={{ width: `${Math.max(0, 100 - percentSpent)}%` }}
              className="h-full bg-emerald-500/80 transition-all duration-700 rounded-r-full"
            />
          </div>
        </div>
      </div>

      {/* =========================================================================
          MODAL / FORMULÁRIO INLINE: AJUSTAR ORÇAMENTO MENSAL
         ========================================================================= */}
      {isEditingBudget && (
        <div className="p-4 sm:p-5 bg-slate-900 border border-emerald-500/40 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-4 shadow-2xl animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-white">Ajustar Orçamento Mensal</p>
              <p className="text-[11px] text-slate-400">Informe a soma de salário e receitas líquidas previstas para este mês</p>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-44">
              <span className="absolute left-3 top-2.5 text-xs font-mono font-bold text-slate-400">R$</span>
              <input
                type="number"
                step="0.01"
                autoFocus
                value={budgetValueInput}
                onChange={(e) => setBudgetValueInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSaveBudget();
                  if (e.key === "Escape") setIsEditingBudget(false);
                }}
                className="w-full bg-slate-950 border border-slate-700 text-white font-mono text-sm font-bold pl-9 pr-3 py-2 rounded-xl focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500/30"
                placeholder="0.00"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveBudget}
              className="flex items-center gap-1.5 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-bold text-xs rounded-xl shadow-md cursor-pointer transition-all"
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
              Salvar
            </button>
            <button
              type="button"
              onClick={() => setIsEditingBudget(false)}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-xl cursor-pointer transition-colors"
              title="Cancelar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          2. BENTO GRID: 4 CARTÕES DE APOIO FINANCEIRO (SHARED ELEMENT EXPANSION)
          Layout limpo, acabamento obsidiana com acentos semânticos sofisticados.
         ========================================================================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Receitas Totais (Cor personalizável) */}
        {expandedTab === "income" ? (
          <div aria-hidden="true" className="min-h-[118px] sm:min-h-[132px] rounded-3xl invisible pointer-events-none" />
        ) : (
          <motion.div
            layoutId="bento-card-income"
            whileTap={{ scale: 0.98 }}
            transition={BENTO_SHARED_TRANSITION}
            style={{ borderRadius: 24, willChange: "transform, opacity" }}
            onClick={() => {
              if (onOpenIncomeTab) {
                onOpenIncomeTab();
              } else {
                setBudgetValueInput(budget ? String(budget) : "");
                setIsEditingBudget(true);
              }
            }}
            className="bento-card-income bg-[#0b0f17] border p-4 sm:p-5 flex flex-col justify-between transition-[border-color] duration-150 shadow-sm cursor-pointer group relative overflow-hidden"
            title="Clique para abrir a aba de Receita (Mensalista ou Horista)"
          >
            <div
              className="absolute inset-x-0 top-0 h-[1px] pointer-events-none"
              style={{
                background: "linear-gradient(90deg, transparent, rgba(var(--accent-income-rgb), 0.5), transparent)",
              }}
            />
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-slate-400 font-sans">Receitas</span>
              <div
                style={{
                  willChange: "transform, opacity",
                  backgroundColor: "var(--accent-income-bg-soft)",
                  borderColor: "var(--accent-income-border)",
                  color: "var(--accent-income-text)",
                }}
                className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105"
              >
                <TrendingUp className="w-4 h-4 stroke-[2.2]" />
              </div>
            </div>
            <div>
              <div className="flex items-baseline gap-1">
                <span className="text-[11px] font-bold font-mono text-slate-500">R$</span>
                <span
                  className={`text-base sm:text-xl font-black font-mono tracking-tight text-white tabular-nums truncate ${
                    isPrivate ? "opacity-50 select-none" : ""
                  }`}
                >
                  {isPrivate ? "••••••" : formatCurrency(safeTotalIncomes)}
                </span>
              </div>
              <p className="bento-sub-income text-[10px] text-slate-500 mt-1 flex items-center gap-1 transition-colors font-medium">
                {safeGains > 0 ? (
                  <span style={{ color: "var(--accent-income-text)" }} className="font-semibold truncate">
                    {incomeConfig?.mode === "hourly" ? "Horista" : "Base"} + R$ {formatCurrency(safeGains)} extras
                  </span>
                ) : incomeConfig?.mode === "hourly" ? (
                  <span className="truncate">
                    Horista · R$ {formatCurrency(incomeConfig.hourlyRate)}/h
                    {incomeConfig.applyInssDiscount || (Number(incomeConfig.fixedDiscount) || 0) > 0 ? " (Líq.)" : ""}
                  </span>
                ) : incomeConfig?.applyInssDiscount || (Number(incomeConfig?.fixedDiscount) || 0) > 0 ? (
                  <span className="truncate">Mensalista · Líquido</span>
                ) : (
                  <span className="truncate">Mensalista · Configurar</span>
                )}
                <ChevronRight className="w-2.5 h-2.5 inline opacity-70 shrink-0" />
              </p>
            </div>
          </motion.div>
        )}

        {/* Card 2: Despesas do Mês (Cor personalizável) */}
        {expandedTab === "expenses" ? (
          <div aria-hidden="true" className="min-h-[118px] sm:min-h-[132px] rounded-3xl invisible pointer-events-none" />
        ) : (
          <motion.div
            layoutId="bento-card-expenses"
            whileTap={{ scale: 0.98 }}
            transition={BENTO_SHARED_TRANSITION}
            style={{ borderRadius: 24, willChange: "transform, opacity" }}
            onClick={() => {
              if (onOpenExpensesModal) onOpenExpensesModal();
            }}
            className="bento-card-expenses bg-[#0b0f17] border p-4 sm:p-5 flex flex-col justify-between transition-[border-color] duration-150 shadow-sm cursor-pointer group relative overflow-hidden"
            title="Clique para ver os gastos do mês"
          >
            <div
              className="absolute inset-x-0 top-0 h-[1px] pointer-events-none"
              style={{
                background: "linear-gradient(90deg, transparent, rgba(var(--accent-expenses-rgb), 0.5), transparent)",
              }}
            />
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-slate-400 font-sans">Despesas do Mês</span>
              <div
                style={{
                  willChange: "transform, opacity",
                  backgroundColor: "var(--accent-expenses-bg-soft)",
                  borderColor: "var(--accent-expenses-border)",
                  color: "var(--accent-expenses-text)",
                }}
                className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105"
              >
                <TrendingDown className="w-4 h-4 stroke-[2.2]" />
              </div>
            </div>
            <div>
              <div className="flex items-baseline gap-1">
                <span className="text-[11px] font-bold font-mono text-slate-500">R$</span>
                <span
                  className={`text-base sm:text-xl font-black font-mono tracking-tight text-white tabular-nums truncate ${
                    isPrivate ? "opacity-50 select-none" : ""
                  }`}
                >
                  {isPrivate ? "••••••" : formatCurrency(safeLeft)}
                </span>
              </div>
              <p className="bento-sub-expenses text-[10px] text-slate-500 mt-1 flex items-center gap-1 transition-colors font-medium">
                {safeInstallments > 0 ? (
                  <span className="truncate">
                    R$ {formatCurrency(safeDirect)} contas + R$ {formatCurrency(safeInstallments)} parcelas
                  </span>
                ) : (
                  <span>Contas de consumo do mês</span>
                )}
                <ChevronRight className="w-2.5 h-2.5 inline opacity-70 shrink-0" />
              </p>
            </div>
          </motion.div>
        )}

        {/* Card 3: Parcelas Ativas (Roxo) */}
        {expandedTab === "installments" ? (
          <div aria-hidden="true" className="min-h-[118px] sm:min-h-[132px] rounded-3xl invisible pointer-events-none" />
        ) : (
          <motion.div
            layoutId="bento-card-installments"
            whileTap={{ scale: 0.98 }}
            transition={BENTO_SHARED_TRANSITION}
            style={{ borderRadius: 24, willChange: "transform, opacity" }}
            onClick={() => {
              if (onOpenPlanningModal) onOpenPlanningModal("installments");
            }}
            className="bg-[#0b0f17] border border-purple-500/20 hover:border-purple-500/45 p-4 sm:p-5 flex flex-col justify-between transition-[border-color] duration-150 shadow-sm cursor-pointer group relative overflow-hidden"
            title="Clique para ver parcelas e compromissos"
          >
            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-purple-400/45 to-transparent pointer-events-none" />
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-slate-400 font-sans">Parcelas Ativas</span>
              <div
                style={{ willChange: "transform, opacity" }}
                className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/25 text-purple-400 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105"
              >
                <Layers className="w-4 h-4 stroke-[2.2]" />
              </div>
            </div>
            <div>
              <div className="flex items-baseline gap-1">
                <span className="text-[11px] font-bold font-mono text-slate-500">R$</span>
                <span
                  className={`text-base sm:text-xl font-black font-mono tracking-tight text-purple-300 tabular-nums truncate ${
                    isPrivate ? "opacity-50 select-none" : ""
                  }`}
                >
                  {isPrivate ? "••••••" : formatCurrency(safeInstallments)}
                </span>
              </div>
              <p className="text-[10px] text-slate-500 mt-1 flex items-center gap-1 group-hover:text-purple-300 transition-colors font-medium">
                <span>Devidas no mês</span>
                <ChevronRight className="w-2.5 h-2.5 inline opacity-70" />
              </p>
            </div>
          </motion.div>
        )}

        {/* Card 4: Metas & Reservas (Cor personalizável) */}
        {expandedTab === "planning" ? (
          <div aria-hidden="true" className="min-h-[118px] sm:min-h-[132px] rounded-3xl invisible pointer-events-none" />
        ) : (
          <motion.div
            layoutId="bento-card-planning"
            whileTap={{ scale: 0.98 }}
            transition={BENTO_SHARED_TRANSITION}
            style={{ borderRadius: 24, willChange: "transform, opacity" }}
            onClick={() => {
              if (onOpenPlanningModal) onOpenPlanningModal("planning");
            }}
            className="bento-card-planning bg-[#0b0f17] border p-4 sm:p-5 flex flex-col justify-between transition-[border-color] duration-150 shadow-sm cursor-pointer group relative overflow-hidden"
            title="Clique para ver suas metas e planejamento futuro"
          >
            <div
              className="absolute inset-x-0 top-0 h-[1px] pointer-events-none"
              style={{
                background: "linear-gradient(90deg, transparent, rgba(var(--accent-planning-rgb), 0.5), transparent)",
              }}
            />
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-slate-400 font-sans">Metas & Reservas</span>
              <div
                style={{
                  willChange: "transform, opacity",
                  backgroundColor: "var(--accent-planning-bg-soft)",
                  borderColor: "var(--accent-planning-border)",
                  color: "var(--accent-planning-text)",
                }}
                className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105"
              >
                <Target className="w-4 h-4 stroke-[2.2]" />
              </div>
            </div>
            <div>
              <div className="flex items-baseline gap-1">
                <span className="text-[11px] font-bold font-mono text-slate-500">R$</span>
                <span
                  style={isPrivate ? undefined : { color: "var(--accent-planning-text)" }}
                  className={`text-base sm:text-xl font-black font-mono tracking-tight tabular-nums truncate ${
                    isPrivate ? "opacity-50 select-none text-white" : ""
                  }`}
                >
                  {isPrivate ? "••••••" : formatCurrency(safeRight)}
                </span>
              </div>
              <p className="bento-sub-planning text-[10px] text-slate-500 mt-1 flex items-center gap-1 transition-colors font-medium">
                <span>Projeções futuras</span>
                <ChevronRight className="w-2.5 h-2.5 inline opacity-70" />
              </p>
            </div>
          </motion.div>
        )}

        {/* Card 5: Lembretes de Pagamento e Cobrança */}
        <motion.div
          whileTap={{ scale: 0.985 }}
          transition={BENTO_SHARED_TRANSITION}
          style={{ borderRadius: 24, willChange: "transform, opacity" }}
          onClick={() => onOpenRemindersModal?.("list")}
          className={`col-span-2 lg:col-span-2 bg-[#0b0f17] border p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition-[border-color] duration-150 shadow-sm cursor-pointer group relative overflow-hidden ${
            overdueRemindersCount > 0
              ? "border-amber-500/45 hover:border-amber-400/70"
              : "border-amber-500/20 hover:border-amber-500/45"
          }`}
          title="Clique para gerenciar lembretes de pagamento e cobrança"
        >
          <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-amber-400/45 to-transparent pointer-events-none" />

          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-400 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                <BellRing className="w-4 h-4 stroke-[2.2]" />
              </div>

              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-[11px] font-bold text-slate-400 font-sans">
                    Lembretes
                  </span>
                  <span className="text-slate-600 text-[10px]">·</span>
                  <span
                    className={`text-[11px] font-semibold ${
                      overdueRemindersCount > 0 ? "text-amber-400" : "text-slate-400"
                    }`}
                  >
                    {activeReminders.length === 0
                      ? "Nenhum ativo"
                      : overdueRemindersCount > 0
                      ? `${overdueRemindersCount} no horário`
                      : `${activeReminders.length} programado${activeReminders.length === 1 ? "" : "s"}`}
                  </span>
                </div>

                {nextReminder ? (
                  <p className="text-sm font-bold text-white truncate">
                    {nextReminder.title}
                  </p>
                ) : (
                  <p className="text-xs font-semibold text-slate-300 leading-snug">
                    Agendar avisos com notificação
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenRemindersModal?.("create");
              }}
              className="min-h-[36px] px-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
              title="Criar novo lembrete"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Novo</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/70">
            {nextReminder ? (
              <span className="text-[11px] text-slate-400 font-mono tabular-nums truncate">
                {getReminderTypeLabel(nextReminder.type)} · {formatReminderShortDate(nextReminder.date, nextReminder.time)} · {getRepeatLabel(nextReminder.repeat)}
              </span>
            ) : (
              <span className="text-[11px] text-slate-500 truncate">
                Pagamento ou cobrança
              </span>
            )}

            <div className="flex items-center gap-2 shrink-0">
              {nextReminder && nextReminder.amount > 0 && (
                <span
                  className={`text-sm font-black font-mono tabular-nums ${
                    isPrivate
                      ? "opacity-50 select-none text-white"
                      : nextReminder.type === "collection"
                      ? "text-emerald-400"
                      : "text-amber-300"
                  }`}
                >
                  {isPrivate ? "••••••" : `R$ ${formatCurrency(nextReminder.amount)}`}
                </span>
              )}
              <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-amber-300 transition-colors" />
            </div>
          </div>
        </motion.div>

        {/* Card 6: Cobranças & Confirmação de Recebimento */}
        <motion.div
          whileTap={{ scale: 0.985 }}
          transition={BENTO_SHARED_TRANSITION}
          style={{ borderRadius: 24, willChange: "transform, opacity" }}
          onClick={() => onOpenCollectionsModal?.("list")}
          className={`col-span-2 lg:col-span-2 bg-[#0b0f17] border p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition-[border-color] duration-150 shadow-sm cursor-pointer group relative overflow-hidden ${
            pendingCollections.length > 0
              ? "border-teal-500/35 hover:border-teal-400/65"
              : "border-teal-500/20 hover:border-teal-500/45"
          }`}
          title="Clique para abrir cobranças e confirmar pagamentos recebidos"
        >
          <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-teal-400/45 to-transparent pointer-events-none" />

          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-teal-500/10 border border-teal-500/25 text-teal-400 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                <HandCoins className="w-4 h-4 stroke-[2.2]" />
              </div>

              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-[11px] font-bold text-slate-400 font-sans">
                    Cobranças
                  </span>
                  <span className="text-slate-600 text-[10px]">·</span>
                  <span
                    className={`text-[11px] font-semibold ${
                      pendingCollections.length > 0 ? "text-teal-400" : "text-slate-400"
                    }`}
                  >
                    {pendingCollections.length > 0
                      ? `${pendingCollections.length} pendente${pendingCollections.length === 1 ? "" : "s"}`
                      : paidCollectionsCount > 0
                      ? `${paidCollectionsCount} recebido${paidCollectionsCount === 1 ? "" : "s"}`
                      : "Nenhum pendente"}
                  </span>
                </div>

                {nextPendingCollection ? (
                  <p className="text-sm font-bold text-white truncate">
                    {nextPendingCollection.personName}
                    {pendingCollections.length > 1
                      ? ` + ${pendingCollections.length - 1} pessoa${pendingCollections.length - 1 === 1 ? "" : "s"}`
                      : ""}
                  </p>
                ) : (
                  <p className="text-xs font-semibold text-slate-300 leading-snug">
                    {paidCollectionsCount > 0
                      ? "Todos os pagamentos confirmados"
                      : "Registrar quem deve e confirmar recebimento"}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenCollectionsModal?.("create");
              }}
              className="min-h-[36px] px-2.5 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/30 text-teal-300 text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
              title="Registrar nova cobrança"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Cobrar</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/70">
            <span className="text-[11px] text-slate-400 truncate">
              {pendingCollections.length > 0
                ? "Aguardando confirmação na caixinha"
                : "Toque para ver ou confirmar cobranças"}
            </span>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`text-sm font-black font-mono tabular-nums ${
                  isPrivate
                    ? "opacity-50 select-none text-white"
                    : pendingCollectionsTotal > 0
                    ? "text-teal-300"
                    : "text-slate-400"
                }`}
              >
                {isPrivate ? "••••••" : `R$ ${formatCurrency(pendingCollectionsTotal)}`}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-teal-300 transition-colors" />
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
