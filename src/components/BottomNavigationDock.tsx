import React from "react";
import { motion } from "motion/react";
import { Home, TrendingDown, Target, Layers, Plus } from "lucide-react";

export type AppNavTab = "home" | "income" | "expenses" | "planning" | "installments";

interface BottomNavigationDockProps {
  activeTab: AppNavTab;
  onTabChange: (tab: AppNavTab) => void;
  onOpenAddModal: () => void;
  expensesCount: number;
  planningCount: number;
  installmentsCount: number;
}

export default function BottomNavigationDock({
  activeTab,
  onTabChange,
  onOpenAddModal,
  expensesCount,
  planningCount,
  installmentsCount,
}: BottomNavigationDockProps) {
  return (
    <div className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:bottom-5 inset-x-0 z-40 pointer-events-none flex flex-col items-center justify-end px-3">
      <div className="relative pointer-events-auto w-full max-w-md sm:max-w-lg">
        {/* BOTÃO FLUTUANTE DE ADIÇÃO (+) POSICIONADO ACIMA NO CENTRO DA BARRA */}
        <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-50">
          <motion.button
            id="btn-dock-add"
            type="button"
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            onClick={onOpenAddModal}
            className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 flex items-center justify-center font-black shadow-xl shadow-black/30 border-2 border-white/15 cursor-pointer transition-colors group"
            title="Adicionar Novo Registro"
          >
            <Plus className="w-7 h-7 stroke-[3] text-slate-950 group-hover:rotate-90 transition-transform" />
          </motion.button>
        </div>

        {/* BARRA TRANSPARENTE COM BLUR E AS 4 ABAS DE NAVEGAÇÃO (APENAS ÍCONES) */}
        <nav
          aria-label="Navegação Principal"
          className="nav-dock-glass border rounded-3xl shadow-xl shadow-black/25 px-3 py-2.5"
        >
          <div className="grid grid-cols-4 gap-2 items-center">
            {/* ABA 1: INÍCIO */}
            <button
              id="tab-btn-home"
              type="button"
              onClick={() => onTabChange("home")}
              title="Início"
              className={`flex items-center justify-center py-2.5 px-2 rounded-2xl transition-colors duration-150 cursor-pointer ${
                activeTab === "home"
                  ? "bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 shadow-sm"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 border border-transparent"
              }`}
            >
              <div
                style={{ willChange: "transform" }}
                className={`p-2 rounded-xl transition-transform duration-150 ${
                  activeTab === "home"
                    ? "bg-emerald-500 text-slate-950 scale-110 shadow-md shadow-emerald-500/25"
                    : "text-slate-400"
                }`}
              >
                <Home className="w-5 h-5 stroke-[2.5]" />
              </div>
            </button>

            {/* ABA 2: DESPESAS */}
            <button
              id="tab-btn-expenses"
              type="button"
              onClick={() => onTabChange("expenses")}
              title={`Despesas (${expensesCount})`}
              style={
                activeTab === "expenses"
                  ? {
                      backgroundColor: "var(--accent-expenses-bg-soft)",
                      borderColor: "var(--accent-expenses-border-strong)",
                      color: "var(--accent-expenses-text)",
                    }
                  : undefined
              }
              className={`flex items-center justify-center py-2.5 px-2 rounded-2xl transition-colors duration-150 cursor-pointer border ${
                activeTab === "expenses"
                  ? "shadow-sm"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 border-transparent"
              }`}
            >
              <div
                style={
                  activeTab === "expenses"
                    ? {
                        willChange: "transform",
                        backgroundColor: "var(--accent-expenses)",
                        color: "var(--accent-expenses-contrast)",
                        boxShadow: "0 4px 12px rgba(var(--accent-expenses-rgb), 0.3)",
                      }
                    : { willChange: "transform" }
                }
                className={`p-2 rounded-xl transition-transform duration-150 ${
                  activeTab === "expenses" ? "scale-110" : "text-slate-400"
                }`}
              >
                <TrendingDown className="w-5 h-5 stroke-[2.5]" />
              </div>
            </button>

            {/* ABA 3: METAS */}
            <button
              id="tab-btn-planning"
              type="button"
              onClick={() => onTabChange("planning")}
              title={`Metas (${planningCount})`}
              style={
                activeTab === "planning"
                  ? {
                      backgroundColor: "var(--accent-planning-bg-soft)",
                      borderColor: "var(--accent-planning-border-strong)",
                      color: "var(--accent-planning-text)",
                    }
                  : undefined
              }
              className={`flex items-center justify-center py-2.5 px-2 rounded-2xl transition-colors duration-150 cursor-pointer border ${
                activeTab === "planning"
                  ? "shadow-sm"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 border-transparent"
              }`}
            >
              <div
                style={
                  activeTab === "planning"
                    ? {
                        willChange: "transform",
                        backgroundColor: "var(--accent-planning)",
                        color: "var(--accent-planning-contrast)",
                        boxShadow: "0 4px 12px rgba(var(--accent-planning-rgb), 0.3)",
                      }
                    : { willChange: "transform" }
                }
                className={`p-2 rounded-xl transition-transform duration-150 ${
                  activeTab === "planning" ? "scale-110" : "text-slate-400"
                }`}
              >
                <Target className="w-5 h-5 stroke-[2.5]" />
              </div>
            </button>

            {/* ABA 4: PARCELAS */}
            <button
              id="tab-btn-installments"
              type="button"
              onClick={() => onTabChange("installments")}
              title={`Parcelas (${installmentsCount})`}
              className={`flex items-center justify-center py-2.5 px-2 rounded-2xl transition-colors duration-150 cursor-pointer ${
                activeTab === "installments"
                  ? "bg-purple-500/15 border border-purple-500/40 text-purple-300 shadow-sm"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 border border-transparent"
              }`}
            >
              <div
                style={{ willChange: "transform" }}
                className={`p-2 rounded-xl transition-transform duration-150 ${
                  activeTab === "installments"
                    ? "bg-purple-500 text-white scale-110 shadow-md shadow-purple-500/25"
                    : "text-slate-400"
                }`}
              >
                <Layers className="w-5 h-5 stroke-[2.5]" />
              </div>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
