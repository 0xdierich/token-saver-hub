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

function ExternalIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5">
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
      const diagnosis = diagnosePostUrl(candidate, pack.postId, pack.xHandle);
      if (!diagnosis.ok) {
        setValidationError(diagnosis.message);
        return;
      }

      setValidationError(null);
      setClipboardHint(null);
      setStep(2);
    },
    [pack.postId, pack.xHandle]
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
      setClipboardHint("Press Cmd+V or Ctrl+V to paste the link.");
      return;
    }

    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        inputRef.current?.focus();
        setClipboardHint("Your clipboard is empty — copy the X post link first.");
        return;
      }
      setUrlInput(text);
      validateAndAdvance(text);
    } catch {
      inputRef.current?.focus();
      setClipboardHint("Press Cmd+V or Ctrl+V to paste the link.");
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

  const steps: Array<{ id: FlowStep; label: string }> = [
    { id: 1, label: "1. Link" },
    { id: 2, label: "2. Follow" },
    { id: 3, label: "3. Download" }
  ];

  const followUrl = getFollowIntentUrl(pack.xHandle);

  const inputBorderClass = validationError
    ? "border-red-500/50 focus:border-red-400/80"
    : "border-white/[0.09] focus:border-white/25";

  return (
    <section
      aria-label="Unlock kit"
      className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111113] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_24px_60px_-24px_rgba(0,0,0,0.88)]"
    >
      <div className="border-b border-white/[0.06] px-5 py-3 sm:px-6">
        <ol className="flex items-center justify-between gap-2 text-xs">
          {steps.map((item) => {
            const isComplete = step > item.id || (step === 3 && item.id === 3);
            const isActive = step === item.id;
            return (
              <li key={item.id} className="flex items-center gap-1.5">
                <span
                  className={
                    "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] transition " +
                    (isComplete
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                      : isActive
                        ? "border-white/30 bg-white text-zinc-950"
                        : "border-white/[0.09] bg-transparent text-zinc-600")
                  }
                >
                  {isComplete ? (
                    <CheckIcon className="h-2.5 w-2.5" />
                  ) : (
                    <span className="h-1 w-1 rounded-full bg-current" />
                  )}
                </span>
                <span
                  className={
                    "whitespace-nowrap transition " +
                    (isComplete
                      ? "text-emerald-400"
                      : isActive
                        ? "font-medium text-white"
                        : "text-zinc-500")
                  }
                >
                  {item.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="p-4 sm:p-6">
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-[15px] font-medium text-white">
                Paste the X post link
              </h2>
              <p className="text-[13px] text-zinc-400">
                Copy the share link from @{pack.xHandle}&apos;s X post to unlock.
              </p>
            </div>

            <form onSubmit={handleSubmitLink} noValidate className="space-y-2.5">
              <div className="relative flex items-center">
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
                  placeholder={`https://x.com/${pack.xHandle}/status/...`}
                  aria-label="X post URL"
                  aria-invalid={validationError ? "true" : "false"}
                  className={
                    "w-full rounded-xl border bg-[#0A0A0C] py-2.5 pl-3.5 pr-[4.5rem] font-mono text-xs text-zinc-100 placeholder:text-zinc-600 transition focus:outline-none " +
                    inputBorderClass
                  }
                />
                <button
                  type="button"
                  onClick={() => void handlePasteClick()}
                  className="absolute right-1.5 inline-flex cursor-pointer items-center rounded-lg border border-white/[0.08] bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/15 hover:bg-white/[0.09] hover:text-white"
                >
                  Paste
                </button>
              </div>

              <button
                type="submit"
                className="flex w-full cursor-pointer items-center justify-center rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-zinc-200 active:scale-[0.995]"
              >
                Continue
              </button>

              {validationError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-500/25 bg-red-500/[0.08] px-3 py-2 text-xs leading-relaxed text-red-300"
                >
                  {validationError}
                </p>
              )}

              {clipboardHint && !validationError && (
                <p className="text-xs text-zinc-400">{clipboardHint}</p>
              )}
            </form>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
              <CheckIcon className="h-3 w-3" />
              <span>Post link verified</span>
            </div>

            <div className="space-y-1">
              <h2 className="text-[15px] font-medium text-white">
                Follow @{pack.xHandle} on X
              </h2>
              <p className="text-[13px] text-zinc-400">
                Opens X in a new tab. Downloads unlock as soon as you return.
              </p>
            </div>

            <div className="space-y-3">
              <a
                href={followUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleFollowClick}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-zinc-200 active:scale-[0.995]"
              >
                <span>Follow @{pack.xHandle}</span>
                <ExternalIcon />
              </a>

              {awaitingFollow && (
                <div className="space-y-2 rounded-xl border border-white/[0.07] bg-[#0A0A0C] px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-2 text-zinc-300">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                      <span>Unlocking downloads…</span>
                    </span>
                    <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                      {remainingSeconds.toFixed(1)}s
                    </span>
                  </div>
                  <div className="h-[2px] w-full overflow-hidden rounded-full bg-zinc-800">
                    <div className="animate-unlock-progress h-full w-full bg-emerald-400" />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 3 && <UnlockedView pack={pack} badgeLabel="Unlocked" />}
      </div>
    </section>
  );
}
