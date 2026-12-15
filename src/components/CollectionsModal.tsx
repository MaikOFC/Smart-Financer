import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  Edit3,
  HandCoins,
  Plus,
  Trash2,
  User,
  X,
} from "lucide-react";
import { DebtCollection } from "../types";
import { useModalBackHandler } from "../hooks/useBackNavigation";
import { formatCollectionDate, sortCollections } from "../utils/collectionUtils";

interface CollectionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  collections: DebtCollection[];
  onSaveCollections: (next: DebtCollection[]) => void;
  initialMode?: "list" | "create";
}

export default function CollectionsModal({
  isOpen,
  onClose,
  collections,
  onSaveCollections,
  initialMode = "list",
}: CollectionsModalProps) {
  useModalBackHandler(isOpen, onClose, "collections_modal");

  const [view, setView] = useState<"list" | "form">(initialMode === "create" ? "form" : "list");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<"all" | "pending" | "paid">("all");

  // Form fields
  const [personName, setPersonName] = useState("");
  const [amountStr, setAmountStr] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setPersonName("");
    setAmountStr("");
    setDescription("");
    setDueDate("");
    setFormError(null);
  };

  useEffect(() => {
    if (isOpen) {
      if (initialMode === "create") {
        resetForm();
        setView("form");
      } else {
        setView("list");
      }
    }
  }, [isOpen, initialMode]);

  const sortedCollections = useMemo(() => sortCollections(collections), [collections]);

  const pendingItems = useMemo(
    () => sortedCollections.filter((c) => !c.isPaid),
    [sortedCollections]
  );
  const paidItems = useMemo(
    () => sortedCollections.filter((c) => c.isPaid),
    [sortedCollections]
  );

  const totalPending = useMemo(
    () => pendingItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
    [pendingItems]
  );
  const totalPaid = useMemo(
    () => paidItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
    [paidItems]
  );

  const visibleItems = useMemo(() => {
    if (filterTab === "pending") return pendingItems;
    if (filterTab === "paid") return paidItems;
    return sortedCollections;
  }, [filterTab, pendingItems, paidItems, sortedCollections]);

  const openCreateForm = () => {
    resetForm();
    setView("form");
  };

  const openEditForm = (item: DebtCollection) => {
    setEditingId(item.id);
    setPersonName(item.personName);
    setAmountStr(item.amount > 0 ? String(item.amount) : "");
    setDescription(item.description || "");
    setDueDate(item.dueDate || "");
    setFormError(null);
    setView("form");
  };

  const handleTogglePaid = (id: string) => {
    const nowIso = new Date().toISOString();
    onSaveCollections(
      collections.map((item) =>
        item.id === id
          ? {
              ...item,
              isPaid: !item.isPaid,
              paidAt: !item.isPaid ? nowIso : undefined,
            }
          : item
      )
    );
  };

  const handleDelete = (id: string) => {
    onSaveCollections(collections.filter((item) => item.id !== id));
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = personName.trim();
    if (!cleanName) {
      setFormError("Informe o nome da pessoa que está devendo.");
      return;
    }

    const parsedAmount = parseFloat(amountStr.replace(",", "."));
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError("Informe um valor válido maior que zero.");
      return;
    }

    const cleanDueDate = dueDate.trim();
    if (cleanDueDate && !/^\d{4}-\d{2}-\d{2}$/.test(cleanDueDate)) {
      setFormError("Data inválida.");
      return;
    }

    if (editingId) {
      onSaveCollections(
        collections.map((item) =>
          item.id === editingId
            ? {
                ...item,
                personName: cleanName,
                amount: parsedAmount,
                description: description.trim() || undefined,
                dueDate: cleanDueDate || undefined,
              }
            : item
        )
      );
    } else {
      const created: DebtCollection = {
        id: `col-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        personName: cleanName,
        amount: parsedAmount,
        description: description.trim() || undefined,
        dueDate: cleanDueDate || undefined,
        isPaid: false,
        createdAt: new Date().toISOString(),
      };
      onSaveCollections([created, ...collections]);
    }

    resetForm();
    setView("list");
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
            {/* Mobile drag handle */}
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
                    title="Voltar para cobranças"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                ) : (
                  <div className="w-10 h-10 rounded-2xl bg-teal-500/15 border border-teal-500/30 text-teal-400 flex items-center justify-center shrink-0">
                    <HandCoins className="w-5 h-5" />
                  </div>
                )}

                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-bold text-white truncate">
                    {view === "form"
                      ? editingId
                        ? "Editar Cobrança"
                        : "Nova Cobrança"
                      : "Cobranças & Confirmações"}
                  </h2>
                  <p className="text-[11px] text-slate-400 truncate">
                    {view === "form"
                      ? "Informe quem deve e o valor a receber"
                      : "Marque a caixinha quando confirmar o pagamento"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {view === "list" && (
                  <button
                    type="button"
                    onClick={openCreateForm}
                    className="min-h-[44px] px-3.5 rounded-2xl bg-teal-500 hover:bg-teal-400 active:scale-95 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>Nova</span>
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
                  {/* Totals summary */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-1">
                      <span className="text-[11px] font-semibold text-slate-400 block">
                        Pendente a receber ({pendingItems.length})
                      </span>
                      <div className="text-base sm:text-lg font-black font-mono tabular-nums text-teal-400">
                        R$ {formatCurrency(totalPending)}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-1">
                      <span className="text-[11px] font-semibold text-slate-400 block">
                        Recebido ({paidItems.length})
                      </span>
                      <div className="text-base sm:text-lg font-black font-mono tabular-nums text-emerald-400">
                        R$ {formatCurrency(totalPaid)}
                      </div>
                    </div>
                  </div>

                  {/* Filter tabs */}
                  {collections.length > 0 && (
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-950/70 border border-slate-800">
                      {[
                        { id: "all" as const, label: `Todos (${collections.length})` },
                        { id: "pending" as const, label: `Pendentes (${pendingItems.length})` },
                        { id: "paid" as const, label: `Recebidos (${paidItems.length})` },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setFilterTab(tab.id)}
                          className={`min-h-[38px] px-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                            filterTab === tab.id
                              ? "bg-slate-800 text-white shadow-sm"
                              : "text-slate-400 hover:text-white"
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Empty state */}
                  {collections.length === 0 ? (
                    <div className="py-10 px-4 text-center space-y-3.5 bg-slate-950/40 border border-slate-800/80 rounded-3xl">
                      <div className="w-12 h-12 rounded-2xl bg-teal-500/10 border border-teal-500/25 text-teal-400 flex items-center justify-center mx-auto">
                        <HandCoins className="w-6 h-6" />
                      </div>
                      <div className="space-y-1 max-w-xs mx-auto">
                        <h3 className="text-sm font-bold text-white">
                          Nenhuma cobrança registrada
                        </h3>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          Anote quem te deve e o valor. Enquanto a caixinha estiver vazia, o pagamento fica como pendente.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={openCreateForm}
                        className="min-h-[44px] px-5 rounded-2xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer shadow-md"
                      >
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                        Registrar primeira cobrança
                      </button>
                    </div>
                  ) : visibleItems.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400 bg-slate-950/40 border border-slate-800/70 rounded-2xl">
                      {filterTab === "pending"
                        ? "Nenhum pagamento pendente no momento."
                        : "Nenhum recebimento confirmado ainda."}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {visibleItems.map((item) => (
                        <div
                          key={item.id}
                          className={`p-3.5 sm:p-4 rounded-2xl border transition-colors ${
                            item.isPaid
                              ? "bg-slate-950/40 border-emerald-500/25 opacity-80"
                              : "bg-slate-950/75 border-slate-800 hover:border-teal-500/40"
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            {/* Caixinha de Confirmação (Checkbox) */}
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={item.isPaid}
                              aria-label={
                                item.isPaid
                                  ? `Desmarcar pagamento recebido de ${item.personName}`
                                  : `Confirmar pagamento recebido de ${item.personName}`
                              }
                              onClick={() => handleTogglePaid(item.id)}
                              className="min-w-[44px] min-h-[44px] -ml-1.5 -mt-1 flex items-center justify-center rounded-xl cursor-pointer group shrink-0"
                              title={
                                item.isPaid
                                  ? "Pagamento confirmado (clique para voltar a pendente)"
                                  : "Caixinha vazia — clique para confirmar recebimento"
                              }
                            >
                              <span
                                className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${
                                  item.isPaid
                                    ? "bg-emerald-500 border-emerald-500 text-slate-950 shadow-sm"
                                    : "bg-transparent border-slate-500 group-hover:border-teal-400"
                                }`}
                              >
                                {item.isPaid && <Check className="w-4 h-4 stroke-[3]" />}
                              </span>
                            </button>

                            {/* Pessoa, status e descrição */}
                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h4
                                    className={`text-sm font-bold leading-snug break-words ${
                                      item.isPaid
                                        ? "text-slate-300 line-through"
                                        : "text-white"
                                    }`}
                                  >
                                    {item.personName}
                                  </h4>
                                  <p
                                    className={`text-[11px] font-semibold mt-0.5 ${
                                      item.isPaid ? "text-emerald-400" : "text-amber-400"
                                    }`}
                                  >
                                    {item.isPaid
                                      ? `Recebido${item.paidAt ? ` · ${formatCollectionDate(item.paidAt.slice(0, 10))}` : ""}`
                                      : "Pagamento pendente"}
                                    {item.dueDate
                                      ? ` · Combinado: ${formatCollectionDate(item.dueDate)}`
                                      : ""}
                                  </p>
                                </div>

                                <div className="text-right shrink-0">
                                  <span
                                    className={`text-sm sm:text-base font-black font-mono tabular-nums ${
                                      item.isPaid ? "text-emerald-400" : "text-teal-300"
                                    }`}
                                  >
                                    R$ {formatCurrency(item.amount)}
                                  </span>
                                </div>
                              </div>

                              {item.description && (
                                <p className="text-xs text-slate-400 leading-relaxed break-words">
                                  {item.description}
                                </p>
                              )}

                              <div className="flex items-center justify-end gap-1 pt-1">
                                <button
                                  type="button"
                                  onClick={() => openEditForm(item)}
                                  className="min-w-[40px] min-h-[38px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                                  title="Editar cobrança"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(item.id)}
                                  className="min-w-[40px] min-h-[38px] rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                  title="Excluir cobrança"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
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

                  {/* Quem é a pessoa */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="col-person"
                      className="text-xs font-bold text-slate-300 flex items-center gap-1.5"
                    >
                      <User className="w-3.5 h-3.5 text-teal-400" />
                      <span>Quem é a pessoa?</span>
                    </label>
                    <input
                      id="col-person"
                      type="text"
                      required
                      maxLength={100}
                      value={personName}
                      onChange={(e) => setPersonName(e.target.value)}
                      placeholder="Ex.: João Silva, Maria, Pedro..."
                      className="w-full min-h-[46px] bg-slate-950 border border-slate-800 rounded-2xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
                    />
                  </div>

                  {/* Valor devido */}
                  <div className="space-y-1.5">
                    <label htmlFor="col-amount" className="text-xs font-bold text-slate-300 block">
                      Valor que a pessoa te deve (R$)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-slate-400">
                        R$
                      </span>
                      <input
                        id="col-amount"
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        inputMode="decimal"
                        value={amountStr}
                        onChange={(e) => setAmountStr(e.target.value)}
                        placeholder="0,00"
                        className="w-full min-h-[46px] bg-slate-950 border border-slate-800 rounded-2xl pl-10 pr-3.5 py-2.5 text-sm font-mono font-bold tabular-nums text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
                      />
                    </div>
                  </div>

                  {/* Motivo / Descrição */}
                  <div className="space-y-1.5">
                    <label htmlFor="col-desc" className="text-xs font-bold text-slate-300 block">
                      Motivo / Descrição <span className="text-slate-500 font-normal">(opcional)</span>
                    </label>
                    <input
                      id="col-desc"
                      type="text"
                      maxLength={240}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Ex.: Parte do jantar, empréstimo Pix, Uber..."
                      className="w-full min-h-[46px] bg-slate-950 border border-slate-800 rounded-2xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
                    />
                  </div>

                  {/* Data combinada (opcional) */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="col-date"
                      className="text-xs font-bold text-slate-300 flex items-center gap-1.5"
                    >
                      <Calendar className="w-3.5 h-3.5 text-teal-400" />
                      <span>Data combinada <span className="text-slate-500 font-normal">(opcional)</span></span>
                    </label>
                    <input
                      id="col-date"
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full min-h-[46px] bg-slate-950 border border-slate-800 rounded-2xl px-3.5 py-2.5 text-sm font-mono text-white focus:outline-none focus:border-teal-500"
                    />
                  </div>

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
                      className="flex-1 min-h-[48px] px-5 rounded-2xl bg-teal-500 hover:bg-teal-400 active:scale-[0.98] text-slate-950 text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-teal-500/20"
                    >
                      <HandCoins className="w-4 h-4 stroke-[2.5]" />
                      <span>{editingId ? "Salvar alterações" : "Salvar cobrança"}</span>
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
