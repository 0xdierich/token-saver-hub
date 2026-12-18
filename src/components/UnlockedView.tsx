import { useEffect, useState } from "react";
import type { Pack } from "../types/pack";
import { copyTextToClipboard } from "../utils/unlock";
import { Icon } from "./Icon";

function Snippet({ text }: { text: string }) {
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(""), 2400);
    return () => window.clearTimeout(timer);
  }, [feedback]);
  return (
    <div className="snippet">
      <code>{text}</code>
      <button aria-live="polite" onClick={async () => {
        setFeedback(await copyTextToClipboard(text) ? "Copied" : "Select the text to copy manually");
      }}>
        <Icon name="clipboard" size={14} /> {feedback || "Copy"}
      </button>
    </div>
  );
}

export function UnlockedView({ pack }: { pack: Pack }) {
  const [cli, setCli] = useState(false);
  return (
    <>
      <h2 id="step-title">Your kit is ready</h2>
      <a className="primary" download href={pack.downloadZipUrl}><Icon name="download" /> Download ZIP</a>
      <div className="downloads">
        <a download href={pack.downloadPdfUrl}>Routing guide · PDF</a>
        <a download href={pack.downloadMdUrl}>Context skill · MD</a>
      </div>
      <h3>Install the kit</h3>
      <div className="switch">
        <button aria-pressed={!cli} onClick={() => setCli(false)}>Ask your agent</button>
        <button aria-pressed={cli} onClick={() => setCli(true)}>Use the CLI</button>
      </div>
      {cli ? (
        <>
          <p className="hint">From the extracted kit, replace <code>/path/to/project</code> with your repo path. For a different editor, change <code>claude</code> to <code>cursor</code> or <code>generic</code>. Review the dry run before installing.</p>
          {pack.setupSteps.map(text => <Snippet key={text} text={text} />)}
        </>
      ) : <Snippet key="agent" text={pack.agentInstallPrompt.replaceAll("{{repoUrl}}", pack.repoUrl)} />}
      <details>
        <summary>Try it in your project <Icon name="plus" /></summary>
        <Snippet text={pack.testPrompt} />
      </details>
    </>
  );
}
