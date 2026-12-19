import { useEffect, useState } from "react";
import type { Pack } from "../types/pack";
import { copyTextToClipboard } from "../utils/unlock";
import { Icon } from "./Icon";

function Snippet({ text, label }: { text: string; label?: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  useEffect(() => {
    if (status === "idle") return;
    const timer = window.setTimeout(() => setStatus("idle"), 2400);
    return () => window.clearTimeout(timer);
  }, [status]);
  return (
    <div className="snippet">
      <div className="snippet-head">
        {label ? <span className="snippet-label">{label}</span> : <span />}
        <button type="button" aria-live="polite" onClick={async () => {
          setStatus(await copyTextToClipboard(text) ? "copied" : "error");
        }}>
          <Icon name={status === "copied" ? "check" : "clipboard"} size={14} />
          {status === "copied" ? "Copied" : status === "error" ? "Copy failed" : "Copy"}
        </button>
      </div>
      <code>{text}</code>
    </div>
  );
}

export function UnlockedView({ pack }: { pack: Pack }) {
  const [cli, setCli] = useState(false);
  return (
    <>
      <h2 id="step-title">Your kit is ready</h2>
      <a className="primary" download href={pack.downloadZipUrl}>
        <Icon name="download" /> Download ZIP <span>· {pack.downloadZipSize}</span>
      </a>
      <div className="downloads">
        <a href={pack.downloadPdfUrl} target="_blank" rel="noreferrer">Routing guide · PDF <Icon name="external" size={13} /></a>
        <a download href={pack.downloadMdUrl}>Context skill · MD</a>
      </div>
      <p className="hint extract-note">Extract the ZIP outside your project folder before installing.</p>
      <h3>Install the kit</h3>
      <div className="switch">
        <button type="button" aria-pressed={!cli} onClick={() => setCli(false)}>Ask your agent</button>
        <button type="button" aria-pressed={cli} onClick={() => setCli(true)}>Use the CLI</button>
      </div>
      {cli ? (
        <>
          <p className="hint">Replace <code>"/path/to/project"</code> with your repo path. Change <code>claude</code> to <code>cursor</code>, <code>generic</code>, or <code>all</code> as needed.</p>
          {pack.setupSteps.map(step => <Snippet key={step.command} label={step.label} text={step.command} />)}
        </>
      ) : (
        <>
          <p className="hint">Paste this prompt into Claude Code, Cursor, or your coding agent:</p>
          <Snippet key="agent" text={pack.agentInstallPrompt.replaceAll("{{repoUrl}}", pack.repoUrl)} />
        </>
      )}
      <details>
        <summary>Try it in your project <Icon name="plus" /></summary>
        <p className="hint">Send this prompt to your coding agent after installing:</p>
        <Snippet text={pack.testPrompt} />
      </details>
    </>
  );
}
