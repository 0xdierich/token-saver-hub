import { useEffect, useMemo, useState } from "react";
import packsData from "./data/packs.json";
import type { Pack } from "./types/pack";
import { PackHeader } from "./components/PackHeader";
import { OpenPackHub } from "./components/OpenPackHub";
import { UnlockFlow } from "./components/UnlockFlow";
import { Modal } from "./components/Modal";
import { KitInspector } from "./components/KitInspector";
import { TraceSimulator } from "./components/TraceSimulator";
import { readUnlockState, writeUnlockState } from "./utils/unlock";

const packs = packsData as Pack[];

type ActiveModal = "contents" | "math" | null;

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

  const isGated = pack.gated === true;

  const [unlocked, setUnlocked] = useState<boolean>(() =>
    isGated ? readUnlockState(pack.id) : true
  );
  const [flowKey, setFlowKey] = useState(0);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);

  useEffect(() => {
    document.title = pack.title;
  }, [pack.title]);

  const handleUnlock = () => {
    if (!isGated) return;
    writeUnlockState(pack.id, true);
    setUnlocked(true);
  };

  const handleResetLock = () => {
    if (!isGated) return;
    writeUnlockState(pack.id, false);
    setUnlocked(false);
    setFlowKey((current) => current + 1);
  };

  const fileCount = pack.zipFileCount ?? pack.fileList.length;

  return (
    <div className="canvas-wash flex min-h-screen flex-col px-4 text-zinc-100 sm:px-6">
      <main className="flex flex-1 flex-col items-center justify-center py-6 sm:py-10">
        <div className="w-full max-w-[560px]">
          <PackHeader pack={pack} />

          <div className="mt-6">
            {isGated ? (
              <UnlockFlow
                key={pack.id + "-" + flowKey}
                pack={pack}
                unlocked={unlocked}
                onUnlock={handleUnlock}
              />
            ) : (
              <OpenPackHub pack={pack} />
            )}
          </div>

          <nav
            aria-label="Kit details"
            className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-zinc-500"
          >
            <button
              type="button"
              onClick={() => setActiveModal("contents")}
              className="cursor-pointer rounded px-1.5 py-1 transition hover:text-zinc-200"
            >
              What&apos;s inside ({fileCount} files)
            </button>
            <span aria-hidden="true" className="text-zinc-700">
              ·
            </span>
            <button
              type="button"
              onClick={() => setActiveModal("math")}
              className="cursor-pointer rounded px-1.5 py-1 transition hover:text-zinc-200"
            >
              Cost math ($3.35 &rarr; $0.64)
            </button>
          </nav>
        </div>
      </main>

      <footer className="flex items-center justify-center gap-3 pb-5 pt-1 text-xs text-zinc-600">
        <a
          href={`https://x.com/${pack.xHandle}`}
          target="_blank"
          rel="noopener noreferrer"
          className="transition hover:text-zinc-300"
        >
          Built by @{pack.xHandle}
        </a>
        {isGated && isDebug && (
          <>
            <span aria-hidden="true" className="text-zinc-800">
              ·
            </span>
            <button
              type="button"
              onClick={handleResetLock}
              className="cursor-pointer text-zinc-500 underline decoration-zinc-700 underline-offset-4 transition hover:text-zinc-200"
            >
              Reset
            </button>
          </>
        )}
      </footer>

      <Modal
        open={activeModal === "contents"}
        title="What's inside"
        subtitle={`${fileCount} files · ${pack.fileList.length} modules · click any row to inspect`}
        onClose={() => setActiveModal(null)}
      >
        <KitInspector pack={pack} />
      </Modal>

      <Modal
        open={activeModal === "math"}
        title="25-turn cost math"
        subtitle="Dec 17, 2026 Artificial Analysis + OpenRouter rates"
        onClose={() => setActiveModal(null)}
      >
        <TraceSimulator />
      </Modal>
    </div>
  );
}

export default App;
