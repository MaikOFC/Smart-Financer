import React, { useState, useRef } from "react";
import { motion, AnimatePresence, useMotionValue, animate } from "motion/react";
import {
  TrendingDown,
  TrendingUp,
  Target,
  Plus,
  ArrowUpDown,
  Edit2,
  Trash2,
  Sparkles,
  Check,
  Calendar,
  Tag,
  DollarSign,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Layers,
  Link2,
  ListChecks,
} from "lucide-react";
import { ChecklistConfig, Transaction } from "../types";
import TransactionDetailModal from "./TransactionDetailModal";
import ProductLinksQuickAction from "./ProductLinksQuickAction";
import AnimatedNumber from "./AnimatedNumber";
import { formatMonthNameOnly } from "../utils/incomeUtils";
import { getTransactionProductUrls } from "../utils/urlUtils";
import { getToggleCheckedUpdates, isTransactionChecked } from "../utils/checklistUtils";
import {
  getMonthlyInstallmentsTotal,
  getActiveInstallmentsForMonth,
  getRemainingInstallments,
  getInstallmentCurrentNumber,
  getInstallmentMeta,
  isInstallmentActiveInMonth,
  stripMetaFromNote,
} from "../utils/installmentUtils";

export type HomeSectionTab = "expenses" | "planning" | "installments";

interface HomeSectionTabsProps {
  transactions: Transaction[];
  selectedMonth: string;
  categories?: string[];
  activeTab: HomeSectionTab;
  onTabChange: (tab: HomeSectionTab) => void;
  onAddTransaction: (section: "left" | "right" | "bottom_left") => void;
  onUpdateTransaction: (id: string, updatedFields: Partial<Transaction>) => void;
  onDeleteTransaction: (id: string) => void;
  onDeduplicateSection?: (section: "left" | "right" | "bottom_left") => void;
  defaultSalary?: number;
  onBackToHome?: () => void;
  onPrevMonth?: () => void;
  onNextMonth?: () => void;
  slideDirection?: number;
  isModalBlocked?: boolean;
  checklistConfig?: ChecklistConfig;
}

