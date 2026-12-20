import { useState } from "react";
import packsData from "./data/packs.json";
import type { Pack } from "./types/pack";
import { OpenPackHub } from "./components/OpenPackHub";
import { UnlockFlow } from "./components/UnlockFlow";
import { Icon } from "./components/Icon";
import { Details, type View } from "./components/Details";
import { readUnlockState, writeUnlockState } from "./utils/unlock";

const packs = packsData as Pack[];
const params = new URLSearchParams(window.location.search);
const pack = packs.find(item => item.slug === params.get("pack")) ?? packs[0];
if (pack !== packs[0]) document.title = pack.title;

export function App() {
  const isGated = pack.gated === true;
  const [unlocked, setUnlocked] = useState(() => (isGated ? readUnlockState(pack.id) : true));
  const [view, setView] = useState<View | null>(null);
  const [reset, setReset] = useState(0);

  function save(value: boolean) {
    if (!isGated) return;
    writeUnlockState(pack.id, value);
    setUnlocked(value);
    if (!value) setReset(n => n + 1);
  }

  return (
    <div className="page">
      <picture aria-hidden="true">
        <source media="(max-width: 680px)" srcSet="/valley-mobile.webp" />
        <img className="valley" src="/valley.webp" fetchPriority="high" alt="" />
      </picture>
      <header className="masthead flex items-center justify-between">
        <a className="creator flex items-center gap-2" href={`https://x.com/${pack.xHandle}`} target="_blank" rel="noreferrer">
          <img src="/creator-avatar.webp" width="30" height="30" alt="" />
          @{pack.xHandle}
        </a>
        <nav className="flex items-center gap-6" aria-label="Kit links">
          <button onClick={() => setView("sample")} className="sample-link">
            <Icon name="play" size={15} /> Sample run
          </button>
          <a className="github" href={pack.repoUrl} target="_blank" rel="noreferrer">
            <Icon name="github" size={17} /> GitHub <Icon name="external" size={14} />
          </a>
        </nav>
      </header>
      <main className="mx-auto max-w-4xl">
        <div className="intro">
          <h1>{pack.title}</h1>
          <p>{pack.subtitle}</p>
        </div>
        <div className="workspace mx-auto">
          {isGated ? (
            <UnlockFlow key={reset} pack={pack} unlocked={unlocked} onUnlock={() => save(true)} />
          ) : (
            <OpenPackHub pack={pack} />
          )}
          <nav className="explore" aria-label="Explore the kit">
            <button onClick={() => setView("contents")}><Icon name="folder" /> What's inside</button>
            <button onClick={() => setView("cost")}><Icon name="calculator" /> Cost calculator</button>
          </nav>
        </div>
      </main>
      <footer>
        Node.js LTS <span>·</span> Zero dependencies <span>·</span>
        <a href={`${pack.repoUrl}/blob/main/LICENSE`} target="_blank" rel="noreferrer">MIT license</a>
        {isGated && params.get("debug") === "1" && <button onClick={() => save(false)}>Reset</button>}
      </footer>
      {view && <Details view={view} pack={pack} onClose={() => setView(null)} />}
    </div>
  );
}
