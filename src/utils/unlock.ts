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
