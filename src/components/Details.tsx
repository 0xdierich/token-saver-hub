import { useEffect, useRef, useState } from "react";
import sample from "../data/sample.json";
import type { Pack } from "../types/pack";
import { Icon } from "./Icon";

const titles = { contents: "What’s inside", cost: "Cost calculator", sample: "Sample run" };
export type View = keyof typeof titles;

export function Details({ view, pack, onClose }: { view: View; pack: Pack; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} onCancel={onClose} aria-labelledby="dialog-title"
      onClick={e => { if (e.target === ref.current) onClose(); }}>
      <div className="body">
        <div className="flex items-center justify-between">
          <h2 id="dialog-title">{titles[view]}</h2>
          <button className="close" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        {view === "sample" ? <Sample /> : view === "cost" ? <Calculator /> : (
          <>
            <p className="hint">Use the command-line tools on their own or install the rules for your editor.</p>
            {pack.fileList.map(item => (
              <details key={item.path}>
                <summary>{item.name} <Icon name="plus" /></summary>
                <p className="hint">{item.description}</p>
                <a className="inline-link font-mono text-xs mb-4" target="_blank" rel="noreferrer"
                  href={`${pack.repoUrl}/${item.path.endsWith("/") ? "tree" : "blob"}/main/kits/${pack.slug}/${item.path.replace(/\/$/, "")}`}>
                  {item.path} <Icon name="external" size={13} />
                </a>
              </details>
            ))}
          </>
        )}
      </div>
    </dialog>
  );
}

function Sample() {
  return (
    <>
      <p className="hint">A test prints {sample.rawLines} lines. One assertion fails. Here’s what <code>run-lean</code> sends back to the agent.</p>
      <div className="terminal">
        <div>{sample.rawLines} lines → {sample.shownLines} lines</div>
        <pre><span>exit {sample.exit}</span>{"\n"}{sample.body.join("\n")}{"\n"}<span>Full log: …</span></pre>
      </div>
      <p className="hint">The command still fails, and the full log stays on disk. The first and last lines are abbreviated here.</p>
      <p className="text-sm">Run <code>npm run demo</code> in the hub repo to reproduce this example with a simulated test failure.</p>
    </>
  );
}

function Calculator() {
  const [tokens, setTokens] = useState("10000");
  const [rate, setRate] = useState("3");
  const [calls, setCalls] = useState("10");
  const values = [tokens, rate, calls].map(Number);
  const cost = Number(tokens) * Number(rate) * Number(calls) / 1_000_000;
  const valid = tokens && rate && calls && values.every(n => Number.isFinite(n) && n >= 0)
    && Number.isSafeInteger(+tokens) && Number.isSafeInteger(+calls) && Number.isFinite(cost);
  return (
    <>
      <p className="hint">What would you save by sending less input? Replace the examples with your counts and your provider’s uncached input price.</p>
      <div className="calc">
        <label>Tokens removed per request <input type="number" min="0" value={tokens} onChange={e => setTokens(e.target.value)} /></label>
        <label>Requests <input type="number" min="0" value={calls} onChange={e => setCalls(e.target.value)} /></label>
        <label>USD per million input tokens <input type="number" min="0" step="any" value={rate} onChange={e => setRate(e.target.value)} /></label>
      </div>
      <output aria-live="polite">
        {valid ? <>Estimated savings <strong>{cost > 0 && cost < 0.0001 ? "< $0.0001" : cost.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 4 })}</strong></>
          : "Use nonnegative numbers and whole counts for tokens and requests."}
      </output>
      <p className="hint">Tokens × requests × rate ÷ 1,000,000. Excludes output and caching. Lines of text don’t map to a fixed token count.</p>
    </>
  );
}
