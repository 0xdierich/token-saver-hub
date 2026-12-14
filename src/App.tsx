import { useEffect, useMemo, useState } from "react";
import packsData from "./data/packs.json";
import type { Pack } from "./types/pack";
import { PackHeader } from "./components/PackHeader";
import { TraceSimulator } from "./components/TraceSimulator";
import { KitInspector } from "./components/KitInspector";
import { UnlockFlow } from "./components/UnlockFlow";
import { readUnlockState, writeUnlockState } from "./utils/unlock";

const packs = packsData as Pack[];

function getQueryParams(): { packSlug: string | null; isDebug: boolean } {
  const params = new URLSearchParams(window.location.search);
  return {
    packSlug: params.get("pack"),
    isDebug: params.get("debug") === "1"
  };
}

export function App() {
  const { packSlug, isDebug } = useMemo(() => getQueryParams(), []);

  const pack = useMemo(() => {
    if (packSlug) {
      const matched = packs.find((item) => item.slug === packSlug);
      if (matched) return matched;
    }
    return packs[0];
  }, [packSlug]);

  const [unlocked, setUnlocked] = useState<boolean>(() =>
    readUnlockState(pack.id)
  );
  const [flowKey, setFlowKey] = useState(0);

  useEffect(() => {
    document.title = pack.title;
  }, [pack.title]);

  const handleUnlock = () => {
    writeUnlockState(pack.id, true);
    setUnlocked(true);
  };

  const handleResetLock = () => {
    writeUnlockState(pack.id, false);
    setUnlocked(false);
    setFlowKey((current) => current + 1);
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100">
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-8 sm:px-6 sm:py-12">
        <PackHeader pack={pack} />

        <TraceSimulator />

        <KitInspector pack={pack} />

        <UnlockFlow
          key={pack.id + "-" + flowKey}
          pack={pack}
          unlocked={unlocked}
          onUnlock={handleUnlock}
        />

        <footer className="flex items-center justify-between gap-4 border-t border-[#18181B] pt-4 font-mono text-[11px] text-zinc-500">
          <a
            href="https://x.com/0xdierich"
            target="_blank"
            rel="noopener noreferrer"
            className="text-zinc-500 transition hover:text-zinc-200"
          >
            Built by @0xdierich
          </a>
          <div className="flex items-center gap-4">
            <span className="hidden text-zinc-600 sm:inline">
              static · zero backend · zero trackers
            </span>
            {isDebug && (
              <button
                type="button"
                onClick={handleResetLock}
                className="cursor-pointer text-zinc-400 underline decoration-zinc-700 underline-offset-4 transition hover:text-zinc-100"
              >
                Reset lock
              </button>
            )}
          </div>
        </footer>
      </main>
    </div>
  );
}

export default App;
