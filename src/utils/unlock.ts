export {
  diagnosePostUrl,
  isValidPostUrl,
  verifyTweetLink
} from "./verifyTweetLink";
export type { PostUrlDiagnosis } from "./verifyTweetLink";

export function getUnlockStorageKey(packId: string): string {
  return `unlocked_pack_${packId}`;
}

export function readUnlockState(packId: string): boolean {
  try {
    return window.localStorage.getItem(getUnlockStorageKey(packId)) === "true";
  } catch {
    return false;
  }
}

export function writeUnlockState(packId: string, unlocked: boolean): void {
  try {
    const key = getUnlockStorageKey(packId);
    if (unlocked) {
      window.localStorage.setItem(key, "true");
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage failures in restricted browsing modes
  }
}

export function getFollowIntentUrl(xHandle: string): string {
  return `https://x.com/intent/follow?screen_name=${encodeURIComponent(xHandle)}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  const textarea = document.createElement("textarea");
  const active = document.activeElement;
  try {
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    textarea.remove();
    if (active instanceof HTMLElement) active.focus({ preventScroll: true });
  }
}
