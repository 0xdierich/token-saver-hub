export type PostUrlDiagnosis =
  | { ok: true }
  | { ok: false; code: "EMPTY" | "DOMAIN" | "HANDLE" | "PATH" | "POST_ID"; message: string };

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isWildcardPostId(postId: string): boolean {
  const normalized = postId.trim();
  return normalized === "" || normalized === "*";
}

function normalizeHandle(xHandle?: string): string {
  return (xHandle ?? "").trim().replace(/^@/, "");
}

export function isValidPostUrl(
  rawInput: string,
  postId: string,
  xHandle?: string
): boolean {
  const trimmed = rawInput.trim();
  if (!trimmed) return false;

  if (isWildcardPostId(postId)) {
    const handle = normalizeHandle(xHandle);
    if (!handle) return false;
    const escapedHandle = escapeRegExp(handle);
    const pattern = new RegExp(
      `^(?:https?:\\/\\/)?(?:(?:www|mobile)\\.)?(?:x\\.com|twitter\\.com)\\/${escapedHandle}(?:\\/status\\/\\d+(?:\\/(?:photo|video)\\/\\d+)?)?(?:\\/?(?:[?#].*)?)?$`,
      "i"
    );
    return pattern.test(trimmed);
  }

  const escapedId = escapeRegExp(postId.trim());
  const pattern = new RegExp(
    `^(?:https?:\\/\\/)?(?:(?:www|mobile)\\.)?(?:x\\.com|twitter\\.com)\\/[^/?#]+\\/status\\/${escapedId}(?:\\/(?:photo|video)\\/\\d+)?(?:\\/?(?:[?#].*)?)?$`,
    "i"
  );
  return pattern.test(trimmed);
}

export const verifyTweetLink = isValidPostUrl;

export function diagnosePostUrl(
  rawInput: string,
  postId: string,
  xHandle?: string
): PostUrlDiagnosis {
  const trimmed = rawInput.trim();
  const handle = normalizeHandle(xHandle);

  if (isWildcardPostId(postId)) {
    const handleMessage = handle
      ? `Paste an x.com link from @${handle} to continue.`
      : "Paste a valid x.com link to continue.";

    if (!trimmed) {
      return { ok: false, code: "EMPTY", message: handleMessage };
    }

    const domainPattern =
      /^(?:https?:\/\/)?(?:(?:www|mobile)\.)?(?:x\.com|twitter\.com)(?:\/|$)/i;
    if (!domainPattern.test(trimmed)) {
      return { ok: false, code: "DOMAIN", message: handleMessage };
    }

    if (!isValidPostUrl(trimmed, postId, handle)) {
      return { ok: false, code: "HANDLE", message: handleMessage };
    }

    return { ok: true };
  }

  if (!trimmed) {
    return {
      ok: false,
      code: "EMPTY",
      message: "Paste the X post link to continue."
    };
  }

  const domainPattern =
    /^(?:https?:\/\/)?(?:(?:www|mobile)\.)?(?:x\.com|twitter\.com)(?:\/|$)/i;
  if (!domainPattern.test(trimmed)) {
    return {
      ok: false,
      code: "DOMAIN",
      message: "Paste a valid x.com or twitter.com post link."
    };
  }

  const statusPattern =
    /^(?:https?:\/\/)?(?:(?:www|mobile)\.)?(?:x\.com|twitter\.com)\/[^/?#]+\/status\/(\d+)(?:\/(?:photo|video)\/\d+)?(?:\/?(?:[?#].*)?)?$/i;
  if (!statusPattern.test(trimmed)) {
    return {
      ok: false,
      code: "PATH",
      message: "That link isn't a post URL — use Share → Copy link on the post."
    };
  }

  if (!isValidPostUrl(trimmed, postId, handle)) {
    return {
      ok: false,
      code: "POST_ID",
      message: "That link doesn't match the target X post — use Share → Copy link on the post."
    };
  }

  return { ok: true };
}
