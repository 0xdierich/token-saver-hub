import { useState } from "react";
import type { Pack, PackFileItem } from "../types/pack";

interface KitInspectorProps {
  pack: Pack;
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className={
        "h-3.5 w-3.5 shrink-0 text-zinc-500 transition-transform duration-150 " +
        (open ? "rotate-90 text-zinc-200" : "")
      }
    >
      <path
        d="M6 3.75 10.25 8 6 12.25"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PdfMiniaturePreview() {
  return (
    <div className="space-y-2.5 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-zinc-400">
        <span>DOC-TSK-03 · PRINT-SAFE A4 (#FAF9F6)</span>
        <span className="text-zinc-500">2 PAGES</span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="rounded-lg border border-white/10 bg-[#FAF9F6] p-2.5 font-mono text-[#111113]">
          <div className="flex items-center justify-between border-y border-[#111113] py-1 text-[9px] font-bold tracking-wider">
            <span>ROUTING &amp; COST PHYSICS</span>
            <span>P01 / 02</span>
          </div>
          <div className="mt-2 space-y-1.5 text-[10px] leading-snug">
            <div className="border border-[#D4D4D8] bg-white p-1.5">
              <div className="text-[9px] font-bold text-[#0F766E]">COST MATRIX</div>
              <div className="text-[#52525B]">T1 v4.1-flash-1214 ($0.034) / $0 GPU · T2 sonnet-5.5 ($2) · T3 opus-5.5 ($4)</div>
            </div>
            <div className="border border-[#D4D4D8] bg-white p-1.5">
              <div className="text-[9px] font-bold text-[#111113]">FLOWCHART</div>
              <div className="text-[#52525B]">intake -&gt; context-guard (<span className="font-semibold text-[#D9381E]">EXIT 2</span>) -&gt; scout -&gt; builder -&gt; Strike 2 -&gt; architect</div>
            </div>
            <div className="border border-[#D4D4D8] bg-white p-1.5">
              <div className="text-[9px] font-bold text-[#0F766E]">CACHE LOCALITY</div>
              <div className="text-[#52525B]">$2.00 -&gt; $0.10 (-95%) warm cache + 4 hard state.md flush triggers</div>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-white/10 bg-[#FAF9F6] p-2.5 font-mono text-[#111113]">
          <div className="flex items-center justify-between border-y border-[#111113] py-1 text-[9px] font-bold tracking-wider">
            <span>COMMANDS &amp; WIREFRAMES</span>
            <span>P02 / 02</span>
          </div>
          <div className="mt-2 space-y-1.5 text-[10px] leading-snug">
            <div className="border border-[#D4D4D8] bg-white p-1.5">
              <div className="text-[9px] font-bold text-[#0F766E]">5 SLASH COMMANDS</div>
              <div className="text-[#52525B]">/scout · /build · /escalate · /handoff · /audit</div>
            </div>
            <div className="border border-[#D4D4D8] bg-white p-1.5">
              <div className="text-[9px] font-bold text-[#D9381E]">SCHEMAS</div>
              <div className="text-[#52525B]">&lt;=25L Escalation Packet + &lt;40L state.md handoff</div>
            </div>
            <div className="border-t-2 border-[#111113] bg-[#F3F2EE] p-1.5">
              <div className="text-[9px] font-bold text-[#111113]">CLI + OVERRIDES</div>
              <div className="text-[#52525B]">install --dry-run · run-lean · token-audit · GUARD_OFF=1</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function CodePeephole({ item }: { item: PackFileItem }) {
  const lines = item.previewLines ?? [];
  const start = item.previewStartLine ?? 1;

  return (
    <div className="bg-[#09090B]">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] bg-white/[0.02] px-3 py-1.5 font-mono text-[10px] text-zinc-500">
        <span className="truncate">{item.previewPath ?? item.name}</span>
        <span className="shrink-0 tabular-nums">
          L{start}–L{start + lines.length - 1}
        </span>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
        <div className="min-w-max">
          {lines.map((line, idx) => {
            const lineNo = start + idx;
            const isComment = /^\s*(\/\/|#)/.test(line);
            const isSignal = /EXIT 2|process\.exit\(2\)|BLOCKED|STOP|Strike 2/.test(line);
            return (
              <div key={lineNo} className="flex gap-3">
                <span className="w-6 shrink-0 select-none text-right text-zinc-600 tabular-nums">
                  {lineNo}
                </span>
                <span
                  className={
                    "whitespace-pre " +
                    (isSignal
                      ? "text-orange-300"
                      : isComment
                        ? "text-zinc-500"
                        : "text-zinc-200")
                  }
                >
                  {line || " "}
                </span>
              </div>
            );
          })}
        </div>
      </pre>
    </div>
  );
}

export function KitInspector({ pack }: KitInspectorProps) {
  // Strictly collapsed by default so the inspector opens clean and scannable.
  const [expandedName, setExpandedName] = useState<string | null>(null);

  const toggleItem = (name: string) => {
    setExpandedName((current) => (current === name ? null : name));
  };

  return (
    <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B0B0D]">
      {pack.fileList.map((file) => {
        const isOpen = expandedName === file.name;
        const hasPreview =
          file.previewKind === "pdf-spec" ||
          (file.previewLines && file.previewLines.length > 0);

        return (
          <li key={file.name}>
            <button
              type="button"
              aria-expanded={hasPreview ? isOpen : undefined}
              onClick={() => hasPreview && toggleItem(file.name)}
              className={
                "flex w-full items-start justify-between gap-3 px-3.5 py-3 text-left transition " +
                (hasPreview
                  ? "cursor-pointer hover:bg-white/[0.03]"
                  : "cursor-default")
              }
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="break-all font-mono text-xs font-medium text-zinc-100 sm:break-normal">
                    {file.name}
                  </span>
                  {file.meta && (
                    <span className="shrink-0 rounded-md border border-white/[0.07] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 tabular-nums">
                      {file.meta}
                    </span>
                  )}
                </div>

                <p className="text-xs leading-relaxed text-zinc-400">
                  {file.description}
                </p>
              </div>

              {hasPreview && (
                <span className="mt-0.5 shrink-0">
                  <ChevronIcon open={isOpen} />
                </span>
              )}
            </button>

            {hasPreview && isOpen && (
              <div className="border-t border-white/[0.06]">
                {file.previewKind === "pdf-spec" ? (
                  <PdfMiniaturePreview />
                ) : (
                  <CodePeephole item={file} />
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
