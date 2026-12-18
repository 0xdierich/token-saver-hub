# Project Rules (AGENTS.md)

## Goal
A lightweight, zero-backend, static web app that gates downloadable AI developer kits behind a 2-step client-side unlock flow (Paste X post link -> Follow on X -> Unlocked downloads).

## Tech Stack
- Vite + React + TypeScript + Tailwind CSS (strictly static output to `dist/`).
- No backend, no database, no auth, no email capture, no analytics bloat.
- Keep dependencies minimal. Do not install heavy UI libraries (MUI, Chakra, etc.).

## Architecture Rules
1. **Modular Pack System:** All pack metadata (id, slug, title, subtitle, postId, xHandle, fileList, downloadZipUrl, downloadMdUrl, setupSteps, testPrompt) must live in `src/data/packs.json`.
2. **Routing:** Support selecting a pack via `?pack=<slug>` query param, defaulting to the first pack in `packs.json`.
3. **Unlock Logic (Client-Side Only):**
   - Step 1 (Paste Link): When `postId` is empty (`""`) or `"*"`, accept any valid `x.com` or `twitter.com` status or profile URL belonging to `xHandle` (case-insensitive, allowing `www.`/`mobile.`, query params, and trailing slashes). When `postId` is non-empty, validate `(x\.com|twitter\.com)/[^/?#]+/status/<postId>`.
   - Step 2 (Follow): Link to `https://x.com/intent/follow?screen_name=<xHandle>` in a new tab. Unlock when user returns to tab (window focus) OR after a 2.5s fallback timer post-click.
   - Step 3 (Unlocked): Persist unlock state in `localStorage` keyed by `unlocked_pack_<id>`.
4. **Kit Files:** Source files for downloadable kits live in `kits/<pack-slug>/`. Build artifacts go in `public/downloads/`.

## Design Guidelines
- Dark, minimal, developer-focused aesthetic (high contrast, clean monospace accents, zero marketing fluff).
- Fast, responsive single-column centered layout (max-w-2xl) that looks sharp on both mobile and desktop.

## PR Hygiene
- Work strictly within the requested phase/task scope.
- Run `npm run build` before finishing to ensure zero TypeScript or Vite build errors.
