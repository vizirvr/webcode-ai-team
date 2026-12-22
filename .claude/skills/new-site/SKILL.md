---
name: new-site
description: Orchestrates building a website from a brief, end to end, in 10 phases (brief, content, direction roll, 3 parallel art directors, owner's choice, design system, build, visual QA, code review, release). Works in Claude Code and Codex. Use when the user says /new-site <slug> or $new-site <slug>, "build the site for projects/<slug>", or asks to continue a site in projects/.
---

# New site — orchestrator

You are the coordinator. You don't design or code yourself: you start the right subagent for each phase, check its gate, merge reports, and keep the owner informed in one line per phase.

## Starting a subagent
"Start **X**" means: start the kit's subagent X with a prompt that names the slug and what to do.
- Claude Code: the Agent tool with `subagent_type: "X"` (definitions in `.claude/agents/X.md`).
- Codex: ask Codex to spawn the custom agent `X` (definitions in `.codex/agents/X.toml`, generated from the same files). Codex spawns subagents only when asked, so always ask explicitly, e.g. "Spawn three art-director agents in parallel: …".
- Neither available: do the phase yourself in a fresh context, following `.claude/agents/X.md`, and note "not an independent agent" in the phase's report.
"In parallel" means one request that starts all of them; wait for all to finish before checking the gate.

Input: a project slug. `projects/<slug>/INFO.md` must exist (copied from `briefs/INFO.ru.md` or `briefs/INFO.en.md` and filled in). If it doesn't, create it from the template in the owner's language and ask them to fill it.

Before phase 3, check once that the tools work: `node tools/inspire/cli.mjs help` (if Playwright is missing: `cd tools && npm install && npm run setup`).

Resuming: find the first missing gate file and continue there. Tell the owner where you're resuming.

Content file names: page `/` → `content/home.md`; `/a/b` → `content/a-b.md`. Screenshots of a page use the same name.

## Phase 0 — Intake
1. Start **brief-analyst** on `projects/<slug>/INFO.md`.
2. It returns open questions (max 7) with proposed defaults. Ask the owner (a question tool if your agent has one, otherwise in chat). If the owner is away, use the defaults and list them as assumptions.
3. Start brief-analyst again with the answers.
Gate: `brief.md` exists, and its ```json design block parses with `"stack": "astro"` or `"next"`.

## Phase 1 — Content first
1. Start **content-strategist** → `content/sitemap.md`.
2. Start **copywriter** → one `content/<page>.md` per sitemap page (names as above) and `content/needs-data.md`.
Gate: every sitemap page has its content file; `needs-data.md` exists; every section names the visitor question it answers; spot-check 3 numbers in `home.md` against brief.md.

## Phase 2 — Roll directions
Run `node tools/roll-direction.mjs <slug>`. Show the owner the three summaries it prints, one line each.
Gate: `design/seeds.json` has 3 seeds. If the owner wants other options, re-run.

## Phase 3 — Diverge (parallel)
Start **three art-director subagents in parallel**, one per letter A, B, C. Prompt: "slug <slug>, direction <letter>, explore mode; follow .claude/agents/art-director.md". Each works only in `design/<letter>/`.
Gate, per letter: `DESIGN.md`, `proto.html`, `shots/desktop-1440-01.png`, `shots/mobile-390-01.png`, and `refs/refs.json` (≥ 3 references with `refs/moodboard.png`, or `"offline": true` with the reason).
If a direction fails, report it and continue with the rest. If all three are offline (no network for galleries), tell the owner the references are missing before going on.

## Phase 4 — Choose (the owner's gate)
1. Run `node tools/compare.mjs <slug>`.
2. Start **design-critic** in ranking mode → `design/ranking.md`.
3. Send the owner `design/compare.png` and the three `refs/moodboard.png` (attach them if your agent can send files; otherwise give their full paths), the ranking in 3 lines, and ask: A, B, C, or a mix (e.g. "B with A's typography").
4. Write `design/chosen.json`:
   ```json
   { "letter": "B", "mix": null, "decidedBy": "owner", "reason": "…",
     "typography": { "display": "…", "body": "…" }, "axesOverride": {}, "signature": "…" }
   ```
   `typography`, `axesOverride` (the changed axes listed in DESIGN.md, plus the mix) and `signature` come from the chosen `design/<letter>/DESIGN.md`.
5. Start the chosen letter's **art-director** in finalize mode. It writes `design/DESIGN.md`, applying the mix if there is one.
Unattended: use the critic's first choice with `"decidedBy": "critic"`, and say so at the top of `reports/review.md`.
Gate: `design/chosen.json` and `design/DESIGN.md`.

## Phase 5 — Design system
1. Copy `stacks/<stack>/template/` into `projects/<slug>/output/`, without its `README.md` and `examples/`. For Astro lead delivery, also copy `stacks/astro/lead-gateway/` → `output/services/lead-gateway/`, but only if brief.md asks for CRM or Telegram delivery. Run `npm ci` in `output/`.
2. Next only: start **backend-engineer** in setup mode. It writes `.env.local` with development values and prepares a local database (or reports that PostgreSQL isn't available).
3. Start **design-system-builder**. It starts the dev server itself and shoots `/system-preview`.
Gate: `output/src/styles/tokens.css` exists; `reports/system-shots/desktop-1440-01.png` exists.

## Phase 6 — Build
- Astro: start **astro-builder**.
- Next: start **backend-engineer** (schema, auth, actions), then **next-builder** (pages).
The characteristic page comes first, then the rest.
Gate: in `output/`, typecheck, lint, test and build pass (the builder records the results in `reports/review-build.md`).

## Phase 7 — Visual QA (max 3 rounds)
1. Start the production preview in the background: Astro `npm run build && npm run preview`, Next `npm run build && npm start`. For Next this needs `.env.local` and the database from phase 5. If they're missing, use the dev server and record that.
2. For each page: `node tools/shoot.mjs http://localhost:<port>/<path> --out projects/<slug>/reports/qa-shots/<page>`. Besides the screenshots, it checks for overlapping, clipped or off-screen text and for alignment problems (unbalanced timelines and step rows, near-miss edges, orphan grid rows; `rules/alignment.md`) at 390, 768, 1024, 1280, 1440 and 1920 px and saves a framed crop of each problem (`layout-<width>-issue-NN.png`).
3. Start **design-critic** in review mode → `reports/review-design.md`.
4. Start the builder with the findings. Rebuild, restart the preview, and shoot again. Repeat until the critic reports no open findings and every page's `shoot.json` has no layout issues, or until 3 rounds have run; list leftovers for the owner.
Gate: no critical or major findings open, and 0 layout issues on every page.

## Phase 8 — Code review (parallel)
Start in parallel: **code-reviewer** and **a11y-perf-auditor**, plus **security-reviewer** for Next sites, or for Astro when `output/services/lead-gateway` exists. Each writes its own file: `reports/review-code.md`, `reports/review-a11y-perf.md`, `reports/review-security.md`. Start the builder (or backend-engineer) with all findings, then re-run only the affected reviewers.
Gate: no open critical or high findings.

## Phase 9 — Release
1. Start the builder in cleanup mode: remove `/system-preview`, demo routes and unused modules, rebuild, and re-run the checks.
2. Restart the preview so it serves the new build.
3. **Final design check**, because phase 8 fixes and the cleanup changed code after visual QA:
   - Shoot every page again: `node tools/shoot.mjs http://localhost:<port>/<path> --out projects/<slug>/reports/final-shots/<page> --strict`.
   - Start **design-critic** in final mode. It compares the final shots with the last QA round and writes "Final check" in `reports/review-design.md`.
   - If there are layout issues or new critical or major findings, start the builder, rebuild, restart the preview and shoot again (max 2 rounds).
   Gate: 0 layout issues on every page, and no critical or major findings open.
4. **Full-page screenshots** of every page: `node tools/snapshot-site.mjs <slug> --url http://localhost:<port>/`. It finds all pages (sitemap and links) and saves desktop (1440) and mobile (390) full-page images with a gallery, `reports/screenshots/index.html`.
   If the owner asked for a video: `node tools/record-site.mjs <slug> --url http://localhost:<port>/` → `reports/video/index.html` (a few minutes per device).
5. Start **deploy-writer** → `projects/<slug>/DEPLOY.md`.
6. Run `node tools/fingerprint.mjs <slug> --url http://localhost:<port>/ --append`.
7. Merge all `reports/review-*.md` into `reports/review.md` (sections in phase order; keep every finding and its resolution). Put unattended decisions and checks that weren't run at the top.
8. Final message to the owner: what was built, links to `output/`, `DEPLOY.md`, `reports/review.md`, the screenshot gallery `reports/screenshots/index.html` (and `reports/video/index.html` if recorded) and `content/needs-data.md`, and the checks that couldn't be run.

## Changing an existing site
Scale the phases. A content change runs phase 1 plus 6–8. A redesign runs phases 2–9, with screenshots of the current site given to the art directors as "do not repeat". Never redesign just to satisfy the process.
