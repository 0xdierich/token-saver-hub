import { useEffect, useRef, useState } from "react";
import type { Pack } from "../types/pack";
import { diagnosePostUrl, getFollowIntentUrl } from "../utils/unlock";
import { Icon } from "./Icon";
import { UnlockedView } from "./UnlockedView";

interface Props {
  pack: Pack;
  unlocked: boolean;
  onUnlock: () => void;
}

export function UnlockFlow({ pack, unlocked, onUnlock }: Props) {
  const [url, setUrl] = useState("");
  const [valid, setValid] = useState(false);
  const [error, setError] = useState("");
  const [waiting, setWaiting] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLElement>(null);
  const cleanup = useRef<() => void>(() => {});
  const step = unlocked ? 3 : valid ? 2 : 1;
  const previous = useRef(step);
  const profile = `https://x.com/${pack.xHandle}`;
  const fixedPost = !["", "*"].includes(pack.postId.trim());

  useEffect(() => () => cleanup.current(), []);
  useEffect(() => {
    if (previous.current !== step) {
      previous.current = step;
      (input.current ?? panel.current)?.focus({ preventScroll: true });
    }
  }, [step]);

  function validate(value: string) {
    const result = diagnosePostUrl(value, pack.postId, pack.xHandle);
    setError(result.ok ? "" : result.message);
    setValid(result.ok);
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

  function openFollow() {
    cleanup.current();
    setWaiting(true);
    const finish = () => {
      cleanup.current();
      onUnlock();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") finish();
    };
    const timer = window.setTimeout(finish, 2500);
    window.addEventListener("focus", finish);
    document.addEventListener("visibilitychange", onVisible);
    cleanup.current = () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", finish);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }

  return (
    <section className="panel" aria-labelledby="step-title" ref={panel} tabIndex={-1}>
      <ol className="steps" aria-label="Download steps">
        {["Link", "Follow", "Download"].map((name, i) => (
          <li key={name} aria-current={step === i + 1 ? "step" : undefined} className={i < step ? "active" : ""}>
            <span>{i + 1 < step ? <Icon name="check" size={14} /> : i + 1}</span>{name}
          </li>
        ))}
      </ol>
      <div className="body">
        {step === 1 ? (
          <form onSubmit={e => { e.preventDefault(); validate(url); }}>
            <h2 id="step-title"><label htmlFor="post">{fixedPost ? "Paste the X post link" : "Paste a link from X"}</label></h2>
            <p className="hint">
              {fixedPost ? "Copy the link to " : "Copy a post or profile URL from "}
              <a className="inline-link" href={fixedPost ? `${profile}/status/${pack.postId}` : profile} target="_blank" rel="noreferrer">
                {fixedPost ? "this X post" : `@${pack.xHandle}`} <Icon name="external" size={13} />
              </a>
            </p>
            <div className="field">
              <Icon name="link" />
              <input id="post" ref={input} inputMode="url" autoComplete="off" spellCheck={false}
                placeholder={fixedPost ? "x.com/…/status/…" : `x.com/${pack.xHandle}`} value={url}
                aria-invalid={!!error} aria-describedby={error ? "error" : undefined}
                onChange={e => { setUrl(e.target.value); setError(""); }}
                onPaste={e => {
                  const value = e.clipboardData.getData("text").trim();
                  if (!diagnosePostUrl(value, pack.postId, pack.xHandle).ok) return;
                  e.preventDefault();
                  setUrl(value);
                  validate(value);
                }} />
              <button type="button" onClick={paste}><Icon name="clipboard" size={14} /> Paste</button>
            </div>
            {error && <p id="error" role="alert">{error}</p>}
            <button className="primary" type="submit">Continue <Icon name="arrow" /></button>
          </form>
        ) : step === 2 ? (
          <>
            <h2 id="step-title">Follow @{pack.xHandle} on X</h2>
            <p className="hint">X opens in a new tab. Come back here for the files. We don’t check your account.</p>
            <a href={getFollowIntentUrl(pack.xHandle)} target="_blank" rel="noreferrer" className="primary" onClick={openFollow}>
              {waiting ? "Opening X…" : "Follow on X"} <Icon name="external" />
            </a>
            <button className="back" onClick={() => { cleanup.current(); setWaiting(false); setValid(false); }}>Change link</button>
          </>
        ) : <UnlockedView pack={pack} />}
      </div>
    </section>
  );
}
