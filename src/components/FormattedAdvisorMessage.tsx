import React from "react";

interface FormattedAdvisorMessageProps {
  content: string;
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  // Remove stray unmatched heading markers at line start if any leaked
  const cleaned = text.replace(/^\s*#{1,6}\s*/, "");

  // Match **bold**, __bold__, *italic*, or `code`
  const tokenRegex = /(\*\*[^*\n]+\*\*|__[^_\n]+__|`[^`\n]+`|\*[^*\n]+\*)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      const plain = cleaned.slice(lastIndex, match.index).replace(/\*\*/g, "");
      if (plain) parts.push(plain);
    }

    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={`b-${keyIdx++}`} className="font-bold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("__") && token.endsWith("__")) {
      parts.push(
        <strong key={`b-${keyIdx++}`} className="font-bold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={`c-${keyIdx++}`}
          className="px-1.5 py-0.5 rounded bg-slate-800/90 text-indigo-200 font-mono text-[11px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(
        <em key={`i-${keyIdx++}`} className="italic text-slate-200">
          {token.slice(1, -1)}
        </em>
      );
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < cleaned.length) {
    const tail = cleaned.slice(lastIndex).replace(/\*\*/g, "");
    if (tail) parts.push(tail);
  }

  return parts.length > 0 ? parts : [cleaned.replace(/\*\*/g, "")];
}

export default function FormattedAdvisorMessage({ content }: FormattedAdvisorMessageProps) {
  const lines = (content || "").split(/\r?\n/);

  return (
    <div className="space-y-2 font-sans text-xs sm:text-sm leading-relaxed text-slate-300">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();

        if (!line) {
          return <div key={`sp-${idx}`} className="h-1" />;
        }

        // Horizontal divider
        if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
          return <div key={`hr-${idx}`} className="border-t border-slate-800/80 my-2" />;
        }

        // Headings (#, ##, ###, etc.)
        const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
        if (headingMatch) {
          const level = headingMatch[1].length;
          const titleText = headingMatch[2];
          return (
            <h4
              key={`h-${idx}`}
              className={`font-bold text-indigo-300 tracking-tight pt-2 first:pt-0 ${
                level <= 2 ? "text-sm sm:text-base" : "text-xs sm:text-sm"
              }`}
            >
              {renderInlineFormatting(titleText)}
            </h4>
          );
        }

        // Numbered list item (1. ..., 2) ...)
        const numberedMatch = line.match(/^(\d+)[\.\)]\s+(.+)$/);
        if (numberedMatch) {
          return (
            <div key={`ol-${idx}`} className="flex items-start gap-2.5 pl-0.5">
              <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1 rounded-md bg-indigo-500/15 border border-indigo-500/25 text-indigo-300 font-bold text-[11px] mt-0.5 shrink-0">
                {numberedMatch[1]}
              </span>
              <div className="flex-1 min-w-0">{renderInlineFormatting(numberedMatch[2])}</div>
            </div>
          );
        }

        // Bullet list item (* ..., - ..., • ...)
        const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
        if (bulletMatch) {
          return (
            <div key={`ul-${idx}`} className="flex items-start gap-2.5 pl-1">
              <span className="mt-2 w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
              <div className="flex-1 min-w-0">{renderInlineFormatting(bulletMatch[1])}</div>
            </div>
          );
        }

        // Normal paragraph
        return (
          <p key={`p-${idx}`} className="text-slate-300">
            {renderInlineFormatting(line)}
          </p>
        );
      })}
    </div>
  );
}
