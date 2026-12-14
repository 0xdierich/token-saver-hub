export type PostUrlDiagnosis =
  | { ok: true }
  | { ok: false; code: "ERR_EMPTY" | "ERR_DOMAIN" | "ERR_PATH" | "ERR_POST_ID"; message: string };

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
      code: "ERR_EMPTY",
      message: "ERR_EMPTY: paste an x.com or twitter.com post URL to continue"
    };
  }

  const domainPattern = /^(?:https?:\/\/)?(?:(?:www|mobile)\.)?(?:x\.com|twitter\.com)(?:\/|$)/i;
  if (!domainPattern.test(trimmed)) {
    return {
      ok: false,
      code: "ERR_DOMAIN",
      message: "ERR_DOMAIN: expected x.com or twitter.com URL"
    };
  }

  const statusPattern = /^(?:https?:\/\/)?(?:(?:www|mobile)\.)?(?:x\.com|twitter\.com)\/.+\/status\/(\d+)(?:\/?(?:[?#].*)?)?$/i;
  if (!statusPattern.test(trimmed)) {
    return {
      ok: false,
      code: "ERR_PATH",
      message: "ERR_PATH: URL missing /status/<id> — copy link directly from the post share menu"
    };
  }

  if (!isValidPostUrl(trimmed, postId)) {
    return {
      ok: false,
      code: "ERR_POST_ID",
      message: `ERR_POST_ID: link does not match target post status/${postId} — copy link from the post share menu`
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
