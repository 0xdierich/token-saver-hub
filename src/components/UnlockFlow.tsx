import { useEffect, useRef, useState } from "react";
import type { Pack } from "../types/pack";
import { diagnosePostUrl } from "../utils/unlock";
import { Icon } from "./Icon";
import { UnlockedView } from "./UnlockedView";

interface Props {
  pack: Pack;
  unlocked: boolean;
  onUnlock: () => void;
}

export function UnlockFlow({ pack, unlocked, onUnlock }: Props) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLElement>(null);
  const step = unlocked ? 2 : 1;
  const previous = useRef(step);
  const profile = `https://x.com/${pack.xHandle}`;
  const fixedPost = !["", "*"].includes(pack.postId.trim());
  const postUrl = fixedPost ? `${profile}/status/${pack.postId}` : profile;

  useEffect(() => {
    if (previous.current !== step) {
      previous.current = step;
      (input.current ?? panel.current)?.focus({ preventScroll: true });
    }
  }, [step]);

  function validate(value: string) {
    const result = diagnosePostUrl(value, pack.postId, pack.xHandle);
    if (result.ok) {
      setError("");
      onUnlock();
      return;
    }
    setError(result.message);
  }

  async function paste() {
    try {
      const value = (await navigator.clipboard.readText()).trim();
      setUrl(value);
      validate(value);
    } catch {
      setError("Clipboard unavailable. Paste the link directly into the field.");
    }
    input.current?.focus();
  }

  return (
    <section className="panel" aria-labelledby="step-title" ref={panel} tabIndex={-1}>
      <ol className="steps" aria-label="Download steps">
        {["Link", "Download"].map((name, i) => (
          <li key={name} aria-current={step === i + 1 ? "step" : undefined} className={i < step ? "active" : ""}>
            <span>{i + 1 < step ? <Icon name="check" size={14} /> : i + 1}</span>{name}
          </li>
        ))}
      </ol>
      <div className="body">
        {step === 1 ? (
          <form onSubmit={e => { e.preventDefault(); validate(url); }}>
            <h2 id="step-title"><label htmlFor="post">Paste the X post link</label></h2>
            <p className="hint">
              Copy the link to{" "}
              <a className="inline-link" href={postUrl} target="_blank" rel="noreferrer">
                this X post <Icon name="external" size={13} />
              </a>
            </p>
            <div className={error ? "field invalid" : "field"}>
              <Icon name="link" />
              <input id="post" ref={input} inputMode="url" autoComplete="off" spellCheck={false}
                placeholder={`x.com/${pack.xHandle}/status/…`} value={url}
                aria-invalid={!!error} aria-describedby={error ? "error" : undefined}
                onChange={e => { setUrl(e.target.value); setError(""); }}
                onPaste={e => {
                  const value = e.clipboardData.getData("text").trim();
                  e.preventDefault();
                  setUrl(value);
                  validate(value);
                }} />
              <button type="button" onClick={paste}><Icon name="clipboard" size={14} /> Paste</button>
            </div>
            {error && <p id="error" role="alert">{error}</p>}
            <button className="primary" type="submit">Continue <Icon name="arrow" /></button>
          </form>
        ) : <UnlockedView pack={pack} />}
      </div>
    </section>
  );
}
