import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Pack } from "../types/pack";
import { diagnosePostUrl, getFollowIntentUrl } from "../utils/unlock";
import { UnlockedView } from "./UnlockedView";

interface UnlockFlowProps {
  pack: Pack;
  unlocked: boolean;
  onUnlock: () => void;
}

type FlowStep = 1 | 2 | 3;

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

function ClipboardIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className="h-3.5 w-3.5"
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

function ExternalIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className="h-3.5 w-3.5"
    >
      <path
        d="M6.5 3.5H4a1 1 0 0 0-1 1V12a1 1 0 0 0 1 1h7.5a1 1 0 0 0 1-1V9.5M9.5 3h3.5m0 0v3.5m0-3.5L7.5 8.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CornerCrosshairs() {
  const base =
    "pointer-events-none absolute z-10 select-none font-mono text-[11px] leading-none text-zinc-600";
  return (
    <>
      <span aria-hidden="true" className={base + " -top-1.5 -left-1.5"}>+</span>
      <span aria-hidden="true" className={base + " -top-1.5 -right-1.5"}>+</span>
      <span aria-hidden="true" className={base + " -bottom-1.5 -left-1.5"}>+</span>
      <span aria-hidden="true" className={base + " -right-1.5 -bottom-1.5"}>+</span>
    </>
  );
}

