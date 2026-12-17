import { useCallback, useEffect, useRef, useState } from "react";

type TraceMode = "naive" | "guarded";

interface TraceEvent {
  turn: string;
  tag: string;
  tone: "danger" | "warn" | "teal" | "neutral" | "signal";
  actor: string;
  detail: string;
  costUsd: number;
  costLabel: string;
}

interface TraceScenario {
  label: string;
  shortCost: string;
  events: TraceEvent[];
  totalUsd: number;
  totalLabel: string;
  tokensLabel: string;
  cacheHitLabel: string;
  barWidthPct: number;
  summaryNote: string;
  footnote: string;
}

const NAIVE_BASELINE_USD = 3.35;

const SCENARIOS: Record<TraceMode, TraceScenario> = {
  naive: {
    label: "Naive Frontier Loop",
    shortCost: "$3.35",
    totalUsd: 3.35,
    totalLabel: "$3.35",
    tokensLabel: "1.12M in · 50k out",
    cacheHitLabel: "50% cache hit",
    barWidthPct: 100,
    summaryNote: "All 25 turns billed on claude-opus-5.5 ($4/$20) · unpinned provider cache thrash",
    footnote: "Runs at $6.70 / task if executed naively on gpt-6.3-astra or claude-fable-5.2 ($8/$40)",
    events: [
      {
        turn: "T01",
        tag: "RAW READ",
        tone: "danger",
        actor: "claude-opus-5.5",
        detail: "Read(package-lock.json) — 14,820 lines dumped into prompt",
        costUsd: 0.45,
        costLabel: "+$0.450"
      },
      {
        turn: "T04",
        tag: "BLIND 480L",
        tone: "warn",
        actor: "claude-opus-5.5",
        detail: "Read(src/auth/session.ts) — 480-line full file without offset/limit",
        costUsd: 0.26,
        costLabel: "+$0.260"
      },
      {
        turn: "T09",
        tag: "RAW LOGS",
        tone: "warn",
        actor: "claude-opus-5.5",
        detail: "Bash(npm test) — unpruned 412-line test & node_modules dump",
        costUsd: 0.48,
        costLabel: "+$0.480"
      },
      {
        turn: "T14",
        tag: "CACHE MISS",
        tone: "danger",
        actor: "unpinned proxy",
        detail: "OpenRouter bounced backend -> cold cache write (50% hit rate)",
        costUsd: 0.71,
        costLabel: "+$0.710"
      },
      {
        turn: "T19",
        tag: "STRIKE 3",
        tone: "danger",
        actor: "claude-opus-5.5",
        detail: "Blind retry #3 dragging full 45k-token conversation baggage",
        costUsd: 0.81,
        costLabel: "+$0.810"
      },
      {
        turn: "T25",
        tag: "25/25 T3",
        tone: "neutral",
        actor: "claude-opus-5.5",
        detail: "Docs, lint & boilerplate tests also billed at $4/$20 frontier rate",
        costUsd: 0.64,
        costLabel: "+$0.640"
      }
    ]
  },
  guarded: {
    label: "3-Tier + Context Guard",
    shortCost: "$0.64",
    totalUsd: 0.64,
    totalLabel: "$0.64",
    tokensLabel: "450k in · 42k out",
    cacheHitLabel: "85% cache hit",
    barWidthPct: 19.1,
    summaryNote: "10 T1 scout · 13 T2 builder (pinned) · 2 T3 architect · saves $2.71 / task",
    footnote: "vs $6.70 (-90%) on naive GPT-6.3 Astra",
    events: [
      {
        turn: "T01",
        tag: "EXIT 2 BLOCKED",
        tone: "signal",
        actor: "context-guard.mjs",
        detail: "Blocked Read(package-lock.json) before 14k lines entered context",
        costUsd: 0,
        costLabel: "$0.000"
      },
      {
        turn: "T02",
        tag: "T1:SCOUT",
        tone: "teal",
        actor: "deepseek-v4.1-flash-1214",
        detail: "rg -n + bounded Read -> returned 19-line Scout Brief ($0.034/1M)",
        costUsd: 0.001,
        costLabel: "+$0.001"
      },
      {
        turn: "T06",
        tag: "T3:ARCH",
        tone: "neutral",
        actor: "claude-opus-5.5",
        detail: "Read-only initial spec & edge cases (2 turns, zero file edits)",
        costUsd: 0.24,
        costLabel: "+$0.240"
      },
      {
        turn: "T11",
        tag: "T2:BUILD",
        tone: "teal",
        actor: "claude-sonnet-5.5",
        detail: "Surgical multi-file diff · provider-pinned 85% cache ($0.10/1M)",
        costUsd: 0.28,
        costLabel: "+$0.280"
      },
      {
        turn: "T18",
        tag: "RUN-LEAN",
        tone: "teal",
        actor: "run-lean.mjs",
        detail: "Compressed npm test output: 412 lines -> 28 lines (full log in /tmp)",
        costUsd: 0.112,
        costLabel: "+$0.112"
      },
      {
        turn: "T25",
        tag: "T1:SCOUT",
        tone: "teal",
        actor: "deepseek-v4.1-flash-1214",
        detail: "Remaining 9 T1 turns (lint, docs, boilerplate tests) · PASS exit 0",
        costUsd: 0.007,
        costLabel: "+$0.007"
      }
    ]
  }
};

function ReplayIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className="h-3 w-3"
    >
      <path
        d="M3.25 7.75a4.75 4.75 0 1 1 1.25 3.22M3.25 4.25v3.5h3.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function getTagClass(tone: TraceEvent["tone"]): string {
  switch (tone) {
    case "signal":
      return "border-orange-500/45 bg-orange-500/15 text-orange-300";
    case "danger":
      return "border-red-500/40 bg-red-500/12 text-red-300";
    case "warn":
      return "border-amber-500/35 bg-amber-500/10 text-amber-300";
    case "teal":
      return "border-emerald-500/35 bg-emerald-500/10 text-emerald-300";
    default:
      return "border-zinc-700 bg-zinc-900 text-zinc-300";
  }
}

export function TraceSimulator() {
  const [mode, setMode] = useState<TraceMode>("guarded");
  const [visibleCount, setVisibleCount] = useState<number>(6);
  const timerRef = useRef<number | null>(null);

  const scenario = SCENARIOS[mode];

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const triggerReplay = useCallback(
    (targetMode: TraceMode) => {
      clearTimer();
      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

      if (prefersReducedMotion) {
        setVisibleCount(SCENARIOS[targetMode].events.length);
        return;
      }

      setVisibleCount(1);
      let step = 1;
      const total = SCENARIOS[targetMode].events.length;
      timerRef.current = window.setInterval(() => {
        step += 1;
        setVisibleCount(step);
        if (step >= total) {
          clearTimer();
        }
      }, 115);
    },
    [clearTimer]
  );

  useEffect(() => {
    return () => clearTimer();
  }, [clearTimer]);

  const handleSelectMode = (nextMode: TraceMode) => {
    setMode(nextMode);
    triggerReplay(nextMode);
  };

  const runningUsd = scenario.events
    .slice(0, visibleCount)
    .reduce((sum, ev) => sum + ev.costUsd, 0);

  const isComplete = visibleCount >= scenario.events.length;

  return (
    <section
      aria-label="Simulated 25-turn routing trace"
      className="overflow-hidden rounded-lg border border-[#1F1F23] bg-[#0D0D10]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F1F23] bg-[#111114] px-3.5 py-2">
        <div className="flex items-center gap-2 font-mono text-[10px] tracking-wider text-zinc-400 uppercase">
          <span className="text-zinc-500">01 //</span>
          <span>SIMULATED 25-TURN TRACE · DEC 2026 RATES</span>
        </div>

        <button
          type="button"
          onClick={() => triggerReplay(mode)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-zinc-800 bg-zinc-950 px-2 py-1 font-mono text-[11px] text-zinc-300 transition hover:border-zinc-600 hover:text-zinc-100"
        >
          <ReplayIcon />
          <span>Replay trace</span>
        </button>
      </div>

      <div
        role="tablist"
        aria-label="Routing mode comparison"
        className="grid grid-cols-2 gap-1.5 border-b border-[#1F1F23] bg-[#0A0A0D] p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "naive"}
          onClick={() => handleSelectMode("naive")}
          className={
            "flex cursor-pointer flex-col items-start gap-1 rounded border px-2.5 py-2 font-mono text-[11px] transition sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-3 sm:text-xs " +
            (mode === "naive"
              ? "border-red-500/40 bg-zinc-900 text-zinc-100"
              : "border-transparent bg-transparent text-zinc-500 hover:border-zinc-800 hover:text-zinc-300")
          }
        >
          <span className="text-left leading-tight">Naive Frontier Loop</span>
          <span
            className={
              "shrink-0 tabular-nums " +
              (mode === "naive" ? "text-red-300" : "text-zinc-500")
            }
          >
            $3.35
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === "guarded"}
          onClick={() => handleSelectMode("guarded")}
          className={
            "flex cursor-pointer flex-col items-start gap-1 rounded border px-2.5 py-2 font-mono text-[11px] transition sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-3 sm:text-xs " +
            (mode === "guarded"
              ? "border-emerald-500/40 bg-zinc-900 text-zinc-100"
              : "border-transparent bg-transparent text-zinc-500 hover:border-zinc-800 hover:text-zinc-300")
          }
        >
          <span className="text-left leading-tight">3-Tier + Context Guard</span>
          <span className="flex shrink-0 items-center gap-1.5 tabular-nums">
            <span className={mode === "guarded" ? "text-emerald-300" : "text-zinc-500"}>
              $0.64
            </span>
            <span className="rounded border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
              -81%
            </span>
          </span>
        </button>
      </div>

      <div className="bg-[#070709] px-3 py-2.5 sm:px-4">
        <ol className="divide-y divide-[#18181B]">
          {scenario.events.map((ev, index) => {
            const shown = index < visibleCount;
            return (
              <li
                key={mode + "-" + ev.turn}
                className={
                  "grid grid-cols-[2.25rem_1fr_auto] items-baseline gap-x-2.5 gap-y-1 py-2 font-mono text-[11px] transition-opacity duration-150 sm:grid-cols-[2.25rem_6.75rem_1fr_4.5rem] sm:items-center sm:text-xs " +
                  (shown ? "opacity-100" : "opacity-15")
                }
              >
                <span className="text-[10px] text-zinc-500 tabular-nums">
                  {ev.turn}
                </span>

                <span className="col-start-2 flex min-w-0 items-center gap-2 sm:col-start-auto">
                  <span
                    className={
                      "inline-block shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold tracking-tight whitespace-nowrap " +
                      getTagClass(ev.tone)
                    }
                  >
                    {ev.tag}
                  </span>
                  <span className="truncate text-[10px] text-zinc-500 sm:hidden">
                    {ev.actor}
                  </span>
                </span>

                <div className="col-span-2 col-start-2 min-w-0 sm:col-span-1 sm:col-start-auto">
                  <span className="hidden text-zinc-400 sm:inline">
                    {ev.actor}
                  </span>
                  <span className="hidden text-zinc-600 sm:inline"> · </span>
                  <span className="text-zinc-300">{ev.detail}</span>
                </div>

                <span
                  className={
                    "col-start-3 row-start-1 text-right text-[11px] tabular-nums sm:col-start-auto sm:row-start-auto " +
                    (ev.costUsd === 0
                      ? "text-emerald-400"
                      : mode === "naive"
                        ? "text-red-300/90"
                        : "text-zinc-300")
                  }
                >
                  {ev.costLabel}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="space-y-2.5 border-t border-[#1F1F23] bg-[#101013] px-3.5 py-3 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[10px] tracking-wider text-zinc-500 uppercase">
              SESSION TOTAL
            </span>
            <span
              className={
                "text-sm font-semibold tabular-nums " +
                (mode === "guarded" ? "text-emerald-300" : "text-red-300")
              }
            >
              ${runningUsd.toFixed(2)}
            </span>
            {mode === "guarded" ? (
              <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 tabular-nums">
                -81% vs $3.35
              </span>
            ) : (
              <span className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-400">
                BASELINE
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400 tabular-nums">
            <span>{scenario.tokensLabel}</span>
            <span className="text-zinc-700">|</span>
            <span
              className={
                mode === "guarded" ? "text-emerald-400" : "text-amber-300"
              }
            >
              {scenario.cacheHitLabel}
            </span>
          </div>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-sm bg-zinc-900">
          <div
            className={
              "h-full transition-all duration-300 " +
              (mode === "guarded" ? "bg-emerald-400" : "bg-red-400/80")
            }
            style={{
              width: isComplete
                ? `${scenario.barWidthPct}%`
                : `${Math.max(4, (runningUsd / NAIVE_BASELINE_USD) * 100)}%`
            }}
          />
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 font-mono text-[10px]">
          <p className="text-zinc-500">{scenario.summaryNote}</p>
          <p className="text-zinc-600 tabular-nums">{scenario.footnote}</p>
        </div>
      </div>
    </section>
  );
}
