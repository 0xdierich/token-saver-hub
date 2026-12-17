import { useState } from "react";
import type { Pack, PackFileItem } from "../types/pack";

interface KitInspectorProps {
  pack: Pack;
}

function ItemIcon({ item }: { item: PackFileItem }) {
  if (item.previewKind === "pdf-spec" || item.name.endsWith(".pdf")) {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="none"
        className="mt-0.5 h-4 w-4 shrink-0 text-orange-400/90"
      >
        <path
          d="M3.5 2.5h5.75L12.5 5.75V13a.5.5 0 0 1-.5.5H3.5a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5Z"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M5.25 8.5h5.5M5.25 10.75h3.75"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (item.name.trim().endsWith("/")) {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="none"
        className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500"
      >
        <path
          d="M2 4.25C2 3.56 2.56 3 3.25 3h2.88c.33 0 .65.13.88.37l.74.76c.24.24.55.37.88.37h4.12c.69 0 1.25.56 1.25 1.25v6c0 .69-.56 1.25-1.25 1.25h-9.5C2.56 13 2 12.44 2 11.75v-7.5Z"
          stroke="currentColor"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500"
    >
      <path
        d="M4 2.5h5.25L12.5 5.75V13a.5.5 0 0 1-.5.5H4a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M9 2.5V6h3.5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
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
        <span>DOC-TSK-03 // PRINT-SAFE A4 LIGHT ENGINEERING PAPER (#FAF9F6)</span>
        <span className="text-zinc-500">2 PAGES · ZERO INK WASTE</span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded border border-zinc-700/70 bg-[#FAF9F6] p-3 font-mono text-[#111113]">
          <div className="flex items-center justify-between border-y border-[#111113] py-1 text-[9px] font-bold tracking-wider">
            <span>ROUTING &amp; COST PHYSICS</span>
            <span>P01 / 02</span>
          </div>
          <div className="mt-2 space-y-1.5 text-[10px] leading-snug">
            <div className="border border-[#D4D4D8] bg-white p-1.5">
              <div className="text-[9px] font-bold text-[#0F766E]">BLOCK A // COST MATRIX</div>
              <div className="text-[#52525B]">T1 v4.1-flash-1214 ($0.034) / $0 GPU · T2 sonnet-5.5 ($2) · T3 opus-5.5 ($4)</div>
            </div>
            <div className="border border-[#D4D4D8] bg-white p-1.5">
              <div className="text-[9px] font-bold text-[#111113]">BLOCK B // SVG FLOWCHART</div>
              <div className="text-[#52525B]">intake -&gt; context-guard (<span className="font-semibold text-[#D9381E]">EXIT 2</span>) -&gt; scout -&gt; builder -&gt; Strike 2 -&gt; architect</div>
            </div>
            <div className="border border-[#D4D4D8] bg-white p-1.5">
              <div className="text-[9px] font-bold text-[#0F766E]">BLOCK C // CACHE LOCALITY</div>
              <div className="text-[#52525B]">$2.00 -&gt; $0.10 (-95%) warm cache + 4 hard state.md flush triggers</div>
            </div>
            <div className="border-l-2 border-[#D9381E] bg-white p-1.5 pl-2">
              <div className="text-[9px] font-bold text-[#D9381E]">BLOCK D // 6 KILL-SWITCHES</div>
              <div className="text-[#52525B]">Zero exploration, raw logs, direct edits, or retries on Tier 3</div>
            </div>
          </div>
        </div>

        <div className="rounded border border-zinc-700/70 bg-[#FAF9F6] p-3 font-mono text-[#111113]">
          <div className="flex items-center justify-between border-y border-[#111113] py-1 text-[9px] font-bold tracking-wider">
            <span>COMMANDS &amp; WIREFRAMES</span>
            <span>P02 / 02</span>
          </div>
          <div className="mt-2 space-y-1.5 text-[10px] leading-snug">
            <div className="border border-[#D4D4D8] bg-white p-1.5">
              <div className="text-[9px] font-bold text-[#0F766E]">BLOCK E // 5 SLASH COMMANDS</div>
              <div className="text-[#52525B]">/scout · /build · /escalate · /handoff · /audit (triggers + verbatim prompts)</div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div className="border border-[#D4D4D8] bg-white p-1.5">
                <div className="text-[8.5px] font-bold text-[#D9381E]">BLOCK F // &lt;=25L</div>
                <div className="text-[9.5px] text-[#52525B]">Escalation Packet schema</div>
              </div>
              <div className="border border-[#D4D4D8] bg-white p-1.5">
                <div className="text-[8.5px] font-bold text-[#0F766E]">BLOCK F // &lt;40L</div>
                <div className="text-[9.5px] text-[#52525B]">state.md handoff schema</div>
              </div>
            </div>
            <div className="border-t-2 border-[#111113] bg-[#F3F2EE] p-1.5">
              <div className="text-[9px] font-bold text-[#111113]">BLOCK G // CLI + OVERRIDES</div>
              <div className="text-[#52525B]">install --dry-run · run-lean · token-audit · TOKEN_SAVER_GUARD_OFF=1</div>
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
    <div className="bg-[#070709]">
      <div className="flex items-center justify-between gap-2 border-b border-[#18181B] bg-[#0C0C0F] px-3 py-1.5 font-mono text-[10px] text-zinc-500">
        <span className="truncate">READ-ONLY EXCERPT · {item.previewPath ?? item.name}</span>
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
  const [expandedName, setExpandedName] = useState<string | null>(
    pack.fileList[0]?.name ?? null
  );

  const toggleItem = (name: string) => {
    setExpandedName((current) => (current === name ? null : name));
  };

  return (
    <section
      aria-label="Inspect kit files before unlocking"
      className="overflow-hidden rounded-lg border border-[#1F1F23] bg-[#0D0D10]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F1F23] bg-[#111114] px-3.5 py-2.5 sm:px-4">
        <div className="flex items-center gap-2 font-mono text-[10px] tracking-wider text-zinc-400 uppercase">
          <span className="text-zinc-500">02 //</span>
          <span>WHAT&apos;S INSIDE · CLICK ANY ROW TO INSPECT</span>
        </div>
        <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
          {pack.fileList.length} modules · {pack.zipFileCount ?? pack.fileList.length} files
        </span>
      </div>

      <ul className="divide-y divide-[#18181B]">
        {pack.fileList.map((file) => {
          const isOpen = expandedName === file.name;
          const hasPreview =
            file.previewKind === "pdf-spec" ||
            (file.previewLines && file.previewLines.length > 0);

          return (
            <li key={file.name} className="bg-[#0D0D10]">
              <button
                type="button"
                aria-expanded={hasPreview ? isOpen : undefined}
                onClick={() => hasPreview && toggleItem(file.name)}
                className={
                  "flex w-full items-start gap-3 px-3.5 py-3 text-left transition sm:px-4 " +
                  (hasPreview
                    ? "cursor-pointer hover:bg-[#121216]"
                    : "cursor-default")
                }
              >
                <ItemIcon item={file} />

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="break-all font-mono text-xs font-medium text-zinc-100 sm:break-normal sm:text-[13px]">
                        {file.name}
                      </span>
                      {file.meta && (
                        <span className="shrink-0 rounded border border-[#242429] bg-[#141418] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 tabular-nums">
                          {file.meta}
                        </span>
                      )}
                    </div>

                    {hasPreview && (
                      <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-zinc-500">
                        <span className="hidden sm:inline">{isOpen ? "Hide" : "Inspect"}</span>
                        <ChevronIcon open={isOpen} />
                      </span>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-zinc-400 sm:text-[13px]">
                    {file.description}
                  </p>
                </div>
              </button>

              {hasPreview && isOpen && (
                <div className="border-t border-[#18181B] bg-[#08080A]">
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
    </section>
  );
}
