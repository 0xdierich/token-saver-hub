export type PostUrlDiagnosis =
  | { ok: true }
  | { ok: false; code: "EMPTY" | "DOMAIN" | "HANDLE" | "PATH"; message: string };

const domain = /^(?:https?:\/\/)?(?:(?:www|mobile)\.)?(?:x\.com|twitter\.com)\//i;
const path = /^([a-z0-9_]{1,15})(?:\/status\/(\d+)(?:\/(?:photo|video)\/\d+)?)?\/?(?:[?#]\S*)?$/i;

export function diagnosePostUrl(rawInput: string, _postId = "", xHandle = ""): PostUrlDiagnosis {
  const url = rawInput.trim();
  if (!url) return { ok: false, code: "EMPTY", message: "Paste the post link to continue." };
  if (!domain.test(url)) {
    return { ok: false, code: "DOMAIN", message: "Use an x.com or twitter.com link." };
  }

  const match = url.replace(domain, "").match(path);
  if (!match) {
    return { ok: false, code: "PATH", message: "Copy the link from the specified post." };
  }

  const handle = xHandle.trim().replace(/^@/, "");
  if (!handle) {
    return { ok: false, code: "HANDLE", message: "Copy the link from the specified post." };
  }

  return match[1].toLowerCase() === handle.toLowerCase()
    ? { ok: true }
    : { ok: false, code: "HANDLE", message: `Use a post link from @${handle}.` };
}

export function isValidPostUrl(rawInput: string, postId = "", xHandle = ""): boolean {
  return diagnosePostUrl(rawInput, postId, xHandle).ok;
}

export const verifyTweetLink = isValidPostUrl;