export default function HomeSectionTabs({
  transactions,
  selectedMonth,
  categories = [],
  activeTab,
  onTabChange,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onBackToHome,
  onPrevMonth,
  onNextMonth,
  slideDirection = 1,
  isModalBlocked = false,
  checklistConfig = { expenses: false, planning: false },
}: HomeSectionTabsProps) {
  const [selectedTransactionForDetail, setSelectedTransactionForDetail] = useState<Transaction | null>(null);
  const monthLabel = formatMonthNameOnly(selectedMonth);
  const isChecklistActive =
    (activeTab === "expenses" && Boolean(checklistConfig?.expenses)) ||
    (activeTab === "planning" && Boolean(checklistConfig?.planning));
  const isMonthSwipeEnabled =
    (activeTab === "expenses" || activeTab === "installments") &&
    Boolean(onPrevMonth && onNextMonth);

  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef<number>(0);
  const lockedSwipeAxisRef = useRef<"x" | "y" | null>(null);
  const dragX = useMotionValue(0);

  const resetTouchTracking = (animateBack = true) => {
    touchStartXRef.current = null;
    touchStartYRef.current = null;
    lockedSwipeAxisRef.current = null;
    if (animateBack) {
      animate(dragX, 0, { duration: 0.16, ease: "easeOut" });
    } else {
      dragX.set(0);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!isMonthSwipeEnabled || selectedTransactionForDetail || isModalBlocked) return;
    if (e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("input, textarea, select")) return;

    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
    touchStartTimeRef.current = Date.now();
    lockedSwipeAxisRef.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    if (!isMonthSwipeEnabled || selectedTransactionForDetail || isModalBlocked) return;
    if (e.touches.length !== 1) return;

    const dx = e.touches[0].clientX - touchStartXRef.current;
    const dy = e.touches[0].clientY - touchStartYRef.current;

    if (lockedSwipeAxisRef.current === null) {
      if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
        lockedSwipeAxisRef.current =
          Math.abs(dx) > Math.abs(dy) * 1.05 ? "x" : "y";
      }
    }

    if (lockedSwipeAxisRef.current === "x") {
      const clamped = Math.max(-88, Math.min(88, dx * 0.42));
      dragX.set(clamped);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const endX = e.changedTouches[0].clientX;
    const endY = e.changedTouches[0].clientY;
    const diffX = endX - touchStartXRef.current;
    const diffY = endY - touchStartYRef.current;
    const timeElapsed = Date.now() - touchStartTimeRef.current;
    const lockedAxis = lockedSwipeAxisRef.current;

    const isHorizontalDominant =
      lockedAxis === "x" || Math.abs(diffX) > Math.abs(diffY) * 1.1;
    const isSignificantDistance = Math.abs(diffX) > 36;

    if (
      isMonthSwipeEnabled &&
      !selectedTransactionForDetail &&
      !isModalBlocked &&
      isHorizontalDominant &&
      isSignificantDistance &&
      timeElapsed < 900
    ) {
      resetTouchTracking(false);
      if (diffX > 0) {
        onPrevMonth?.();
      } else {
        onNextMonth?.();
      }
      return;
    }

    resetTouchTracking(true);
  };

  const handleTouchCancel = () => {
    resetTouchTracking(true);
  };

  const isLeftSec = (sec: string) => sec === "left" || sec === "esquerda" || sec === "despesas";
  const isRightSec = (sec: string) => sec === "right" || sec === "direito" || sec === "direita" || sec === "planejamento" || sec === "metas";
  const isBottomSec = (sec: string) => sec === "bottom_left" || sec === "bottom" || sec === "parcelas" || sec === "devedores" || sec === "recebiveis";

  // Data filters
  const currentMonthDirectExpenses = transactions.filter(
    (t) =>
      isLeftSec(t.tableSection) &&
      (!!t.isRecurring || !t.date || t.date.startsWith(selectedMonth))
  );
  const activeInstallmentsThisMonth = getActiveInstallmentsForMonth(transactions, selectedMonth);

  // Combined expenses: direct monthly expenses + active installments for selected month
  const currentMonthExpenses = [...currentMonthDirectExpenses, ...activeInstallmentsThisMonth];

  const currentMonthPlanning = transactions.filter(
    (t) => isRightSec(t.tableSection)
  );

  const [showAllInstallments, setShowAllInstallments] = useState(false);
  const allInstallments = transactions.filter((t) => isBottomSec(t.tableSection));
  const displayedInstallments = showAllInstallments ? allInstallments : activeInstallmentsThisMonth;

  // Compute Totals
  const directExpensesTotal = currentMonthDirectExpenses
    .filter((t) => !t.isDiscount)
    .reduce((sum, t) => sum + (t.amount || 0), 0);
  const monthlyInstallmentsTotal = getMonthlyInstallmentsTotal(transactions, selectedMonth);
  const expensesTotal = directExpensesTotal + monthlyInstallmentsTotal;
  const planningTotal = currentMonthPlanning.reduce((sum, t) => sum + (t.amount || 0), 0);

  // Remaining installments debt:
  // Se estiver mostrando apenas ativas do mês, calcula a dívida das parcelas ativas no mês.
  const installmentsDebtTotal = displayedInstallments.reduce((sum, t) => {
    const rem = getRemainingInstallments(t, selectedMonth);
    return sum + t.amount * rem;
  }, 0);

  // Ordenação da aba de Despesas do Mês:
  // 1º: Gastos recorrentes (todo mês)
  // 2º: Gastos marcados com destaque
  // 3º: Gastos do mês (contas/despesas diretas)
  // 4º: Parcelas ativas
  // 5º: Ganhos extras
  const getExpenseTier = (t: Transaction) => {
    if (t.isDiscount) return 5;
    if (t.isRecurring && !isBottomSec(t.tableSection)) return 1;
    if (t.isOrangeHighlight) return 2;
    const isInst = isBottomSec(t.tableSection);
    if (!isInst) return 3;
    return 4;
  };

  const sortExpensesList = (rawList: Transaction[]) => {
    return [...rawList].sort((a, b) => {
      const tierA = getExpenseTier(a);
      const tierB = getExpenseTier(b);
      if (tierA !== tierB) {
        return tierA - tierB;
      }
      if (tierA === 1 && !!a.isOrangeHighlight !== !!b.isOrangeHighlight) {
        return a.isOrangeHighlight ? -1 : 1;
      }
      // Dentro de cada grupo: do maior valor para o menor
      if (b.amount !== a.amount) {
        return b.amount - a.amount;
      }
      return a.description.localeCompare(b.description);
    });
  };

  // Sempre ordenar do maior valor para o menor (preço decrescente)
  const sortListByPriceDesc = (rawList: Transaction[]) => {
    return [...rawList].sort((a, b) => {
      if (b.amount !== a.amount) {
        return b.amount - a.amount;
      }
      return a.description.localeCompare(b.description);
    });
  };

  const filteredExpenses = sortExpensesList(currentMonthExpenses);
  const filteredPlanning = sortListByPriceDesc(currentMonthPlanning);
  const filteredInstallments = sortListByPriceDesc(displayedInstallments);

  const currentList =
    activeTab === "expenses"
      ? filteredExpenses
      : activeTab === "planning"
      ? filteredPlanning
      : filteredInstallments;

  const accentTheme =
    activeTab === "expenses"
      ? {
          hairlineClass: "",
          hairlineStyle: {
            background: "linear-gradient(90deg, transparent, rgba(var(--accent-expenses-rgb), 0.7), transparent)",
          } as React.CSSProperties,
          glowStyle: "radial-gradient(circle, var(--accent-expenses-glow) 0%, transparent 70%)",
          iconBoxClass: "",
          iconBoxStyle: {
            backgroundColor: "var(--accent-expenses-bg-soft)",
            borderColor: "var(--accent-expenses-border)",
            color: "var(--accent-expenses-text)",
          } as React.CSSProperties,
          totalTextClass: "",
          totalTextStyle: { color: "var(--accent-expenses-text)" } as React.CSSProperties,
          addBtnClass: "btn-accent-expenses-soft",
          backBtnClass: "back-btn-expenses",
        }
      : activeTab === "installments"
      ? {
          hairlineClass: "via-purple-400/65",
          hairlineStyle: undefined,
          glowStyle: "radial-gradient(circle, rgba(168,85,247,0.16) 0%, transparent 70%)",
          iconBoxClass: "bg-purple-500/10 border-purple-500/25 text-purple-400",
          iconBoxStyle: undefined,
          totalTextClass: "text-purple-300",
          totalTextStyle: undefined,
          addBtnClass: "bg-purple-500/15 hover:bg-purple-500/25 border-purple-500/30 text-purple-300",
          backBtnClass: "hover:border-purple-500/40 hover:text-purple-300",
        }
      : {
          hairlineClass: "",
          hairlineStyle: {
            background: "linear-gradient(90deg, transparent, rgba(var(--accent-planning-rgb), 0.7), transparent)",
          } as React.CSSProperties,
          glowStyle: "radial-gradient(circle, var(--accent-planning-glow) 0%, transparent 70%)",
          iconBoxClass: "",
          iconBoxStyle: {
            backgroundColor: "var(--accent-planning-bg-soft)",
            borderColor: "var(--accent-planning-border)",
            color: "var(--accent-planning-text)",
          } as React.CSSProperties,
          totalTextClass: "",
          totalTextStyle: { color: "var(--accent-planning-text)" } as React.CSSProperties,
          addBtnClass: "btn-accent-planning-soft",
          backBtnClass: "back-btn-planning",
        };

  const sharedLayoutTransition = {
    layout: { duration: 0.34, ease: [0.22, 1, 0.36, 1] as const },
  };

  return (
    <>
      <motion.section
        key={activeTab}
        id="home-section-viewer"
        layoutId={`bento-card-${activeTab}`}
        transition={sharedLayoutTransition}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
        style={{ borderRadius: 0, willChange: "transform, opacity" }}
        className={`fixed inset-0 z-[35] bg-slate-950 overflow-y-auto overflow-x-hidden overscroll-x-none overscroll-contain pb-32 sm:pb-36 ${
          isMonthSwipeEnabled ? "touch-pan-y" : ""
        }`}
      >
        {/* Hairline superior e glow leve mantendo a cor de destaque do card */}
        <div
          aria-hidden="true"
          style={accentTheme.hairlineStyle}
          className={`fixed inset-x-0 top-0 h-[2px] ${
            accentTheme.hairlineClass ? `bg-gradient-to-r from-transparent ${accentTheme.hairlineClass} to-transparent` : ""
          } pointer-events-none z-20`}
        />
        <div
          aria-hidden="true"
          style={{ background: accentTheme.glowStyle }}
          className="pointer-events-none fixed -top-24 right-[-4rem] w-80 h-80 rounded-full"
        />

        <div className="relative max-w-4xl mx-auto px-3.5 sm:px-6 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-6 space-y-5">
          {/* CABEÇALHO DO CONTEÚDO EXPANDIDO */}
          <div className="bg-slate-900 rounded-3xl border border-slate-800/80 p-4 sm:p-6 shadow-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {onBackToHome && (
                <button
                  type="button"
                  onClick={onBackToHome}
                  className={`min-h-[44px] min-w-[44px] rounded-2xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 flex items-center justify-center transition-colors cursor-pointer shrink-0 active:scale-95 ${accentTheme.backBtnClass}`}
                  title="Voltar para o Início"
                  aria-label="Voltar para o Início"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}

              <div
                key={`icon-${activeTab}`}
                style={accentTheme.iconBoxStyle}
                className={`bento-icon-enter w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${accentTheme.iconBoxClass}`}
              >
                {activeTab === "expenses" ? (
                  <TrendingDown className="w-5 h-5 stroke-[2.2]" />
                ) : activeTab === "installments" ? (
                  <Layers className="w-5 h-5 stroke-[2.2]" />
                ) : (
                  <Target className="w-5 h-5 stroke-[2.2]" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <h2 className="text-base sm:text-xl font-black text-white leading-tight">
                  {activeTab === "expenses" && "Despesas do Mês"}
                  {activeTab === "planning" && "Metas & Reservas"}
                  {activeTab === "installments" && "Parcelas Ativas"}
                </h2>
                {isMonthSwipeEnabled ? (
                  <div className="flex items-center gap-1.5 mt-1">
                    <button
                      type="button"
                      onClick={onPrevMonth}
                      className="p-1 rounded-lg bg-slate-800/70 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                      title="Mês anterior"
                      aria-label="Mês anterior"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <p className="text-xs sm:text-sm text-slate-200 font-semibold whitespace-nowrap">
                      {monthLabel}
                    </p>
                    <button
                      type="button"
                      onClick={onNextMonth}
                      className="p-1 rounded-lg bg-slate-800/70 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                      title="Próximo mês"
                      aria-label="Próximo mês"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm text-slate-400 font-medium mt-0.5">
                    {monthLabel}
                  </p>
                )}
              </div>
            </div>

            {/* TOTAL */}
            <div className="flex items-center justify-between sm:block sm:text-right pt-2.5 sm:pt-0 border-t sm:border-t-0 border-slate-800/70 shrink-0">
              <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 block leading-tight">
                {activeTab === "installments"
                  ? showAllInstallments
                    ? "Total Restante Geral"
                    : "Dívida Restante no Mês"
                  : "Total"}
              </span>
              <div
                style={accentTheme.totalTextStyle}
                className={`text-base sm:text-xl font-black font-mono tabular-nums leading-tight ${accentTheme.totalTextClass}`}
              >
                R${" "}
                <AnimatedNumber
                  value={
                    activeTab === "expenses"
                      ? expensesTotal
                      : activeTab === "planning"
                      ? planningTotal
                      : installmentsDebtTotal
                  }
                  decimals={2}
                />
              </div>
            </div>
          </div>

          <div key={activeTab} className="tela-nova space-y-5">
            <motion.div style={{ x: isMonthSwipeEnabled ? dragX : 0 }}>
              <AnimatePresence mode="wait" custom={slideDirection} initial={false}>
                <motion.div
                  key={`${activeTab}-${selectedMonth}`}
                  custom={slideDirection}
                  variants={{
                    enter: (dir: number) => ({
                      x: dir > 0 ? 36 : -36,
                      opacity: 0,
                    }),
                    center: {
                      x: 0,
                      opacity: 1,
                    },
                    exit: (dir: number) => ({
                      x: dir > 0 ? -36 : 36,
                      opacity: 0,
                    }),
                  }}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.18, ease: [0.25, 1, 0.5, 1] }}
                  className="space-y-5"
                >
            {/* BARRA DE PROGRESSO DO MODO CHECKLIST */}
            {isChecklistActive && currentList.length > 0 && (() => {
              const checkedCount = currentList.filter((item) =>
                isTransactionChecked(item, selectedMonth)
              ).length;
              const totalCount = currentList.length;
              const pct = totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;
              return (
                <div className="bg-slate-900/90 border border-slate-800/80 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      style={
                        activeTab === "planning"
                          ? {
                              backgroundColor: "var(--accent-planning-bg-soft)",
                              borderColor: "var(--accent-planning-border)",
                              color: "var(--accent-planning-text)",
                            }
                          : undefined
                      }
                      className={`p-1.5 rounded-lg border shrink-0 ${
                        activeTab === "planning"
                          ? ""
                          : "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                      }`}
                    >
                      <ListChecks className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        Modo Checklist
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {checkedCount} de {totalCount}{" "}
                        {checkedCount === 1 ? "marcado" : "marcados"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="w-24 sm:w-32 h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                      <div
                        className={`h-full transition-all duration-300 ${
                          activeTab === "planning" ? "" : "bg-emerald-500"
                        }`}
                        style={{
                          width: `${pct}%`,
                          ...(activeTab === "planning"
                            ? { backgroundColor: "var(--accent-planning)" }
                            : {}),
                        }}
                      />
                    </div>
                    <span
                      style={
                        activeTab === "planning"
                          ? { color: "var(--accent-planning-text)" }
                          : undefined
                      }
                      className={`text-xs font-mono font-black tabular-nums ${
                        activeTab === "planning" ? "" : "text-emerald-400"
                      }`}
                    >
                      {pct}%
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* LISTAGEM DOS ITENS COM CASCATA SUAVE (.item) */}
            {currentList.length === 0 ? (
              <div
                style={{ "--i": 1 } as React.CSSProperties}
                className="item py-12 text-center text-slate-400 bg-slate-900 rounded-3xl border border-slate-800/80 p-6 space-y-3"
              >
                <p className="text-sm font-medium">Nenhum registro encontrado nesta categoria.</p>
                <button
                  type="button"
                  onClick={() => {
                    onAddTransaction(
                      activeTab === "expenses"
                        ? "left"
                        : activeTab === "planning"
                        ? "right"
                        : "bottom_left"
                    );
                  }}
                  className={`inline-flex items-center gap-1.5 text-xs font-bold px-4 py-2.5 rounded-xl border cursor-pointer transition-colors ${accentTheme.addBtnClass}`}
                >
                  <Plus className="w-4 h-4" /> Adicionar Primeiro Item
                </button>
              </div>
            ) : (
              <div className="bg-slate-900 rounded-3xl border border-slate-800/80 overflow-hidden isolate shadow-xl">
                {currentList.map((t, index) => {
                  const isInst = isBottomSec(t.tableSection);
                  const remainingCount = isInst ? getRemainingInstallments(t, selectedMonth) : 0;
                  const currentNum = isInst ? getInstallmentCurrentNumber(t, selectedMonth) : 0;
                  const meta = isInst ? getInstallmentMeta(t) : null;
                  const isFinished = isInst && remainingCount === 0;
                  const remainingBalance = t.amount * remainingCount;
                  const itemChecked = isChecklistActive && isTransactionChecked(t, selectedMonth);

                  const accentStripeClass = t.isDiscount
                    ? "stripe-accent-income"
                    : activeTab === "planning"
                    ? "stripe-accent-planning"
                    : t.isOrangeHighlight
                    ? "bg-amber-500"
                    : isInst && activeTab === "expenses"
                    ? "bg-purple-500"
                    : t.isRecurring && activeTab === "expenses"
                    ? "bg-sky-500"
                    : activeTab === "installments"
                    ? isFinished
                      ? "bg-slate-600"
                      : "bg-purple-500/60 group-hover:bg-purple-500"
                    : "stripe-accent-expenses";

                  const rowTintClass = t.isDiscount
                    ? ""
                    : activeTab === "planning"
                    ? ""
                    : t.isOrangeHighlight
                    ? "bg-amber-500/5"
                    : isInst && activeTab === "expenses"
                    ? "bg-purple-500/5"
                    : t.isRecurring && activeTab === "expenses"
                    ? "bg-sky-500/[0.04]"
                    : activeTab === "installments" && isFinished
                    ? "bg-slate-900/40 opacity-60"
                    : "";

                  const usePlanningPriceColor = activeTab === "planning";
                  const useExpensePriceColor =
                    !t.isDiscount &&
                    !(t.isOrangeHighlight && activeTab === "expenses") &&
                    activeTab !== "planning" &&
                    !(isInst && activeTab === "expenses") &&
                    activeTab !== "installments";

                  return (
                    <div
                      key={t.id}
                      style={{
                        "--i": index,
                        ...(t.isDiscount
                          ? { backgroundColor: "rgba(var(--accent-income-rgb), 0.05)" }
                          : {}),
                      } as React.CSSProperties}
                      onClick={() => setSelectedTransactionForDetail(t)}
                      className={`item relative p-3.5 sm:p-4 pl-4 sm:pl-5 border-b border-slate-800/80 last:border-b-0 flex items-center justify-between gap-3 hover:bg-slate-800/50 active:bg-slate-800/70 transition-colors cursor-pointer group ${rowTintClass} ${
                        itemChecked ? "opacity-65" : ""
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 inset-y-0 w-1 transition-colors pointer-events-none ${accentStripeClass}`}
                      />
                      {isChecklistActive && (
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={itemChecked}
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateTransaction(t.id, getToggleCheckedUpdates(t, selectedMonth));
                          }}
                          style={
                            itemChecked && activeTab === "planning"
                              ? {
                                  backgroundColor: "var(--accent-planning)",
                                  borderColor: "var(--accent-planning-border-strong)",
                                  color: "var(--accent-planning-contrast)",
                                  boxShadow: "0 2px 8px rgba(var(--accent-planning-rgb), 0.25)",
                                }
                              : undefined
                          }
                          className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-all cursor-pointer active:scale-90 ${
                            itemChecked
                              ? activeTab === "planning"
                                ? ""
                                : "bg-emerald-500 border-emerald-400 text-slate-950 shadow-sm shadow-emerald-500/20"
                              : "bg-slate-950 border-slate-700 hover:border-slate-500 text-transparent"
                          }`}
                          title={itemChecked ? "Desmarcar item" : "Marcar como concluído"}
                          aria-label={itemChecked ? `Desmarcar ${t.description}` : `Marcar ${t.description}`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </button>
                      )}
                      {/* Miniatura à esquerda do título para Planejamento & Metas */}
                      {activeTab === "planning" &&
                        (t.imageUrl ? (
                          <img
                            src={t.imageUrl}
                            alt={t.description}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-xl object-cover border border-slate-700/80 shadow-md shrink-0 self-center"
                            loading="lazy"
                          />
                        ) : (
                          <div
                            style={{
                              backgroundColor: "var(--accent-planning-bg-soft)",
                              borderColor: "var(--accent-planning-border)",
                              color: "var(--accent-planning-text)",
                            }}
                            className="w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 self-center"
                          >
                            <Target className="w-5 h-5" />
                          </div>
                        ))}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-sm font-bold transition-colors ${
                              itemChecked
                                ? "line-through text-slate-400"
                                : `text-white ${
                                    t.isDiscount
                                      ? "row-title-income"
                                      : activeTab === "planning"
                                      ? "row-title-planning"
                                      : t.isOrangeHighlight
                                      ? "group-hover:text-amber-300"
                                      : isInst && activeTab === "expenses"
                                      ? "group-hover:text-purple-400"
                                      : t.isRecurring && activeTab === "expenses"
                                      ? "group-hover:text-sky-300"
                                      : activeTab === "installments"
                                      ? "group-hover:text-purple-400"
                                      : "row-title-expenses"
                                  }`
                            }`}
                          >
                            {t.description}
                          </span>
                          {activeTab === "planning" && stripMetaFromNote(t.note) && (
                            <span
                              style={{
                                backgroundColor: "var(--accent-planning-bg-soft)",
                                borderColor: "var(--accent-planning-border)",
                                color: "var(--accent-planning-text)",
                              }}
                              className="text-[10px] border px-2 py-0.5 rounded-md font-mono"
                            >
                              {stripMetaFromNote(t.note)}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-[10px] bg-slate-800 text-slate-300 border border-slate-700 px-2 py-0.5 rounded-full font-medium">
                            {t.category || "Outros"}
                          </span>
                          {activeTab === "planning" &&
                            (() => {
                              const linkCount = getTransactionProductUrls(t).length;
                              if (linkCount === 0) return null;
                              return (
                                <span
                                  style={{
                                    backgroundColor: "var(--accent-planning-bg-soft)",
                                    borderColor: "var(--accent-planning-border)",
                                    color: "var(--accent-planning-text)",
                                  }}
                                  className="inline-flex items-center gap-1 text-[10px] border px-2 py-0.5 rounded-full font-semibold"
                                >
                                  <Link2 className="w-2.5 h-2.5" />
                                  {linkCount === 1 ? "Link salvo" : `${linkCount} links salvos`}
                                </span>
                              );
                            })()}
                          {activeTab === "installments" && (
                            <span className="text-[10px] text-slate-400 font-mono">
                              {remainingCount > 0 ? (
                                <>
                                  {currentNum > 0 && meta && (
                                    <span className="text-purple-300 font-bold mr-1.5">
                                      Parcela {currentNum} de {meta.totalInstallments}
                                    </span>
                                  )}
                                  (Restam: {remainingCount}x)
                                </>
                              ) : (
                                <span className="text-emerald-400 font-bold">✓ Quitada</span>
                              )}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-right flex items-center gap-3 sm:gap-4 shrink-0">
                        <div>
                          <div
                            style={
                              t.isDiscount
                                ? { color: "var(--accent-income-text)" }
                                : usePlanningPriceColor
                                ? { color: "var(--accent-planning-text)" }
                                : useExpensePriceColor
                                ? { color: "var(--accent-expenses-text)" }
                                : undefined
                            }
                            className={`text-sm sm:text-base font-black font-mono tabular-nums ${
                              t.isDiscount
                                ? ""
                                : t.isOrangeHighlight && activeTab === "expenses"
                                ? "text-amber-300"
                                : activeTab === "planning"
                                ? ""
                                : isInst && activeTab === "expenses"
                                ? "text-purple-300"
                                : activeTab === "installments"
                                ? "text-purple-300"
                                : ""
                            }`}
                          >
                            {t.isDiscount ? "+ " : ""}
                            R${" "}
                            {(typeof t.amount === "number" && !isNaN(t.amount) ? t.amount : 0).toLocaleString("pt-BR", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </div>
                          {activeTab === "installments" && (
                            <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                              Saldo: R${" "}
                              {(typeof remainingBalance === "number" && !isNaN(remainingBalance)
                                ? remainingBalance
                                : 0
                              ).toLocaleString("pt-BR", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {activeTab === "planning" && (
                            <ProductLinksQuickAction
                              urls={getTransactionProductUrls(t)}
                              itemTitle={t.description}
                            />
                          )}
                          <div className="hidden sm:flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedTransactionForDetail(t);
                              }}
                              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer"
                              title="Editar item"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteTransaction(t.id);
                              }}
                              className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-slate-800 cursor-pointer"
                              title="Excluir item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* FILTRO DE PARCELAS NO FINAL DA CAIXA DE PARCELAS */}
            {activeTab === "installments" && (
              <div
                style={{ "--i": Math.min(currentList.length, 10) } as React.CSSProperties}
                className="item bg-slate-900 rounded-2xl border border-slate-800/80 p-4 flex flex-col sm:flex-row items-center justify-between gap-3"
              >
                <span className="text-xs text-slate-400 font-medium text-center sm:text-left">
                  Visualizar parcelas cadastradas:
                </span>
                <div className="flex items-center bg-slate-950 p-1 rounded-2xl border border-slate-800 text-xs font-bold shadow-inner">
                  <button
                    type="button"
                    onClick={() => setShowAllInstallments(false)}
                    className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                      !showAllInstallments
                        ? "bg-purple-600 text-white shadow-sm"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                    title="Mostrar apenas parcelas com vencimento ativo neste mês"
                  >
                    Ativas ({activeInstallmentsThisMonth.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAllInstallments(true)}
                    className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                      showAllInstallments
                        ? "bg-purple-600 text-white shadow-sm"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                    title="Mostrar todas as parcelas cadastradas (ativas e quitadas)"
                  >
                    Todas ({allInstallments.length})
                  </button>
                </div>
              </div>
            )}
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </div>
        </div>
      </motion.section>

      {/* MODAL DE DETALHES AO CLICAR EM QUALQUER ITEM */}
      {selectedTransactionForDetail && (
        <TransactionDetailModal
          transaction={
            transactions.find((item) => item.id === selectedTransactionForDetail.id) ||
            selectedTransactionForDetail
          }
          isOpen={!!selectedTransactionForDetail}
          onClose={() => setSelectedTransactionForDetail(null)}
          onUpdateTransaction={onUpdateTransaction}
          onDeleteTransaction={(id) => {
            onDeleteTransaction(id);
            setSelectedTransactionForDetail(null);
          }}
          categories={categories}
          selectedMonth={selectedMonth}
        />
      )}
    </>
  );
}
