import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Tag,
  Calendar,
  Wallet,
  Star,
  Edit2,
  Trash2,
  Check,
  FileText,
  DollarSign,
  AlertCircle,
  Percent,
  TrendingUp,
  Layers,
  ChevronRight,
  Clock,
  Sparkles,
  Image as ImageIcon,
  Repeat,
  Link2,
  ExternalLink,
  Plus,
} from "lucide-react";
import { Transaction } from "../types";
import { useModalBackHandler } from "../hooks/useBackNavigation";
import ImagePickerModal from "./ImagePickerModal";
import { normalizeSafeHttpUrl, formatUrlDisplayHost, getTransactionProductUrls } from "../utils/urlUtils";
import {
  getInstallmentMeta,
  getRemainingInstallments,
  getInstallmentCurrentNumber,
  stripMetaFromNote,
  isInstallmentActiveInMonth,
} from "../utils/installmentUtils";

interface TransactionDetailModalProps {
  transaction: Transaction | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateTransaction: (id: string, updatedFields: Partial<Transaction>) => void;
  onDeleteTransaction: (id: string) => void;
  categories: string[];
  selectedMonth: string;
}

export default function TransactionDetailModal({
  transaction,
  isOpen,
  onClose,
  onUpdateTransaction,
  onDeleteTransaction,
  categories,
  selectedMonth,
}: TransactionDetailModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editDesc, setEditDesc] = useState("");
  const [editAmountStr, setEditAmountStr] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editImageUrl, setEditImageUrl] = useState("");
  const [editProductUrls, setEditProductUrls] = useState<string[]>([""]);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [editIsHighlight, setEditIsHighlight] = useState(false);
  const [editIsDiscount, setEditIsDiscount] = useState(false);
  const [editIsRecurring, setEditIsRecurring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Intercepta o botão voltar do celular para fechar os detalhes
  useModalBackHandler(isOpen, onClose, "transaction_detail_modal");

  useEffect(() => {
    if (transaction) {
      setEditDesc(transaction.description || "");
      setEditAmountStr(transaction.amount !== undefined ? String(transaction.amount) : "0");
      setEditCategory(transaction.category || "Outros");
      setEditDate(transaction.date || "");
      setEditNote(stripMetaFromNote(transaction.note));
      setEditImageUrl(transaction.imageUrl || "");
      const existingUrls = getTransactionProductUrls(transaction);
      setEditProductUrls(existingUrls.length > 0 ? existingUrls : [""]);
      setIsImageModalOpen(false);
      setEditIsHighlight(!!transaction.isOrangeHighlight);
      setEditIsDiscount(!!transaction.isDiscount);
      setEditIsRecurring(!!transaction.isRecurring);
      setIsEditing(false);
      setError(null);
    }
  }, [transaction]);

  if (!isOpen || !transaction) return null;

  const rawSection = String(transaction.tableSection || "");
  const isLeftExpenseSection =
    rawSection === "left" ||
    rawSection === "esquerda" ||
    rawSection === "despesas";
  const isRightPlanningSection =
    rawSection === "right" ||
    rawSection === "direito" ||
    rawSection === "direita" ||
    rawSection === "planejamento";
  const isInst = transaction.tableSection === "bottom_left";
  const instMeta = isInst ? getInstallmentMeta(transaction) : null;
  const remainingCount = isInst ? getRemainingInstallments(transaction, selectedMonth) : 0;
  const currentNumber = isInst ? getInstallmentCurrentNumber(transaction, selectedMonth) : 0;
  const isActiveThisMonth = isInst ? isInstallmentActiveInMonth(transaction, selectedMonth) : false;
  const cleanUserNote = stripMetaFromNote(transaction.note);
  const safeProductUrls = getTransactionProductUrls(transaction);

  const getSectionLabel = (sec: string) => {
    if (sec === "left" || sec === "despesas" || sec === "esquerda") {
      return transaction.isRecurring
        ? { label: "Despesa Recorrente", color: "text-sky-400 bg-sky-500/10 border-sky-500/20" }
        : { label: "Despesa Mensal", color: "text-rose-400 bg-rose-500/10 border-rose-500/20" };
    }
    if (sec === "right" || sec === "direito" || sec === "direita" || sec === "planejamento") {
      return { label: "Planejamento Futuro", color: "text-teal-400 bg-teal-500/10 border-teal-500/20" };
    }
    return { label: "Parcela / Empréstimo", color: "text-purple-400 bg-purple-500/10 border-purple-500/20" };
  };

  const sectionInfo = getSectionLabel(transaction.tableSection);

  const handleSave = () => {
    const trimmed = editDesc.trim();
    if (!trimmed) {
      setError("O nome do item não pode estar vazio.");
      return;
    }

    const parsedAmount = parseFloat(editAmountStr) || 0;

    let finalNote = editNote.trim();
    if (isInst && instMeta) {
      const metaTag = `[meta:start=${instMeta.startDate},total=${instMeta.totalInstallments}]`;
      finalNote = finalNote ? `${finalNote} ${metaTag}` : metaTag;
    }

    const finalProductUrls: string[] = [];
    const seenUrls = new Set<string>();
    for (let i = 0; i < editProductUrls.length; i++) {
      const raw = editProductUrls[i].trim();
      if (!raw) continue;
      const normalized = normalizeSafeHttpUrl(raw);
      if (!normalized) {
        setError(
          editProductUrls.length > 1
            ? `Informe um link válido no Link ${i + 1} (ex: https://loja.com.br/produto).`
            : "Informe um link válido (ex: https://loja.com.br/produto)."
        );
        return;
      }
      if (!seenUrls.has(normalized)) {
        seenUrls.add(normalized);
        finalProductUrls.push(normalized);
      }
    }

    const finalRecurring = isLeftExpenseSection && !editIsDiscount ? editIsRecurring : false;

    onUpdateTransaction(transaction.id, {
      description: trimmed,
      amount: parsedAmount,
      category: editCategory,
      date: editDate,
      note: finalNote,
      imageUrl: editImageUrl ? editImageUrl.trim() : "",
      productUrl: finalProductUrls[0] || "",
      productUrls: finalProductUrls,
      isOrangeHighlight: editIsHighlight,
      isDiscount: editIsDiscount,
      isRecurring: finalRecurring,
    });

    setIsEditing(false);
    setError(null);
  };

  const handleToggleHighlight = () => {
    const newVal = !transaction.isOrangeHighlight;
    onUpdateTransaction(transaction.id, {
      isOrangeHighlight: newVal,
      isDiscount: newVal ? false : transaction.isDiscount,
    });
    setEditIsHighlight(newVal);
  };

  const handleToggleDiscount = () => {
    const newVal = !transaction.isDiscount;
    onUpdateTransaction(transaction.id, {
      isDiscount: newVal,
      isOrangeHighlight: newVal ? false : transaction.isOrangeHighlight,
      isRecurring: newVal ? false : transaction.isRecurring,
    });
    setEditIsDiscount(newVal);
    if (newVal) setEditIsRecurring(false);
  };

  const handleToggleRecurring = () => {
    if (!isLeftExpenseSection) return;
    const newVal = !transaction.isRecurring;
    onUpdateTransaction(transaction.id, {
      isRecurring: newVal,
      isDiscount: newVal ? false : transaction.isDiscount,
    });
    setEditIsRecurring(newVal);
    if (newVal) setEditIsDiscount(false);
  };

  const handleDelete = () => {
    onDeleteTransaction(transaction.id);
    onClose();
  };

  // Formatted date
  const formatDateDisplay = (dateStr?: string) => {
    if (!dateStr) return "Sem data específica";
    try {
      const parts = dateStr.split("-");
      if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
      if (parts.length === 2) {
        return `${parts[1]}/${parts[0]}`;
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 15 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden relative my-6"
        >
          {/* TOPO DEGRADÊ */}
          <div
            style={
              !transaction.isOrangeHighlight && transaction.isDiscount
                ? { background: "linear-gradient(90deg, var(--accent-income), var(--accent-income-text))" }
                : undefined
            }
            className={`h-2 ${
              transaction.isOrangeHighlight
                ? "bg-gradient-to-r from-amber-500 to-orange-500"
                : transaction.isDiscount
                ? ""
                : isRightPlanningSection
                ? "bg-gradient-to-r from-teal-500 to-cyan-400"
                : "bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500"
            }`}
          />

          {/* BOTÃO FECHAR */}
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-slate-400 hover:text-white p-2 rounded-xl bg-slate-800/60 hover:bg-slate-800 transition-all cursor-pointer z-10"
            title="Fechar"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="p-6 sm:p-7 space-y-6">
            {/* CABEÇALHO COM BADGES */}
            <div className="flex items-center gap-2 flex-wrap pr-10">
              <span className={`text-[11px] font-bold px-3 py-1 rounded-full border ${sectionInfo.color}`}>
                {sectionInfo.label}
              </span>
              {transaction.isRecurring && isLeftExpenseSection && (
                <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30 flex items-center gap-1">
                  <Repeat className="w-3 h-3" />
                  Todo Mês
                </span>
              )}
              {transaction.isOrangeHighlight && (
                <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                  <Star className="w-3 h-3 fill-current" />
                  Destacado
                </span>
              )}
              {transaction.isDiscount && (
                <span
                  style={{
                    backgroundColor: "var(--accent-income-bg-soft)",
                    borderColor: "var(--accent-income-border)",
                    color: "var(--accent-income-text)",
                  }}
                  className="text-[11px] font-bold px-3 py-1 rounded-full border flex items-center gap-1"
                >
                  <TrendingUp className="w-3 h-3" />
                  Ganho / Entrada Extra
                </span>
              )}
            </div>

            {isEditing ? (
              /* MODO DE EDIÇÃO */
              <div className="space-y-4 pt-1">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                    Nome do Item / Produto
                  </label>
                  <input
                    type="text"
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 px-4 py-2.5 rounded-xl text-sm font-bold text-white focus:outline-none focus:border-indigo-500"
                    placeholder="Ex: Cartão, Mercado..."
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Valor (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={editAmountStr}
                      onChange={(e) => setEditAmountStr(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 px-4 py-2.5 rounded-xl text-sm font-mono font-bold text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Categoria
                    </label>
                    <select
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 px-4 py-2.5 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500"
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat} className="bg-slate-900 text-slate-200">
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                    Data do Lançamento
                  </label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 px-4 py-2.5 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Foto / Imagem do Item */}
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                    Foto do Item (Web ou Upload)
                  </label>
                  {editImageUrl ? (
                    <div className="flex items-center gap-3 p-3 bg-slate-950 border border-slate-800 rounded-xl">
                      <img
                        src={editImageUrl}
                        alt="Foto do item"
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-xl object-cover border border-teal-500/40 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-white truncate">Foto vinculada ao item</p>
                        <p className="text-[10px] text-teal-400">Miniatura à esquerda do título</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setIsImageModalOpen(true)}
                          className="px-2.5 py-1.5 text-xs text-slate-300 hover:text-white bg-slate-800 rounded-lg cursor-pointer transition-colors"
                        >
                          Trocar
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditImageUrl("")}
                          className="p-1.5 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-lg cursor-pointer transition-colors"
                          title="Remover foto"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsImageModalOpen(true)}
                      className="w-full py-2.5 px-3 bg-slate-950 hover:bg-slate-850 border border-dashed border-slate-700 hover:border-teal-500/60 rounded-xl text-xs font-bold text-slate-300 hover:text-white flex items-center justify-center gap-2 cursor-pointer transition-all"
                    >
                      <ImageIcon className="w-4 h-4 text-teal-400" />
                      <span>+ Adicionar Foto ao Item (Web ou Upload)</span>
                    </button>
                  )}
                </div>

                {(isRightPlanningSection || safeProductUrls.length > 0) && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Links do Produto (Opcional)
                      </label>
                      {editProductUrls.filter((u) => u.trim()).length > 1 && (
                        <span className="text-[10px] font-bold text-cyan-400">
                          {editProductUrls.filter((u) => u.trim()).length} links
                        </span>
                      )}
                    </div>
                    <div className="space-y-2">
                      {editProductUrls.map((urlVal, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <Link2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cyan-400" />
                            <input
                              type="text"
                              inputMode="url"
                              value={urlVal}
                              onChange={(e) => {
                                const next = [...editProductUrls];
                                next[idx] = e.target.value;
                                setEditProductUrls(next);
                                if (error) setError(null);
                              }}
                              className="w-full bg-slate-950 border border-slate-800 px-4 py-2.5 pl-10 rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                              placeholder={
                                editProductUrls.length > 1
                                  ? `Link ${idx + 1} (https://loja.com.br/produto)`
                                  : "https://loja.com.br/produto"
                              }
                            />
                          </div>
                          {(editProductUrls.length > 1 || urlVal.trim().length > 0) && (
                            <button
                              type="button"
                              onClick={() => {
                                if (editProductUrls.length === 1) {
                                  setEditProductUrls([""]);
                                } else {
                                  setEditProductUrls(editProductUrls.filter((_, i) => i !== idx));
                                }
                                if (error) setError(null);
                              }}
                              className="p-2.5 text-slate-400 hover:text-rose-400 bg-slate-950 hover:bg-rose-500/10 border border-slate-800 hover:border-rose-500/30 rounded-xl transition-colors cursor-pointer shrink-0"
                              title={editProductUrls.length === 1 ? "Limpar link" : "Remover link"}
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditProductUrls((prev) => [...prev, ""])}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/15 border border-cyan-500/25 text-cyan-300 text-[11px] font-bold transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adicionar outro link</span>
                    </button>
                  </div>
                )}

                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                    Observações / Notas
                  </label>
                  <textarea
                    rows={2}
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 px-4 py-2.5 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 resize-none"
                    placeholder="Adicione qualquer detalhe adicional..."
                  />
                </div>

                {isLeftExpenseSection && (
                  <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-950/60 border border-slate-800 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={editIsRecurring}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setEditIsRecurring(checked);
                        if (checked) setEditIsDiscount(false);
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-5 h-5 rounded-md border border-slate-700 bg-slate-950 flex items-center justify-center peer-checked:border-sky-500 peer-checked:bg-sky-500/20 text-transparent peer-checked:text-sky-400 transition-all shrink-0">
                      <Repeat className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-slate-200">Despesa recorrente (fixa todo mês)</span>
                      <span className="text-[10px] text-sky-400/90">Aparece em todos os meses e soma nas despesas até ser excluída</span>
                    </div>
                  </label>
                )}

                {error && (
                  <p className="text-xs text-rose-400 font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" /> {error}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white bg-slate-850 hover:bg-slate-800 transition-all cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 transition-all flex items-center gap-1.5 cursor-pointer shadow-lg shadow-indigo-600/20"
                  >
                    <Check className="w-4 h-4" /> Salvar Alterações
                  </button>
                </div>
              </div>
            ) : (
              /* MODO DE VISUALIZAÇÃO DETALHADA */
              <div className="space-y-5">
                {/* CARTÃO PRINCIPAL: NOME & VALOR GRANDE */}
                <div className="bg-slate-950/70 border border-slate-800/90 rounded-2xl p-5 shadow-inner flex flex-col justify-between">
                  <div className="flex items-start gap-3.5">
                    {transaction.imageUrl && (
                      <img
                        src={transaction.imageUrl}
                        alt={transaction.description}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-2xl object-cover border border-slate-700/80 shadow-md shrink-0 self-start"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                        Produto / Item
                      </span>
                      <h3 className="text-xl font-black text-white tracking-tight mt-0.5 break-words">
                        {transaction.description}
                      </h3>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-slate-800/80 flex items-baseline justify-between">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Valor:
                    </span>
                    <span
                      style={transaction.isDiscount ? { color: "var(--accent-income-text)" } : undefined}
                      className={`text-2xl font-black font-mono tracking-tight ${
                        transaction.isDiscount
                          ? ""
                          : isRightPlanningSection
                          ? "text-teal-400"
                          : transaction.isOrangeHighlight
                          ? "text-amber-400"
                          : "text-rose-400"
                      }`}
                    >
                      {transaction.isDiscount ? "+ " : ""}
                      R$ {(typeof transaction.amount === "number" && !isNaN(transaction.amount) ? transaction.amount : 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                {/* LINKS DO PRODUTO SALVOS (ACESSÍVEIS AO ABRIR O ITEM) */}
                {safeProductUrls.length > 0 && (
                  <div className="space-y-2">
                    {safeProductUrls.map((url, idx) => (
                      <a
                        key={`${url}-${idx}`}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-cyan-500/10 hover:bg-cyan-500/15 border border-cyan-500/30 hover:border-cyan-400/50 transition-colors group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 flex items-center justify-center shrink-0">
                            <Link2 className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                              {safeProductUrls.length === 1 ? "Link do Item" : `Link ${idx + 1} · ${formatUrlDisplayHost(url)}`}
                            </p>
                            <p className="text-xs font-semibold text-white truncate">
                              {safeProductUrls.length === 1 ? `${formatUrlDisplayHost(url)} · ${url}` : url}
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500 text-slate-950 text-[11px] font-black shrink-0 group-hover:bg-cyan-400 transition-colors">
                          <span>Abrir</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </span>
                      </a>
                    ))}
                  </div>
                )}

                {/* GRADE DE INFORMAÇÕES ADICIONAIS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {/* CATEGORIA */}
                  <div className="p-3.5 bg-slate-950/40 border border-slate-800/80 rounded-xl flex items-center gap-3">
                    <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-lg shrink-0">
                      <Tag className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-400 font-bold uppercase">Categoria</p>
                      <p className="font-bold text-slate-200 truncate mt-0.5">{transaction.category || "Outros"}</p>
                    </div>
                  </div>

                  {/* DATA / RECORRÊNCIA */}
                  <div className="p-3.5 bg-slate-950/40 border border-slate-800/80 rounded-xl flex items-center gap-3">
                    <div className={`p-2 rounded-lg shrink-0 ${transaction.isRecurring ? "bg-sky-500/10 text-sky-400" : "bg-emerald-500/10 text-emerald-400"}`}>
                      {transaction.isRecurring ? <Repeat className="w-4 h-4" /> : <Calendar className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-400 font-bold uppercase">
                        {transaction.isRecurring ? "Frequência" : "Data"}
                      </p>
                      <p className="font-bold text-slate-200 truncate mt-0.5">
                        {transaction.isRecurring ? "Todo mês (enquanto ativo)" : formatDateDisplay(transaction.date)}
                      </p>
                    </div>
                  </div>

                  {/* TIPO */}
                  <div className="p-3.5 bg-slate-950/40 border border-slate-800/80 rounded-xl flex items-center gap-3">
                    <div className="p-2 bg-purple-500/10 text-purple-400 rounded-lg shrink-0">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-400 font-bold uppercase">Tipo de Registro</p>
                      <p className="font-bold text-slate-200 truncate mt-0.5">
                        {transaction.isDiscount
                          ? "Ganho Extra / Entrada"
                          : transaction.isRecurring
                          ? "Despesa Recorrente"
                          : transaction.type === "income"
                          ? "Entrada / Salário"
                          : "Despesa"}
                      </p>
                    </div>
                  </div>

                  {/* DESTAQUE */}
                  <div className="p-3.5 bg-slate-950/40 border border-slate-800/80 rounded-xl flex items-center gap-3">
                    <div className="p-2 bg-amber-500/10 text-amber-400 rounded-lg shrink-0">
                      <Star className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-400 font-bold uppercase">Status de Destaque</p>
                      <p className="font-bold text-slate-200 truncate mt-0.5">
                        {transaction.isOrangeHighlight ? "Destacado em Laranja" : "Padrão"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* PAINEL DE DETALHES DE PARCELAMENTO */}
                {isInst && instMeta && (
                  <div className="p-4 bg-purple-950/20 border border-purple-500/20 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Layers className="w-4 h-4 text-purple-400" />
                        <span className="text-xs font-bold text-purple-200">
                          Controle de Parcelas
                        </span>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        isActiveThisMonth
                          ? "bg-purple-500/20 text-purple-300 border-purple-500/40"
                          : remainingCount === 0
                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                          : "bg-slate-800 text-slate-400 border-slate-700"
                      }`}>
                        {isActiveThisMonth
                          ? `Ativa em ${selectedMonth}`
                          : remainingCount === 0
                          ? "Quitada"
                          : "Fora deste mês"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                      <div className="p-2 bg-slate-900/60 rounded-xl border border-slate-800/80">
                        <p className="text-[10px] text-slate-400">Progresso</p>
                        <p className="font-mono font-bold text-purple-300 mt-0.5">
                          {currentNumber > 0 ? `${currentNumber}/${instMeta.totalInstallments}` : remainingCount === 0 ? "Concluído" : "A iniciar"}
                        </p>
                      </div>
                      <div className="p-2 bg-slate-900/60 rounded-xl border border-slate-800/80">
                        <p className="text-[10px] text-slate-400">Restam</p>
                        <p className="font-mono font-bold text-white mt-0.5">
                          {remainingCount}x
                        </p>
                      </div>
                      <div className="p-2 bg-slate-900/60 rounded-xl border border-slate-800/80">
                        <p className="text-[10px] text-slate-400">Início</p>
                        <p className="font-mono font-bold text-slate-300 mt-0.5">
                          {instMeta.startDate}
                        </p>
                      </div>
                      <div className="p-2 bg-slate-900/60 rounded-xl border border-slate-800/80">
                        <p className="text-[10px] text-slate-400">Término</p>
                        <p className="font-mono font-bold text-slate-300 mt-0.5">
                          {instMeta.endDate}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1 border-t border-purple-500/10">
                      <span className="text-slate-400">Saldo a liquidar:</span>
                      <span className="font-mono font-bold text-purple-300">
                        R$ {(transaction.amount * remainingCount).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                )}

                {/* NOTAS OU OBSERVAÇÕES */}
                {cleanUserNote ? (
                  <div className="p-3.5 bg-slate-950/40 border border-slate-800/80 rounded-xl space-y-1">
                    <div className="flex items-center gap-2 text-slate-400">
                      <FileText className="w-3.5 h-3.5 text-indigo-400" />
                      <span className="text-[10px] font-bold uppercase">Observações / Detalhes</span>
                    </div>
                    <p className="text-xs text-slate-300 font-medium whitespace-pre-wrap leading-relaxed pt-0.5">
                      {cleanUserNote}
                    </p>
                  </div>
                ) : (
                  <div className="p-3 bg-slate-950/20 border border-slate-800/50 rounded-xl text-center">
                    <p className="text-[11px] text-slate-400 italic">Nenhuma observação informada.</p>
                  </div>
                )}

                {/* BOTÕES DE AÇÕES RÁPIDAS NO MODAL */}
                <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-800/80 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {/* TOGGLE RECORRENTE */}
                    {isLeftExpenseSection && (
                      <button
                        type="button"
                        onClick={handleToggleRecurring}
                        className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                          transaction.isRecurring
                            ? "bg-sky-500/20 text-sky-300 border-sky-500/40"
                            : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                        }`}
                        title="Ativar/Desativar despesa recorrente em todos os meses"
                      >
                        <Repeat className="w-4 h-4" />
                        <span className="hidden sm:inline">Recorrente</span>
                      </button>
                    )}

                    {/* TOGGLE HIGHLIGHT */}
                    <button
                      type="button"
                      onClick={handleToggleHighlight}
                      className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                        transaction.isOrangeHighlight
                          ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                          : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                      }`}
                      title="Destacar / Remover destaque"
                    >
                      <Star className={`w-4 h-4 ${transaction.isOrangeHighlight ? "fill-current" : ""}`} />
                      <span className="hidden sm:inline">Destaque</span>
                    </button>

                    {/* TOGGLE GANHO EXTRA */}
                    <button
                      type="button"
                      onClick={handleToggleDiscount}
                      style={
                        transaction.isDiscount
                          ? {
                              backgroundColor: "var(--accent-income-bg-soft)",
                              borderColor: "var(--accent-income-border-strong)",
                              color: "var(--accent-income-text)",
                            }
                          : undefined
                      }
                      className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                        transaction.isDiscount
                          ? ""
                          : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                      }`}
                      title="Marcar como ganho extra"
                    >
                      <TrendingUp className="w-4 h-4" />
                      <span className="hidden sm:inline">Ganho Extra</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* EXCLUIR */}
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="p-2.5 text-rose-400 hover:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 rounded-xl transition-all flex items-center gap-1.5 text-xs font-bold cursor-pointer"
                      title={transaction.isRecurring ? "Excluir esta despesa recorrente de todos os meses" : "Excluir este item"}
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>{transaction.isRecurring ? "Excluir (todos os meses)" : "Excluir"}</span>
                    </button>

                    {/* EDITAR */}
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl transition-all flex items-center gap-1.5 text-xs font-bold cursor-pointer shadow-lg shadow-indigo-600/20"
                    >
                      <Edit2 className="w-4 h-4" />
                      <span>Editar</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </motion.div>

        {/* Modal de Escolha de Imagem */}
        <ImagePickerModal
          isOpen={isImageModalOpen}
          onClose={() => setIsImageModalOpen(false)}
          onSelectImage={(url) => setEditImageUrl(url)}
          initialQuery={editDesc}
          currentImageUrl={editImageUrl}
        />
      </div>
    </AnimatePresence>
  );
}
