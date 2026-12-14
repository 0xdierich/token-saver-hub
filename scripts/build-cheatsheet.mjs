#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const htmlPath = path.join(rootDir, "scripts", "cheatsheet", "routing-cheatsheet.html");
const pdfOutPath = path.join(rootDir, "kits", "token-saver-kit", "routing-cheatsheet.pdf");

const CANDIDATE_BROWSERS = [
  process.env.CHROMIUM_PATH,
  "/usr/local/bin/chromium",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
].filter(Boolean);

function findBrowser() {
  for (const candidate of CANDIDATE_BROWSERS) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function getPdfPageCount(pdfPath) {
  const infoRes = spawnSync("pdfinfo", [pdfPath], { encoding: "utf8" });
  if (infoRes.status === 0) {
    const match = infoRes.stdout.match(/^Pages:\s+(\d+)/m);
    if (match) return Number.parseInt(match[1], 10);
  }
  const raw = readFileSync(pdfPath).toString("latin1");
  const pages = raw.match(/\/Type\s*\/Page\b(?!s)/g);
  return pages ? pages.length : 0;
}

function main() {
  if (!existsSync(htmlPath)) {
    console.error(`[build:cheatsheet] Missing source HTML: ${htmlPath}`);
    process.exit(1);
  }

  const browser = findBrowser();
  if (!browser) {
    console.error(
      "[build:cheatsheet] No Chromium/Chrome binary found. Set CHROMIUM_PATH or install chromium."
    );
    process.exit(1);
  }

  const fileUrl = pathToFileURL(htmlPath).href;
  const args = [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--no-pdf-header-footer",
    `--print-to-pdf=${pdfOutPath}`,
    fileUrl
  ];

  const res = spawnSync(browser, args, { encoding: "utf8", timeout: 30000 });
  if (res.status !== 0) {
    console.error(`[build:cheatsheet] Browser failed (exit ${res.status}):\n${res.stderr}`);
    process.exit(res.status || 1);
  }

  if (!existsSync(pdfOutPath)) {
    console.error(`[build:cheatsheet] PDF was not created at ${pdfOutPath}`);
    process.exit(1);
  }

  const size = statSync(pdfOutPath).size;
  const pageCount = getPdfPageCount(pdfOutPath);

  if (size === 0) {
    console.error("[build:cheatsheet] Generated PDF is empty (0 bytes).");
    process.exit(1);
  }

  if (pageCount !== 2) {
    console.error(`[build:cheatsheet] Expected EXACTLY 2 pages, got ${pageCount}.`);
    process.exit(1);
  }

  console.log(
    `[build:cheatsheet] Compiled ${path.relative(rootDir, pdfOutPath)} (${pageCount} pages, ${size} bytes) via ${browser}`
  );
}

main();
