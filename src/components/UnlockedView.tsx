import { useCallback, useEffect, useRef, useState } from "react";
import type { Pack } from "../types/pack";
import { copyTextToClipboard, getUnlockStorageKey } from "../utils/unlock";

interface UnlockedViewProps {
  pack: Pack;
}

function CheckIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className={className}
    >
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

function ClipboardIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className={className}
    >
      <rect
        x="5"
        y="3"
        width="8"
        height="10"
        rx="1.25"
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
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className={className}
    >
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

function DocumentIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className="h-3.5 w-3.5 shrink-0"
    >
      <path
        d="M4 2.5h5.25L12.5 5.75V13a.5.5 0 0 1-.5.5H4a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5Z"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <path
        d="M5.5 8.5h5M5.5 10.75h3.25"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
    </svg>
  );
}

function splitSetupStep(raw: string): { label: string | null; command: string } {
  const separator = raw.indexOf(": ");
  if (separator === -1) {
    return { label: null, command: raw.trim() };
  }
  return {
    label: raw.slice(0, separator).trim(),
    command: raw.slice(separator + 2).trim()
  };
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

  const zipMeta =
    pack.zipFileCount && pack.zipSizeLabel
      ? `${pack.zipFileCount} files · ${pack.zipSizeLabel}`
      : "zip bundle";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 rounded border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-1 font-mono text-xs text-emerald-300">
          <CheckIcon className="h-3.5 w-3.5" />
          <span>[OK] UNLOCKED</span>
        </div>
        <span className="font-mono text-[11px] text-zinc-500">
          localStorage: {getUnlockStorageKey(pack.id)}
        </span>
      </div>

      <div className="space-y-2.5">
        <a
          href={pack.downloadZipUrl}
          download
          className="flex w-full items-center justify-between gap-3 rounded-md bg-zinc-100 px-4 py-3 text-sm font-medium text-zinc-950 transition hover:bg-white active:scale-[0.995]"
        >
          <span className="inline-flex items-center gap-2">
            <DownloadIcon />
            <span>Download full kit (.zip)</span>
          </span>
          <span className="shrink-0 whitespace-nowrap rounded bg-zinc-900/10 px-2 py-0.5 font-mono text-[11px] text-zinc-700 tabular-nums">
            {zipMeta}
          </span>
        </a>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <a
            href={pack.downloadPdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2 rounded-md border border-[#27272A] bg-[#0A0A0D] px-3.5 py-2.5 font-mono text-xs text-zinc-200 transition hover:border-zinc-500 hover:bg-zinc-900 hover:text-zinc-50"
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <DocumentIcon />
              <span className="truncate">routing-cheatsheet.pdf</span>
            </span>
            <span className="shrink-0 text-[10px] text-zinc-500">2p A4</span>
          </a>

          <a
            href={pack.downloadMdUrl}
            download
            className="flex items-center justify-between gap-2 rounded-md border border-[#27272A] bg-[#0A0A0D] px-3.5 py-2.5 font-mono text-xs text-zinc-200 transition hover:border-zinc-500 hover:bg-zinc-900 hover:text-zinc-50"
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <DownloadIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">context-diet.skill.md</span>
            </span>
            <span className="shrink-0 text-[10px] text-zinc-500">skill</span>
          </a>
        </div>
      </div>

      <div className="space-y-2.5">
        <h3 className="font-mono text-[11px] font-medium tracking-wider text-zinc-400 uppercase">
          One-time setup
        </h3>
        <ol className="divide-y divide-[#18181B] overflow-hidden rounded-md border border-[#1F1F23] bg-[#070709]">
          {pack.setupSteps.map((rawStep, index) => {
            const { label, command } = splitSetupStep(rawStep);
            const isCopied = copiedStepIdx === index;
            return (
              <li
                key={rawStep}
                className="group flex items-start justify-between gap-3 px-3.5 py-3"
              >
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  <span className="mt-0.5 font-mono text-[11px] text-zinc-500 tabular-nums">
                    0{index + 1}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    {label && (
                      <div className="text-xs text-zinc-400">{label}</div>
                    )}
                    <code className="block overflow-x-auto font-mono text-[11px] leading-relaxed text-zinc-100 sm:text-xs">
                      {command}
                    </code>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopyStep(command, index)}
                  aria-label={`Copy setup command ${index + 1}`}
                  className={
                    "mt-0.5 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border px-2 py-1 font-mono text-[11px] transition " +
                    (isCopied
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      : "border-[#27272A] bg-[#111114] text-zinc-400 hover:border-zinc-600 hover:text-zinc-100 sm:opacity-80 sm:group-hover:opacity-100")
                  }
                >
                  {isCopied ? (
                    <>
                      <CheckIcon className="h-3 w-3" />
                      <span>[OK]</span>
                    </>
                  ) : (
                    <>
                      <ClipboardIcon className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-mono text-[11px] font-medium tracking-wider text-zinc-400 uppercase">
            Test prompt
          </h3>
          <button
            type="button"
            onClick={() => void handleCopyPrompt()}
            className={
              "inline-flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-xs transition " +
              (copiedPrompt
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : "border-[#27272A] bg-[#111114] text-zinc-200 hover:border-zinc-500 hover:bg-zinc-900 hover:text-zinc-50")
            }
          >
            {copiedPrompt ? (
              <>
                <CheckIcon className="h-3.5 w-3.5" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <ClipboardIcon className="h-3.5 w-3.5" />
                <span>Copy prompt</span>
                <kbd className="ml-0.5 hidden rounded border border-zinc-700 bg-zinc-950 px-1 text-[10px] text-zinc-400 sm:inline">
                  C
                </kbd>
              </>
            )}
          </button>
        </div>

        <pre className="overflow-x-auto whitespace-pre-wrap rounded-md border border-[#1F1F23] bg-[#070709] p-3.5 font-mono text-xs leading-relaxed text-zinc-200 select-all sm:p-4 sm:text-[13px]">
          {pack.testPrompt}
        </pre>
      </div>
    </div>
  );
}
