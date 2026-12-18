export type PostUrlDiagnosis =
  | { ok: true }
  | { ok: false; code: "EMPTY" | "DOMAIN" | "HANDLE" | "PATH" | "POST_ID"; message: string };

const domain = /^(?:https?:\/\/)?(?:(?:www|mobile)\.)?(?:x\.com|twitter\.com)\//i;
const path = /^([a-z0-9_]{1,15})(?:\/status\/(\d+)(?:\/(?:photo|video)\/\d+)?)?\/?(?:[?#]\S*)?$/i;

export function diagnosePostUrl(rawInput: string, postId: string, xHandle = ""): PostUrlDiagnosis {
  const url = rawInput.trim();
  if (!url) return { ok: false, code: "EMPTY", message: "Paste a link to continue." };
  if (!domain.test(url)) {
    return { ok: false, code: "DOMAIN", message: "Use an x.com or twitter.com link." };
  }

  const id = postId.trim();
  const fixed = id !== "" && id !== "*";
  const match = url.replace(domain, "").match(path);
  if (!match || (fixed && !match[2])) {
    return { ok: false, code: "PATH", message: fixed ? "Copy the link from the specified post." : "Use a profile or post link, not another X page." };
  }
  if (fixed) {
    return match[2] === id
      ? { ok: true }
      : { ok: false, code: "POST_ID", message: "That’s a different post. Copy the linked post above." };
  }
  const handle = xHandle.trim().replace(/^@/, "");
  return match[1].toLowerCase() === handle.toLowerCase()
    ? { ok: true }
    : { ok: false, code: "HANDLE", message: `Use a link from @${handle}.` };
}

export function isValidPostUrl(rawInput: string, postId: string, xHandle?: string): boolean {
  return diagnosePostUrl(rawInput, postId, xHandle).ok;
}

export const verifyTweetLink = isValidPostUrl;
