import React, { useState } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, Link2, X } from "lucide-react";
import { formatUrlDisplayHost } from "../utils/urlUtils";

interface ProductLinksQuickActionProps {
  urls: string[];
  itemTitle: string;
}

export default function ProductLinksQuickAction({
  urls,
  itemTitle,
}: ProductLinksQuickActionProps) {
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  const hasLinks = urls.length > 0;

  const baseButtonClasses =
    "w-8 h-8 rounded-xl border flex items-center justify-center transition-colors shrink-0";

  const activeAccentStyle: React.CSSProperties = {
    backgroundColor: "var(--accent-planning-bg-soft)",
    borderColor: "var(--accent-planning-border-strong)",
    color: "var(--accent-planning-text)",
    boxShadow: "0 2px 8px rgba(var(--accent-planning-rgb), 0.14)",
  };

  const activeTealClasses = "cursor-pointer hover:brightness-110";

  const inactiveGrayClasses =
    "bg-slate-800/70 text-slate-500 border-slate-700/60 opacity-75 cursor-default";

  if (!hasLinks) {
    return (
      <button
        type="button"
        onClick={(e) => e.stopPropagation()}
        aria-disabled="true"
        className={`${baseButtonClasses} ${inactiveGrayClasses}`}
        title="Nenhum link anexado"
        aria-label="Nenhum link anexado"
      >
        <ExternalLink className="w-3.5 h-3.5" />
      </button>
    );
  }

  if (urls.length === 1) {
    return (
      <a
        href={urls[0]}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        style={activeAccentStyle}
        className={`${baseButtonClasses} ${activeTealClasses}`}
        title={`Abrir link: ${formatUrlDisplayHost(urls[0])}`}
        aria-label={`Abrir link de ${itemTitle}`}
      >
        <ExternalLink className="w-3.5 h-3.5" />
      </a>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsPickerOpen(true);
        }}
        style={activeAccentStyle}
        className={`relative ${baseButtonClasses} ${activeTealClasses}`}
        title={`Acessar ${urls.length} links anexados`}
        aria-label={`Acessar ${urls.length} links de ${itemTitle}`}
      >
        <ExternalLink className="w-3.5 h-3.5" />
        <span
          style={{
            backgroundColor: "var(--accent-planning)",
            color: "var(--accent-planning-contrast)",
          }}
          className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-black flex items-center justify-center leading-none shadow-sm"
        >
          {urls.length}
        </span>
      </button>

      {isPickerOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={(e) => {
              e.stopPropagation();
              setIsPickerOpen(false);
            }}
            className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden text-white"
            >
              <div
                className="h-1.5"
                style={{ backgroundColor: "var(--accent-planning)" }}
              />
              <div className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span
                      style={{ color: "var(--accent-planning-text)" }}
                      className="text-[10px] font-bold uppercase tracking-wider"
                    >
                      Links Anexados ({urls.length})
                    </span>
                    <h4 className="text-base font-black text-white truncate mt-0.5">
                      {itemTitle}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsPickerOpen(false)}
                    className="p-2 rounded-xl text-slate-400 hover:text-white bg-slate-800/70 hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                    aria-label="Fechar"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-0.5">
                  {urls.map((url, idx) => (
                    <a
                      key={`${url}-${idx}`}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setIsPickerOpen(false)}
                      style={{
                        backgroundColor: "var(--accent-planning-bg-soft)",
                        borderColor: "var(--accent-planning-border)",
                      }}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl border hover:brightness-110 transition-all group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          style={{
                            backgroundColor: "var(--accent-planning-bg-hover)",
                            borderColor: "var(--accent-planning-border)",
                            color: "var(--accent-planning-text)",
                          }}
                          className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0"
                        >
                          <Link2 className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p
                            style={{ color: "var(--accent-planning-text)" }}
                            className="text-[10px] font-bold uppercase tracking-wider"
                          >
                            Link {idx + 1} · {formatUrlDisplayHost(url)}
                          </p>
                          <p className="text-xs font-medium text-slate-200 truncate">
                            {url}
                          </p>
                        </div>
                      </div>
                      <span
                        style={{
                          backgroundColor: "var(--accent-planning)",
                          color: "var(--accent-planning-contrast)",
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-black shrink-0 transition-opacity group-hover:opacity-90"
                      >
                        <span>Abrir</span>
                        <ExternalLink className="w-3 h-3" />
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
