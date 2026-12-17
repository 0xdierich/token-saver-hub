export type PostUrlDiagnosis =
  | { ok: true }
  | { ok: false; code: "EMPTY" | "DOMAIN" | "PATH" | "POST_ID"; message: string };

export function getUnlockStorageKey(packId: string): string {
  return `unlocked_pack_${packId}`;
}

export function isValidPostUrl(rawInput: string, postId: string): boolean {
  const trimmed = rawInput.trim();
  if (!trimmed || !postId) return false;
  const escapedId = postId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(
    `^(?:https?:\\/\\/)?(?:(?:www|mobile)\\.)?(?:x\\.com|twitter\\.com)\\/.+\\/status\\/${escapedId}(?:\\/?(?:[?#].*)?)?$`,
    "i"
  );
  return pattern.test(trimmed);
}

export function diagnosePostUrl(rawInput: string, postId: string): PostUrlDiagnosis {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      code: "EMPTY",
      message: "Paste the X post link to continue."
    };
  }

  const domainPattern = /^(?:https?:\/\/)?(?:(?:www|mobile)\.)?(?:x\.com|twitter\.com)(?:\/|$)/i;
  if (!domainPattern.test(trimmed)) {
    return {
      ok: false,
      code: "DOMAIN",
      message: "Paste a valid x.com or twitter.com post link."
    };
  }

  const statusPattern =
    /^(?:https?:\/\/)?(?:(?:www|mobile)\.)?(?:x\.com|twitter\.com)\/.+\/status\/(\d+)(?:\/?(?:[?#].*)?)?$/i;
  if (!statusPattern.test(trimmed)) {
    return {
      ok: false,
      code: "PATH",
      message: "That link isn't a post URL — use Share → Copy link on the post."
    };
  }

  if (!isValidPostUrl(trimmed, postId)) {
    return {
      ok: false,
      code: "POST_ID",
      message: "That link doesn't match the target X post — use Share → Copy link on the post."
    };
  }

  return { ok: true };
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

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
