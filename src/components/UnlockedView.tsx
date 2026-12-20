import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Pack } from "../types/pack";
import { copyTextToClipboard } from "../utils/unlock";
import { Icon } from "./Icon";

interface UnlockedViewProps {
  pack: Pack;
  badgeLabel?: string;
}

type HubTab = "agent" | "download" | "cli";

const TABS: Array<{ id: HubTab; label: string }> = [
  { id: "agent", label: "Agent + Repo" },
  { id: "download", label: "Download Kit" },
  { id: "cli", label: "Manual CLI" }
];

function formatRepoDisplay(repoUrl: string): string {
  return repoUrl.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
}

export function UnlockedView({
  pack,
  badgeLabel = "Open Source · Free"
}: UnlockedViewProps) {
  const resolvedAgentPrompt = useMemo(() => {
    const raw = pack.agentInstallPrompt ?? "";
    if (!raw) return "";
    return pack.repoUrl ? raw.replaceAll("{{repoUrl}}", pack.repoUrl) : raw;
  }, [pack.agentInstallPrompt, pack.repoUrl]);

  const [activeTab, setActiveTab] = useState<HubTab>("agent");
  const [verifyOpen, setVerifyOpen] = useState(false);

  const [copiedRepo, setCopiedRepo] = useState(false);
  const [copiedAgentPrompt, setCopiedAgentPrompt] = useState(false);
  const [copiedTestPrompt, setCopiedTestPrompt] = useState(false);
  const [copiedStepIdx, setCopiedStepIdx] = useState<number | null>(null);

  const repoTimerRef = useRef<number | null>(null);
  const agentTimerRef = useRef<number | null>(null);
  const testTimerRef = useRef<number | null>(null);
  const stepTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (repoTimerRef.current !== null) window.clearTimeout(repoTimerRef.current);
      if (agentTimerRef.current !== null) window.clearTimeout(agentTimerRef.current);
      if (testTimerRef.current !== null) window.clearTimeout(testTimerRef.current);
      if (stepTimerRef.current !== null) window.clearTimeout(stepTimerRef.current);
    };
  }, []);

  const handleCopyRepo = useCallback(async () => {
    const ok = await copyTextToClipboard(pack.repoUrl);
    if (!ok) return;
    setCopiedRepo(true);
    if (repoTimerRef.current !== null) window.clearTimeout(repoTimerRef.current);
    repoTimerRef.current = window.setTimeout(() => {
      setCopiedRepo(false);
      repoTimerRef.current = null;
    }, 2000);
  }, [pack.repoUrl]);

  const handleCopyAgentPrompt = useCallback(async () => {
    if (!resolvedAgentPrompt) return;
    const ok = await copyTextToClipboard(resolvedAgentPrompt);
    if (!ok) return;
    setCopiedAgentPrompt(true);
    if (agentTimerRef.current !== null) window.clearTimeout(agentTimerRef.current);
    agentTimerRef.current = window.setTimeout(() => {
      setCopiedAgentPrompt(false);
      agentTimerRef.current = null;
    }, 2000);
  }, [resolvedAgentPrompt]);

  const handleCopyTestPrompt = useCallback(async () => {
    const ok = await copyTextToClipboard(pack.testPrompt);
    if (!ok) return;
    setCopiedTestPrompt(true);
    if (testTimerRef.current !== null) window.clearTimeout(testTimerRef.current);
    testTimerRef.current = window.setTimeout(() => {
      setCopiedTestPrompt(false);
      testTimerRef.current = null;
    }, 2000);
  }, [pack.testPrompt]);

  const handleCopyStep = useCallback(async (command: string, index: number) => {
    const ok = await copyTextToClipboard(command);
    if (!ok) return;
    setCopiedStepIdx(index);
    if (stepTimerRef.current !== null) window.clearTimeout(stepTimerRef.current);
    stepTimerRef.current = window.setTimeout(() => {
      setCopiedStepIdx(null);
      stepTimerRef.current = null;
    }, 1800);
  }, []);

  const fileCount = pack.zipFileCount ?? pack.fileList.length;
  const repoDisplay = formatRepoDisplay(pack.repoUrl);

  return (
    <div className="hub">
      <div className="hub-meta">
        <div className="hub-meta-left">
          <span className="status-pill">{badgeLabel}</span>
          <span className="meta-stat">{fileCount} files · 0 deps</span>
        </div>
        <a
          className="meta-github"
          href={pack.repoUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icon name="github" size={14} />
          <span>GitHub</span>
          <Icon name="external" size={12} />
        </a>
      </div>

      <div className="switch switch-3" role="tablist" aria-label="Installation method">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`panel-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === "agent" && (
        <div id="panel-agent" role="tabpanel" aria-labelledby="tab-agent" className="hub-panel">
          <div className="repo-strip">
            <span className="repo-url">{repoDisplay}</span>
            <div className="repo-actions">
              <button
                type="button"
                className={copiedRepo ? "chip-btn copied" : "chip-btn"}
                onClick={() => void handleCopyRepo()}
              >
                <Icon name={copiedRepo ? "check" : "clipboard"} size={13} />
                <span>{copiedRepo ? "Copied" : "Copy link"}</span>
              </button>
              <a
                className="chip-btn"
                href={pack.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>Open</span>
                <Icon name="external" size={12} />
              </a>
            </div>
          </div>

          <p className="hint hub-hint">
            Paste the repo link and prompt below into Claude Code, Cursor, Codex, or Hermes.
          </p>

          <div className="snippet prompt-box">
            <div className="snippet-head prompt-head">
              <span className="snippet-label">Agent install prompt</span>
              <button
                type="button"
                className={copiedAgentPrompt ? "copy-cta copied" : "copy-cta"}
                onClick={() => void handleCopyAgentPrompt()}
              >
                <Icon name={copiedAgentPrompt ? "check" : "clipboard"} size={13} />
                <span>{copiedAgentPrompt ? "Copied" : "Copy prompt"}</span>
              </button>
            </div>
            <code>{resolvedAgentPrompt}</code>
          </div>
        </div>
      )}

      {activeTab === "download" && (
        <div id="panel-download" role="tabpanel" aria-labelledby="tab-download" className="hub-panel">
          <a className="primary hub-primary" download href={pack.downloadZipUrl}>
            <Icon name="download" size={17} />
            <span>Download full kit (.zip)</span>
            {pack.downloadZipSize && <span className="zip-size">· {pack.downloadZipSize}</span>}
          </a>

          <div className="secondary-downloads">
            <a
              className="secondary-btn"
              href={pack.downloadPdfUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>2-page cheatsheet (.pdf)</span>
            </a>
            <a
              className="secondary-btn mono"
              download
              href={pack.downloadMdUrl}
            >
              <span>context-diet.skill.md</span>
            </a>
          </div>

          <p className="hint hub-hint">
            Unzip locally and point your agent to the folder, or run <code>node install.mjs</code> from your repo.
          </p>
        </div>
      )}

      {activeTab === "cli" && (
        <div id="panel-cli" role="tabpanel" aria-labelledby="tab-cli" className="hub-panel">
          <ol className="cli-list">
            {pack.setupSteps.map((command, index) => {
              const isCopied = copiedStepIdx === index;
              return (
                <li key={command} className="cli-row">
                  <span className="cli-index">{index + 1}</span>
                  <code className="cli-cmd">{command}</code>
                  <button
                    type="button"
                    className={isCopied ? "cli-copy copied" : "cli-copy"}
                    onClick={() => void handleCopyStep(command, index)}
                    aria-label={`Copy shell command ${index + 1}`}
                    title={isCopied ? "Copied" : "Copy command"}
                  >
                    <Icon name={isCopied ? "check" : "clipboard"} size={14} />
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      <div className="verify-section">
        <button
          type="button"
          className="verify-toggle"
          aria-expanded={verifyOpen}
          aria-controls="verify-panel"
          onClick={() => setVerifyOpen((open) => !open)}
        >
          <span className="verify-title">
            Verify after install
            <span className={verifyOpen ? "verify-chevron open" : "verify-chevron"}>
              <Icon name="chevron" size={14} />
            </span>
          </span>
          <span className="verify-sub">optional test prompt</span>
        </button>

        {verifyOpen && (
          <div id="verify-panel" className="snippet verify-box">
            <div className="snippet-head prompt-head">
              <span className="snippet-label">Verify routing (optional test prompt)</span>
              <button
                type="button"
                className={copiedTestPrompt ? "chip-btn copied" : "chip-btn"}
                onClick={() => void handleCopyTestPrompt()}
              >
                <Icon name={copiedTestPrompt ? "check" : "clipboard"} size={13} />
                <span>{copiedTestPrompt ? "Copied" : "Copy"}</span>
              </button>
            </div>
            <code>{pack.testPrompt}</code>
          </div>
        )}
      </div>
    </div>
  );
}
