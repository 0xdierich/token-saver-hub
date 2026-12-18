import { copyFile, mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const kitsDir = path.join(rootDir, "kits");
const downloadsDir = path.join(rootDir, "public", "downloads");

const IGNORED_FILES = new Set([".DS_Store", "Thumbs.db"]);

async function collectFiles(dir, baseDir = dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (IGNORED_FILES.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(fullPath, baseDir)));
    } else if (entry.isFile()) {
      const relPath = path.relative(baseDir, fullPath).split(path.sep).join("/");
      const fileStat = await stat(fullPath);
      const isExecutable = (fileStat.mode & 0o111) !== 0 || relPath.endsWith(".mjs");
      files.push({
        fullPath,
        relPath,
        unixPermissions: isExecutable ? 0o100755 : 0o100644
      });
    }
  }

  return files.sort((a, b) => (a.relPath < b.relPath ? -1 : a.relPath > b.relPath ? 1 : 0));
}

async function buildKits() {
  await mkdir(downloadsDir, { recursive: true });

  const entries = await readdir(kitsDir, { withFileTypes: true });
  const kitSlugs = entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));

  if (kitSlugs.length === 0) {
    throw new Error(`No kit directories found under ${kitsDir}`);
  }

  for (const slug of kitSlugs) {
    const kitPath = path.join(kitsDir, slug);
    const files = await collectFiles(kitPath);

    if (files.length === 0) {
      throw new Error(`Kit directory "${slug}" contains no files`);
    }

    const zip = new JSZip();
    for (const file of files) {
      const content = await readFile(file.fullPath);
      zip.file(`${slug}/${file.relPath}`, content, {
        date: new Date("2000-01-01T00:00:00Z"),
        createFolders: false,
        unixPermissions: file.unixPermissions
      });
    }

    const zipBuffer = await zip.generateAsync({
      type: "nodebuffer",
      platform: "UNIX",
      compression: "DEFLATE",
      compressionOptions: { level: 9 }
    });

    const zipOutPath = path.join(downloadsDir, `${slug}.zip`);
    await writeFile(zipOutPath, zipBuffer);

    const standaloneCopies = [];
    for (const standaloneName of ["context-diet.skill.md", "routing-cheatsheet.pdf"]) {
      const srcPath = path.join(kitPath, standaloneName);
      try {
        const fileStat = await stat(srcPath);
        if (fileStat.isFile()) {
          await copyFile(srcPath, path.join(downloadsDir, standaloneName));
          standaloneCopies.push(standaloneName);
        }
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }

    const copyNote =
      standaloneCopies.length > 0 ? ` + copied ${standaloneCopies.join(", ")}` : "";
    console.log(
      `[build:kits] ${slug}.zip (${files.length} files, ${zipBuffer.length} bytes)${copyNote}`
    );
  }
}

buildKits().catch((error) => {
  console.error("[build:kits] Failed:", error);
  process.exitCode = 1;
});
