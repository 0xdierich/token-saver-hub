import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Pack } from "../types/pack";
import { copyTextToClipboard } from "../utils/unlock";

interface UnlockedViewProps {
  pack: Pack;
}

type SetupTab = "agent" | "cli";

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

function GitHubIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor" className={className}>
      <path d="M8 0.5C3.86 0.5 0.5 3.86 0.5 8c0 3.31 2.15 6.12 5.13 7.11.38.07.51-.16.51-.36 0-.18-.01-.77-.01-1.4-2.09.45-2.53-.89-2.53-.89-.34-.87-.83-1.1-.83-1.1-.68-.46.05-.45.05-.45.75.05 1.15.77 1.15.77.67 1.15 1.76.82 2.19.63.07-.49.26-.82.48-1.01-1.67-.19-3.42-.83-3.42-3.71 0-.82.29-1.49.77-2.01-.08-.19-.33-.95.07-1.99 0 0 .63-.2 2.06.77a7.17 7.17 0 0 1 3.76 0c1.43-.97 2.06-.77 2.06-.77.4 1.04.15 1.8.07 1.99.48.52.77 1.19.77 2.01 0 2.89-1.76 3.52-3.43 3.71.27.23.51.69.51 1.39 0 1-.01 1.81-.01 2.06 0 .2.14.44.52.36A7.5 7.5 0 0 0 15.5 8c0-4.14-3.36-7.5-7.5-7.5Z" />
    </svg>
  );
}

function extractCommand(raw: string): string {
  const separator = raw.indexOf(": ");
  return separator === -1 ? raw.trim() : raw.slice(separator + 2).trim();
}

export function UnlockedView({ pack }: UnlockedViewProps) {
  const resolvedAgentPrompt = useMemo(() => {
    const raw = pack.agentInstallPrompt ?? "";
    if (!raw) return "";
    return pack.repoUrl ? raw.replace(/\{\{repoUrl\}\}/g, pack.repoUrl) : raw;
  }, [pack.agentInstallPrompt, pack.repoUrl]);

  const [setupTab, setSetupTab] = useState<SetupTab>(
    resolvedAgentPrompt ? "agent" : "cli"
  );
  const [copiedAgentPrompt, setCopiedAgentPrompt] = useState(false);
  const [copiedTestPrompt, setCopiedTestPrompt] = useState(false);
  const [copiedStepIdx, setCopiedStepIdx] = useState<number | null>(null);

  const agentTimerRef = useRef<number | null>(null);
  const testTimerRef = useRef<number | null>(null);
  const stepTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (agentTimerRef.current !== null) window.clearTimeout(agentTimerRef.current);
      if (testTimerRef.current !== null) window.clearTimeout(testTimerRef.current);
      if (stepTimerRef.current !== null) window.clearTimeout(stepTimerRef.current);
    };
  }, []);

  const handleCopyAgentPrompt = useCallback(async () => {
    if (!resolvedAgentPrompt) return;
    const ok = await copyTextToClipboard(resolvedAgentPrompt);
    if (!ok) return;
    setCopiedAgentPrompt(true);
    if (agentTimerRef.current !== null) window.clearTimeout(agentTimerRef.current);
    agentTimerRef.current = window.setTimeout(() => {
      setCopiedAgentPrompt(false);
      agentTimerRef.current = null;
    }, 2000);
  }, [resolvedAgentPrompt]);

  const handleCopyTestPrompt = useCallback(async () => {
    const ok = await copyTextToClipboard(pack.testPrompt);
    if (!ok) return;
    setCopiedTestPrompt(true);
    if (testTimerRef.current !== null) window.clearTimeout(testTimerRef.current);
    testTimerRef.current = window.setTimeout(() => {
      setCopiedTestPrompt(false);
      testTimerRef.current = null;
    }, 2000);
  }, [pack.testPrompt]);

  const handleCopyStep = useCallback(async (command: string, index: number) => {
    const ok = await copyTextToClipboard(command);
    if (!ok) return;
    setCopiedStepIdx(index);
    if (stepTimerRef.current !== null) window.clearTimeout(stepTimerRef.current);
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
      if (setupTab === "agent" && resolvedAgentPrompt) {
        void handleCopyAgentPrompt();
      } else {
        void handleCopyTestPrompt();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setupTab, resolvedAgentPrompt, handleCopyAgentPrompt, handleCopyTestPrompt]);

  const fileCount = pack.zipFileCount ?? pack.fileList.length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
          <CheckIcon className="h-3 w-3" />
          <span>Unlocked</span>
        </span>
        <div className="flex items-center gap-2.5 text-xs">
          <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
            {fileCount} files · 0 deps
          </span>
          {pack.repoUrl && (
            <>
              <span aria-hidden="true" className="text-zinc-700">
                ·
              </span>
              <a
                href={pack.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-zinc-400 transition hover:text-white"
              >
                <GitHubIcon className="h-3.5 w-3.5 shrink-0" />
                <span>Open source on GitHub &#8599;</span>
              </a>
            </>
          )}
        </div>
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

      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-medium text-zinc-400">Quick setup</h3>

          {resolvedAgentPrompt && (
            <div
              role="tablist"
              aria-label="Setup method"
              className="inline-flex items-center rounded-lg border border-white/[0.07] bg-[#0A0A0C] p-0.5 text-[11px]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={setupTab === "agent"}
                onClick={() => setSetupTab("agent")}
                className={
                  "cursor-pointer rounded-md px-2.5 py-1 font-medium transition " +
                  (setupTab === "agent"
                    ? "bg-white/[0.1] text-white"
                    : "text-zinc-500 hover:text-zinc-300")
                }
              >
                Ask your agent
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={setupTab === "cli"}
                onClick={() => setSetupTab("cli")}
                className={
                  "cursor-pointer rounded-md px-2.5 py-1 font-medium transition " +
                  (setupTab === "cli"
                    ? "bg-white/[0.1] text-white"
                    : "text-zinc-500 hover:text-zinc-300")
                }
              >
                Manual CLI
              </button>
            </div>
          )}
        </div>

        {setupTab === "agent" && resolvedAgentPrompt ? (
          <div className="space-y-2">
            <p className="text-xs text-zinc-500">
              Paste this into Claude Code, Cursor, Codex, or Hermes — your agent handles the rest.
            </p>

            <div className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#0A0A0C]">
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-2">
                <span className="font-mono text-[11px] text-zinc-500">
                  1-prompt installer
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyAgentPrompt()}
                  className={
                    "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition " +
                    (copiedAgentPrompt
                      ? "border border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                      : "bg-white text-zinc-950 hover:bg-zinc-200")
                  }
                >
                  {copiedAgentPrompt ? (
                    <>
                      <CheckIcon className="h-3 w-3" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon className="h-3 w-3" />
                      <span>Copy prompt</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto whitespace-pre-wrap p-3 font-mono text-[11px] leading-relaxed text-zinc-200 select-all">
                {resolvedAgentPrompt}
              </pre>
            </div>
          </div>
        ) : (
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
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-medium text-zinc-400">
            Verify routing (optional test prompt)
          </h3>
          <button
            type="button"
            onClick={() => void handleCopyTestPrompt()}
            className={
              "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition " +
              (copiedTestPrompt
                ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                : "border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:border-white/15 hover:text-white")
            }
          >
            {copiedTestPrompt ? (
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
