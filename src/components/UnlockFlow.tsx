import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Pack } from "../types/pack";
import { getFollowIntentUrl, isValidPostUrl } from "../utils/unlock";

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

function DownloadIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className="h-4 w-4"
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

export function UnlockFlow({ pack, unlocked, onUnlock }: UnlockFlowProps) {
  const [step, setStep] = useState<FlowStep>(unlocked ? 3 : 1);
  const [urlInput, setUrlInput] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [clipboardHint, setClipboardHint] = useState<string | null>(null);
  const [awaitingFollow, setAwaitingFollow] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const cleanupFollowRef = useRef<(() => void) | null>(null);
  const copyTimerRef = useRef<number | null>(null);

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
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, [clearFollowWatch]);

  const validateAndAdvance = useCallback(
    (candidate: string) => {
      const trimmed = candidate.trim();
      if (!trimmed) {
        setValidationError("Paste the X post link to continue.");
        return;
      }

      if (!isValidPostUrl(trimmed, pack.postId)) {
        setValidationError(
          "Link does not match this kit's X post. Copy the link directly from the post (x.com/.../status/...) and paste it here."
        );
        return;
      }

      setValidationError(null);
      setClipboardHint(null);
      setStep(2);
    },
    [pack.postId]
  );

  const handleSubmitLink = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    validateAndAdvance(urlInput);
  };

  const handlePasteClick = async () => {
    setValidationError(null);
    setClipboardHint(null);

    if (!navigator.clipboard?.readText) {
      inputRef.current?.focus();
      setClipboardHint("Clipboard API unavailable — paste manually with Ctrl+V / Cmd+V.");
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
      setClipboardHint("Clipboard permission blocked — press Ctrl+V / Cmd+V in the box.");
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

    const armListenersTimer = window.setTimeout(() => {
      window.addEventListener("focus", handleWindowFocus);
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }, 100);

    const fallbackTimer = window.setTimeout(finish, 2500);

    cleanupFollowRef.current = () => {
      window.clearTimeout(armListenersTimer);
      window.clearTimeout(fallbackTimer);
      window.removeEventListener("focus", handleWindowFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  };

  const handleCopyPrompt = async () => {
    let didCopy = false;

    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(pack.testPrompt);
        didCopy = true;
      } catch {
        didCopy = false;
      }
    }

    if (!didCopy) {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = pack.testPrompt;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        didCopy = document.execCommand("copy");
        document.body.removeChild(textarea);
      } catch {
        didCopy = false;
      }
    }

    if (didCopy) {
      setCopiedPrompt(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedPrompt(false);
        copyTimerRef.current = null;
      }, 2000);
    }
  };

  const steps: Array<{ id: FlowStep; label: string }> = [
    { id: 1, label: "Paste link" },
    { id: 2, label: "Follow" },
    { id: 3, label: "Unlocked" }
  ];

  const followUrl = getFollowIntentUrl(pack.xHandle);

  const inputBorderClass = validationError
    ? "border-red-500/70 focus:border-red-400"
    : "border-zinc-800 focus:border-zinc-500";

  const copyButtonClass = copiedPrompt
    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
    : "border-zinc-700/80 bg-zinc-900 text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800 hover:text-zinc-50";

  return (
    <section
      aria-label="Unlock kit"
      className="overflow-hidden rounded-lg border border-zinc-800/90 bg-zinc-900/60"
    >
      <div className="border-b border-zinc-800/80 bg-zinc-900/90 px-4 py-3 sm:px-5">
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
                    isComplete
                      ? "flex h-5 w-5 shrink-0 items-center justify-center rounded border border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                      : isActive
                        ? "flex h-5 w-5 shrink-0 items-center justify-center rounded border border-zinc-500 bg-zinc-100 font-semibold text-zinc-950"
                        : "flex h-5 w-5 shrink-0 items-center justify-center rounded border border-zinc-800 bg-zinc-950 text-zinc-500"
                  }
                >
                  {isComplete ? <CheckIcon className="h-3 w-3" /> : item.id}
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
              <h2 className="text-base font-medium text-zinc-100">
                Paste the X post link
              </h2>
              <p className="text-sm text-zinc-400">
                Copy the share link from the X post and paste it below to unlock Step 2.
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
                    placeholder="https://x.com/..."
                    aria-label="X post URL"
                    aria-invalid={validationError ? "true" : "false"}
                    className={"w-full rounded-md border bg-zinc-950 py-2.5 pl-3 pr-20 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none sm:text-sm " + inputBorderClass}
                  />
                  <button
                    type="button"
                    onClick={handlePasteClick}
                    className="absolute right-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded border border-zinc-700/80 bg-zinc-900 px-2.5 py-1.5 font-mono text-xs text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800 hover:text-zinc-50"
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
                  className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs leading-relaxed text-red-300"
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
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs text-emerald-300">
              <CheckIcon className="h-3.5 w-3.5" />
              <span>Post link verified</span>
            </div>

            <div className="space-y-1">
              <h2 className="text-base font-medium text-zinc-100">
                Follow @{pack.xHandle} on X
              </h2>
              <p className="text-sm text-zinc-400">
                Click below to open X in a new tab. Downloads unlock as soon as you return.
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
                <div className="flex items-center gap-2 font-mono text-xs text-emerald-400">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                  <span>Waiting for return — unlocking automatically…</span>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs text-emerald-300">
                <CheckIcon className="h-3.5 w-3.5" />
                <span>Unlocked</span>
              </div>
              <span className="font-mono text-[11px] text-zinc-500">
                Saved in this browser
              </span>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <a
                href={pack.downloadZipUrl}
                download
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-zinc-100 px-4 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-white active:scale-[0.99]"
              >
                <DownloadIcon />
                <span>Download full kit (.zip)</span>
              </a>

              <a
                href={pack.downloadMdUrl}
                download
                className="inline-flex items-center justify-center gap-2 rounded-md border border-zinc-700 bg-zinc-950 px-4 py-2.5 font-mono text-xs text-zinc-200 transition hover:border-zinc-500 hover:bg-zinc-900 hover:text-zinc-50 sm:shrink-0"
              >
                <DownloadIcon />
                <span>context-diet.skill.md</span>
              </a>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                One-time setup
              </h3>
              <ol className="space-y-2.5 rounded-md border border-zinc-800/80 bg-zinc-950/80 p-4">
                {pack.setupSteps.map((line, index) => (
                  <li
                    key={line}
                    className="flex items-start gap-3 text-xs leading-relaxed text-zinc-300 sm:text-sm"
                  >
                    <span className="mt-0.5 font-mono text-[11px] text-zinc-500">
                      0{index + 1}
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  Test prompt
                </h3>
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className={"inline-flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-xs transition " + copyButtonClass}
                >
                  {copiedPrompt ? (
                    <>
                      <CheckIcon className="h-3.5 w-3.5" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <ClipboardIcon />
                      <span>Copy prompt</span>
                    </>
                  )}
                </button>
              </div>

              <pre className="overflow-x-auto whitespace-pre-wrap rounded-md border border-zinc-800/80 bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-200 select-all sm:text-[13px]">
                {pack.testPrompt}
              </pre>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
