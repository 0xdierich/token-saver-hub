import { useCallback, useEffect, useRef, useState } from "react";
import type { Pack } from "../types/pack";
import { copyTextToClipboard } from "../utils/unlock";

interface UnlockedViewProps {
  pack: Pack;
}

function CheckIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
      <path
        d="M3.25 8.5 6.5 11.75 12.75 4.75"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CopyIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
      <rect
        x="5"
        y="3"
        width="8"
        height="10"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <path
        d="M3.5 5.5v7.25c0 .69.56 1.25 1.25 1.25H10"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
}

function DownloadIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
      <path
        d="M8 2.5v7.25m0 0L5.25 7M8 9.75 10.75 7M3 12.75h10"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function extractCommand(raw: string): string {
  const separator = raw.indexOf(": ");
  return separator === -1 ? raw.trim() : raw.slice(separator + 2).trim();
}

export function UnlockedView({ pack }: UnlockedViewProps) {
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedStepIdx, setCopiedStepIdx] = useState<number | null>(null);
  const promptTimerRef = useRef<number | null>(null);
  const stepTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (promptTimerRef.current !== null) {
        window.clearTimeout(promptTimerRef.current);
      }
      if (stepTimerRef.current !== null) {
        window.clearTimeout(stepTimerRef.current);
      }
    };
  }, []);

  const handleCopyPrompt = useCallback(async () => {
    const ok = await copyTextToClipboard(pack.testPrompt);
    if (!ok) return;
    setCopiedPrompt(true);
    if (promptTimerRef.current !== null) {
      window.clearTimeout(promptTimerRef.current);
    }
    promptTimerRef.current = window.setTimeout(() => {
      setCopiedPrompt(false);
      promptTimerRef.current = null;
    }, 2000);
  }, [pack.testPrompt]);

  const handleCopyStep = useCallback(async (command: string, index: number) => {
    const ok = await copyTextToClipboard(command);
    if (!ok) return;
    setCopiedStepIdx(index);
    if (stepTimerRef.current !== null) {
      window.clearTimeout(stepTimerRef.current);
    }
    stepTimerRef.current = window.setTimeout(() => {
      setCopiedStepIdx(null);
      stepTimerRef.current = null;
    }, 1800);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key.toLowerCase() !== "c") return;
      const active = document.activeElement;
      const tag = active?.tagName.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        active?.getAttribute("contenteditable") === "true"
      ) {
        return;
      }
      if (window.getSelection()?.toString()) return;
      event.preventDefault();
      void handleCopyPrompt();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleCopyPrompt]);

  const fileCount = pack.zipFileCount ?? pack.fileList.length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
          <CheckIcon className="h-3 w-3" />
          <span>Unlocked</span>
        </span>
        <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
          {fileCount} files · 0 deps
        </span>
      </div>

      <div className="space-y-2">
        <a
          href={pack.downloadZipUrl}
          download
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-zinc-200 active:scale-[0.995]"
        >
          <DownloadIcon />
          <span>Download full kit (.zip)</span>
        </a>

        <div className="grid grid-cols-2 gap-2">
          <a
            href={pack.downloadPdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-center text-xs font-medium text-zinc-200 transition hover:border-white/15 hover:bg-white/[0.06] hover:text-white"
          >
            <span className="truncate">2-page cheatsheet (.pdf)</span>
          </a>

          <a
            href={pack.downloadMdUrl}
            download
            className="flex items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-center font-mono text-[11px] text-zinc-200 transition hover:border-white/15 hover:bg-white/[0.06] hover:text-white"
          >
            <span className="truncate">context-diet.skill.md</span>
          </a>
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-medium text-zinc-400">Quick setup</h3>
        <ol className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] bg-[#0A0A0C]">
          {pack.setupSteps.map((rawStep, index) => {
            const command = extractCommand(rawStep);
            const isCopied = copiedStepIdx === index;
            return (
              <li
                key={rawStep}
                className="flex items-center justify-between gap-2.5 px-3 py-2.5"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span className="shrink-0 font-mono text-[11px] text-zinc-600 tabular-nums">
                    {index + 1}
                  </span>
                  <code className="block overflow-x-auto whitespace-nowrap font-mono text-[11px] text-zinc-200">
                    {command}
                  </code>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopyStep(command, index)}
                  aria-label={`Copy setup command ${index + 1}`}
                  title={isCopied ? "Copied" : "Copy command"}
                  className={
                    "inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition " +
                    (isCopied
                      ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                      : "border-white/[0.07] bg-white/[0.03] text-zinc-400 hover:border-white/15 hover:text-white")
                  }
                >
                  {isCopied ? (
                    <CheckIcon className="h-3.5 w-3.5" />
                  ) : (
                    <CopyIcon className="h-3.5 w-3.5" />
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-medium text-zinc-400">Test prompt</h3>
          <button
            type="button"
            onClick={() => void handleCopyPrompt()}
            className={
              "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition " +
              (copiedPrompt
                ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                : "border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:border-white/15 hover:text-white")
            }
          >
            {copiedPrompt ? (
              <>
                <CheckIcon className="h-3 w-3" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <CopyIcon className="h-3 w-3" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl border border-white/[0.07] bg-[#0A0A0C] p-3 font-mono text-[11px] leading-relaxed text-zinc-300 select-all">
          {pack.testPrompt}
        </pre>
      </div>
    </div>
  );
}
