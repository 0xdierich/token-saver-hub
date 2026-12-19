import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import JSZip from "jszip";
import { diagnosePostUrl, isValidPostUrl } from "../src/utils/verifyTweetLink.ts";
import { sampleRun } from "../scripts/demo.mjs";
import sample from "../src/data/sample.json" with { type: "json" };
import packs from "../src/data/packs.json" with { type: "json" };

test("accepts any valid post or profile URL for the configured X handle regardless of postId", () => {
  for (const id of ["", "*", "999999999"]) {
    for (const url of [
      "https://x.com/0XDierich",
      "https://twitter.com/0xdierich",
      "mobile.twitter.com/0xdierich/status/12/?s=20",
      "www.x.com/0xdierich/status/12/photo/1#media",
      "https://x.com/0xdierich/status/987654321/video/1",
      " x.com/0xdierich/ "
    ]) {
      assert.ok(isValidPostUrl(url, id, "@0xdierich"), `${id}: ${url}`);
    }
  }
});

test("rejects other X handles and invalid URLs", () => {
  for (const id of ["", "123"]) {
    assert.equal(diagnosePostUrl("", id, "0xdierich").code, "EMPTY");
    assert.equal(diagnosePostUrl("x.com.evil.test/0xdierich/status/123", id, "0xdierich").code, "DOMAIN");
    for (const url of ["https://twitter.com/other/status/123/video/1", "x.com/other/status/1", "https://x.com/other"]) {
      assert.equal(diagnosePostUrl(url, id, "0xdierich").code, "HANDLE", `${id}: ${url}`);
    }
    for (const url of ["x.com/0xdierich/likes", "x.com/0xdierich/status/no", "x.com/a b/status/123", "x.com/0xdierich/status/123/extra"]) {
      assert.equal(diagnosePostUrl(url, id, "0xdierich").code, "PATH", `${id}: ${url}`);
    }
  }
});

test("the published example matches the CLI output", () => {
  assert.deepEqual(sampleRun(), sample);
});

test("the audit uses only the supplied rates when a file is provided", async t => {
  const dir = await mkdtemp(join(tmpdir(), "kit-prices-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const prices = join(dir, "prices.json");
  const usage = join(dir, "session.jsonl");
  const model = "claude-sonnet-5.5";
  await writeFile(usage, JSON.stringify({ model, usage: { input_tokens: 1000000, output_tokens: 1000 } }));
  const run = () => spawnSync(process.execPath, [
    "kits/token-saver-kit/scripts/token-audit.mjs", usage, "--rates", prices, "--json"
  ], { encoding: "utf8" });
  await writeFile(prices, JSON.stringify({ [model]: { input: 5, output: 10, cacheRead: 0, cacheWrite: 0 } }));
  assert.equal(JSON.parse(run().stdout).estimatedCostUsd, 5.01);
  await writeFile(prices, "{}");
  assert.equal(JSON.parse(run().stdout).estimatedCostUsd, null);
  await writeFile(prices, JSON.stringify({ [model]: { input: -1 } }));
  assert.equal(run().status, 1);
});

for (const pack of packs) {
  test(`${pack.slug}: downloads and source links match the kit`, async () => {
    const root = `kits/${pack.slug}`;
    const archive = await JSZip.loadAsync(await readFile(`public${pack.downloadZipUrl}`));
    const entries = await readdir(root, { recursive: true, withFileTypes: true });
    for (const file of entries.filter(f => f.isFile())) {
      const path = join(file.parentPath, file.name);
      const key = path.replaceAll("\\", "/").slice("kits/".length);
      assert.deepEqual(await archive.file(key).async("nodebuffer"), await readFile(path), key);
    }
    const zipKeys = Object.keys(archive.files);
    for (const item of pack.fileList) {
      const full = `${pack.slug}/${item.path}`;
      const present = item.path.endsWith("/") ? zipKeys.some(k => k.startsWith(full)) : !!archive.file(full);
      assert.ok(present, item.path);
    }
    for (const url of [pack.downloadMdUrl, pack.downloadPdfUrl]) {
      assert.deepEqual(await readFile(`public${url}`), await readFile(`${root}/${url.split("/").pop()}`));
    }
  });
}
