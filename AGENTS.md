Read AGENTS.md first and strictly follow all project rules.

Execute Phase 1 ONLY: Scaffold the Vite + React + TypeScript + Tailwind CSS project and build the complete modular Copy-Link Unlock landing page with placeholder download files. Do NOT create the actual kit content files or zip build script yet (that is Phase 2).

Requirements for Phase 1:
1. Initialize a clean Vite + React + TypeScript + Tailwind CSS setup in the repo root.
2. Create `src/data/packs.json` with one entry for `token-saver-kit`:
   - id: "token-saver-kit"
   - slug: "token-saver-kit"
   - title: "Token Saver Kit"
   - subtitle: "3-tier model routing + context diet skill to cut AI token burn by ~70%."
   - postId: "1234567890123456789" (placeholder for testing; I will replace with the live tweet ID later)
   - xHandle: "0xdierich"
   - fileList: list the 4 core items (AGENTS.md / routing-rules.md, context-diet.skill.md, configs/ for OpenRouter/LiteLLM + local model guide, routing-cheatsheet.pdf) with 1-line descriptions.
   - downloadZipUrl: "/downloads/token-saver-kit.zip"
   - downloadMdUrl: "/downloads/context-diet.skill.md"
   - setupSteps: 3 concise one-time setup lines.
   - testPrompt: a practical test prompt verifying the 3-tier routing and context-diet rules.
3. Build the single-page UI (dark, minimal, sharp developer aesthetic):
   - Pack header + compact preview of what's inside the kit.
   - 3-step UnlockFlow component:
     * Step 1 (Paste Link): URL input + "Paste" button (using navigator.clipboard.readText with graceful fallback) + clear inline validation error if the link does not contain `status/<postId>`. Include a tiny subtle dev-only hint or test note? No—keep UI clean; I will test by pasting `https://x.com/0xdierich/status/1234567890123456789`.
     * Step 2 (Follow): Button opening `https://x.com/intent/follow?screen_name=0xdierich` in a new tab. Once clicked, unlock automatically when the user returns to the tab or after 2.5 seconds.
     * Step 3 (Unlocked): Direct download button for `.zip`, secondary download button for standalone `.md`, 3-line "One-time setup" block, and a "Test prompt" box with a one-click "Copy prompt" button (with "Copied!" feedback).
   - Persist unlocked state in `localStorage` per pack ID, plus a small subtle "Reset lock" link only when `?debug=1` is in the URL so I can re-test easily.
4. Put tiny placeholder files in `public/downloads/token-saver-kit.zip` and `public/downloads/context-diet.skill.md` just so links don't 404 during Phase 1 testing.
5. Verify `npm run build` passes cleanly with zero errors.
