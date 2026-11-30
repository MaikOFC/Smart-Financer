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

  const activeTealClasses =
    "bg-teal-500/20 hover:bg-teal-500/30 active:bg-teal-500/35 text-teal-300 hover:text-teal-200 border-teal-400/50 shadow-sm shadow-teal-500/10 cursor-pointer";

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
        className={`relative ${baseButtonClasses} ${activeTealClasses}`}
        title={`Acessar ${urls.length} links anexados`}
        aria-label={`Acessar ${urls.length} links de ${itemTitle}`}
      >
        <ExternalLink className="w-3.5 h-3.5" />
        <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-teal-400 text-slate-950 text-[9px] font-black flex items-center justify-center leading-none shadow-sm">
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
              <div className="h-1.5 bg-gradient-to-r from-teal-500 to-cyan-400" />
              <div className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-teal-300">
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
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-teal-500/10 hover:bg-teal-500/20 border border-teal-500/30 hover:border-teal-400/50 transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-300 flex items-center justify-center shrink-0">
                          <Link2 className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-teal-300">
                            Link {idx + 1} · {formatUrlDisplayHost(url)}
                          </p>
                          <p className="text-xs font-medium text-slate-200 truncate">
                            {url}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-400 text-slate-950 text-[11px] font-black shrink-0 group-hover:bg-teal-300 transition-colors">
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