export function UnlockFlow({ pack, unlocked, onUnlock }: UnlockFlowProps) {
  const [step, setStep] = useState<FlowStep>(unlocked ? 3 : 1);
  const [urlInput, setUrlInput] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [clipboardHint, setClipboardHint] = useState<string | null>(null);
  const [awaitingFollow, setAwaitingFollow] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(2.5);

  const inputRef = useRef<HTMLInputElement>(null);
  const cleanupFollowRef = useRef<(() => void) | null>(null);

  const clearFollowWatch = useCallback(() => {
    if (cleanupFollowRef.current) {
      cleanupFollowRef.current();
      cleanupFollowRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (unlocked) {
      clearFollowWatch();
      setAwaitingFollow(false);
      setStep(3);
    }
  }, [unlocked, clearFollowWatch]);

  useEffect(() => {
    return () => {
      clearFollowWatch();
    };
  }, [clearFollowWatch]);

  const validateAndAdvance = useCallback(
    (candidate: string) => {
      const diagnosis = diagnosePostUrl(candidate, pack.postId);
      if (!diagnosis.ok) {
        setValidationError(diagnosis.message);
        return;
      }

      setValidationError(null);
      setClipboardHint(null);
      setStep(2);
    },
    [pack.postId]
  );

  useEffect(() => {
    if (step !== 1) return;

    const handleGlobalPaste = (event: ClipboardEvent) => {
      const active = document.activeElement;
      const isOurInput = active === inputRef.current;
      const tag = active?.tagName.toLowerCase();
      if (!isOurInput && (tag === "input" || tag === "textarea")) {
        return;
      }

      const pasted = event.clipboardData?.getData("text")?.trim();
      if (!pasted) return;

      event.preventDefault();
      setUrlInput(pasted);
      validateAndAdvance(pasted);
    };

    window.addEventListener("paste", handleGlobalPaste);
    return () => window.removeEventListener("paste", handleGlobalPaste);
  }, [step, validateAndAdvance]);

  const handleSubmitLink = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    validateAndAdvance(urlInput);
  };

  const handlePasteClick = async () => {
    setValidationError(null);
    setClipboardHint(null);

    if (!navigator.clipboard?.readText) {
      inputRef.current?.focus();
      setClipboardHint("Clipboard API unavailable — press Cmd+V / Ctrl+V anywhere.");
      return;
    }

    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        inputRef.current?.focus();
        setClipboardHint("Clipboard is empty — copy the X post link first.");
        return;
      }
      setUrlInput(text);
      validateAndAdvance(text);
    } catch {
      inputRef.current?.focus();
      setClipboardHint("Clipboard permission blocked — press Cmd+V / Ctrl+V anywhere.");
    }
  };

  const completeUnlock = useCallback(() => {
    clearFollowWatch();
    setAwaitingFollow(false);
    setStep(3);
    onUnlock();
  }, [clearFollowWatch, onUnlock]);

  const handleFollowClick = () => {
    clearFollowWatch();
    setAwaitingFollow(true);
    setRemainingSeconds(2.5);

    const startedAt = Date.now();
    let settled = false;

    const finish = () => {
      if (settled) return;
      settled = true;
      completeUnlock();
    };

    const handleWindowFocus = () => finish();
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        finish();
      }
    };

    const countdownInterval = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const left = Math.max(0, (2500 - elapsed) / 1000);
      setRemainingSeconds(left);
    }, 100);

    const armListenersTimer = window.setTimeout(() => {
      window.addEventListener("focus", handleWindowFocus);
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }, 100);

    const fallbackTimer = window.setTimeout(finish, 2500);

    cleanupFollowRef.current = () => {
      window.clearInterval(countdownInterval);
      window.clearTimeout(armListenersTimer);
      window.clearTimeout(fallbackTimer);
      window.removeEventListener("focus", handleWindowFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  };

  const steps: Array<{ id: FlowStep; idx: string; label: string }> = [
    { id: 1, idx: "01", label: "Paste link" },
    { id: 2, idx: "02", label: "Follow" },
    { id: 3, idx: "03", label: "Unlocked" }
  ];

  const followUrl = getFollowIntentUrl(pack.xHandle);

  const inputBorderClass = validationError
    ? "border-red-500/70 focus:border-red-400"
    : "border-[#242429] focus:border-zinc-500";

  return (
    <section
      aria-label="Unlock kit"
      className="relative rounded-lg border border-[#1F1F23] bg-[#0D0D10]"
    >
      <CornerCrosshairs />

      <div className="rounded-t-lg border-b border-[#1F1F23] bg-[#111114] px-4 py-3 sm:px-5">
        <ol className="grid grid-cols-3 gap-2">
          {steps.map((item) => {
            const isComplete = step > item.id || (step === 3 && item.id === 3);
            const isActive = step === item.id;
            return (
              <li
                key={item.id}
                className="flex items-center gap-2 font-mono text-[11px] sm:text-xs"
              >
                <span
                  className={
                    "flex h-5 min-w-[1.5rem] shrink-0 items-center justify-center rounded border px-1 tabular-nums " +
                    (isComplete
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                      : isActive
                        ? "border-zinc-400 bg-zinc-100 font-semibold text-zinc-950"
                        : "border-[#242429] bg-[#09090B] text-zinc-500")
                  }
                >
                  {isComplete ? <CheckIcon className="h-3 w-3" /> : item.idx}
                </span>
                <span
                  className={
                    isComplete
                      ? "truncate text-emerald-400"
                      : isActive
                        ? "truncate font-medium text-zinc-100"
                        : "truncate text-zinc-500"
                  }
                >
                  {item.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="p-5 sm:p-6">
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-medium text-zinc-100">
                  Paste the X post link
                </h2>
                <span className="rounded border border-[#242429] bg-[#141418] px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                  Cmd/Ctrl+V anywhere
                </span>
              </div>
              <p className="text-sm text-zinc-400">
                Copy the share URL from the X post to verify and advance to Step 2.
              </p>
            </div>

            <form onSubmit={handleSubmitLink} noValidate className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex flex-1 items-center">
                  <input
                    ref={inputRef}
                    type="url"
                    inputMode="url"
                    autoComplete="off"
                    spellCheck={false}
                    value={urlInput}
                    onChange={(event) => {
                      setUrlInput(event.target.value);
                      if (validationError) setValidationError(null);
                      if (clipboardHint) setClipboardHint(null);
                    }}
                    placeholder="https://x.com/0xdierich/status/..."
                    aria-label="X post URL"
                    aria-invalid={validationError ? "true" : "false"}
                    className={
                      "w-full rounded-md border bg-[#070709] py-2.5 pl-3 pr-20 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none sm:text-sm " +
                      inputBorderClass
                    }
                  />
                  <button
                    type="button"
                    onClick={() => void handlePasteClick()}
                    className="absolute right-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#27272A] bg-[#141418] px-2.5 py-1.5 font-mono text-xs text-zinc-200 transition hover:border-zinc-500 hover:bg-zinc-800 hover:text-zinc-50"
                  >
                    <ClipboardIcon />
                    <span>Paste</span>
                  </button>
                </div>

                <button
                  type="submit"
                  className="inline-flex cursor-pointer items-center justify-center rounded-md bg-zinc-100 px-4 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-white active:scale-[0.99] sm:shrink-0"
                >
                  Verify link
                </button>
              </div>

              {validationError && (
                <p
                  role="alert"
                  className="rounded-md border border-red-500/35 bg-red-500/10 px-3 py-2 font-mono text-[11px] leading-relaxed text-red-300"
                >
                  {validationError}
                </p>
              )}

              {clipboardHint && !validationError && (
                <p className="font-mono text-[11px] text-zinc-400">
                  {clipboardHint}
                </p>
              )}
            </form>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs text-emerald-300">
              <CheckIcon className="h-3.5 w-3.5" />
              <span>[OK] Post link verified</span>
            </div>

            <div className="space-y-1">
              <h2 className="text-base font-medium text-zinc-100">
                Follow @{pack.xHandle} on X
              </h2>
              <p className="text-sm text-zinc-400">
                Opens X in a new tab. Downloads unlock immediately on tab return or after the 2.5s timer.
              </p>
            </div>

            <div className="space-y-3">
              <a
                href={followUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleFollowClick}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-zinc-100 px-4 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-white active:scale-[0.99] sm:w-auto"
              >
                <span>Follow @{pack.xHandle} on X</span>
                <ExternalIcon />
              </a>

              {awaitingFollow && (
                <div className="space-y-2 rounded-md border border-[#1F1F23] bg-[#070709] p-3">
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-emerald-300">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                      <span>Waiting for tab return...</span>
                    </span>
                    <span className="tabular-nums text-zinc-400">
                      auto-unlocking in {remainingSeconds.toFixed(1)}s
                    </span>
                  </div>
                  <div className="h-[2px] w-full overflow-hidden bg-zinc-800">
                    <div className="animate-unlock-progress h-full w-full bg-emerald-400" />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 3 && <UnlockedView pack={pack} />}
      </div>
    </section>
  );
}
