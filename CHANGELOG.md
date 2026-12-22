# Changelog

## 3.4 — 2026-11-07
- `tools/record-site.mjs`: a video walkthrough of every page, desktop (1440×900) and mobile (390×844). Each page loads, pauses, then scrolls smoothly to the footer with its real animations. One video per device with chapters, plus a player page `reports/video/index.html` where you click a page to jump to it. The video is .mp4 when ffmpeg is on PATH, otherwise .webm. `--only`, `--speed`, `--device`, `--out` (any site).
- `record-site.mjs` makes a 1-second test recording first; if Playwright's ffmpeg is missing or damaged (Windows: `spawn EFTYPE`), it stops at once and prints the exact repair commands.
- `record-site.mjs` video quality: frames now come straight from Chrome (`tools/lib/recorder.mjs`) instead of Playwright's recorder, which encodes VP8 at 1 Mbit/s in its fastest mode and smears text while scrolling. Encoding: H.264 .mp4 (CRF 18) with ffmpeg on PATH, otherwise VP8 .webm at ~6 Mbit/s through Playwright's ffmpeg. Mobile is recorded at 2× (780×1688). Capture never waits for the encoder, so scrolling stays at ~30 fps. `--fps` option.
- Page discovery (sitemap + links) moved to `tools/lib/site-pages.mjs`, shared by `snapshot-site.mjs` and `record-site.mjs`.

## 3.3 — 2026-11-06
- Alignment rules (`rules/alignment.md`): one set of content edges, no near misses, sequences span the row or are centred, rows fill, no orphan rows, pairs align at the top, one alignment per block, optical corrections, consistent gaps, documented asymmetry (`data-align-ok`).
- `tools/shoot.mjs` now also measures alignment at every width: `align-sequence` (timelines and numbered steps that stop short of an edge), `align-near-miss` (edges 2–12 px apart), `align-orphan-row`.
- `tools/snapshot-site.mjs`: full-page desktop and mobile screenshots of every page with a gallery (`reports/screenshots/index.html`); runs in phase 9.
- Evaluated Taste Skill 2.5: not integrated as a generator (one house style, its own starter and checker); its equal-edges ideas were borrowed into the alignment rules, and its "every visual renders" rule became the `media-broken` check in `tools/shoot.mjs`.
- `snapshot-site.mjs`: one screenshot set per page even when a page is reachable as `/x`, `/x/` or `/x/index.html`.
- `snapshot-site.mjs`: fixed bars (sticky headers, bottom docks, cookie bars) are pinned to the top or the bottom of the page before a full-page capture, so they no longer cover content in the middle of the image.

## 3.2 — 2026-10-29
- Automatic layout check in `tools/shoot.mjs`: overlapping, clipped and off-screen text at 390, 768, 1024, 1280, 1440 and 1920 px, with reduced motion; framed crops of each issue; `--quick`, `--strict`. Decorative text is checked too; only `data-overlap-ok` (a documented decision) exempts an overlap. Closed `<details>` and screen-reader-only text are ignored.
- Visual QA gate requires 0 layout issues. New final design check in phase 9 (design-critic final mode) after code-review fixes and cleanup.
- Fingerprint screenshots moved to `reports/fingerprint/`.

## 3.1 — 2026-10-29
- Codex support. `.claude/` stays the single source; `tools/sync-agents.mjs` generates `.agents/skills/` (Agent Skills standard, read by Codex) and `.codex/agents/*.toml` (Codex custom subagents), with `--check` for drift. `.codex/config.toml` sets workspace-write sandbox with network access and subagent limits.
- `new-site` is agent-neutral: how to start subagents in Claude Code, in Codex, or without subagents.
- The inspiration tool falls back to an installed Chrome or Edge when Playwright's Chromium isn't downloaded.

## 3.0 — 2026-10-28
Rebuilt around uniqueness. The previous kit is kept in `_legacy/`.

Why: generated sites shared structure, fonts and layout regardless of the brief. Causes found: no divergence step (one agent, one direction), no memory between projects (the kit was copied fresh each time), empty visual research (`capture_live_site` failed without Playwright; `create_design_brief` returned empty signals), ~65–115k tokens of mandatory reading that was mostly irrelevant, negative instructions that named the very patterns they banned, a brief without aesthetic inputs, content invented during coding, contradictory upstream rules, and no review of the rendered result.

Changes:
- One kit, no ru/en or Astro/Next duplicates (393 files with 208 distinct contents → one copy of each). Projects live in `projects/`, so the kit has a memory.
- New 10-phase workflow (`new-site` skill) with 13 subagents and one owner gate (choosing between 3 rendered directions).
- Uniqueness engine: `catalog/` (12 axes, 24 directions, 18 archetypes, section variants, 142 verified Cyrillic fonts), `tools/roll-direction.mjs`, `registry/`.
- Inspiration tool `tools/inspire/cli.mjs`: browse galleries with numbered cards, capture real sites (desktop + mobile, top to footer, measured fonts, colours and tech), contact sheets, ratings, moodboards, a growing reference library.
- `tools/shoot.mjs`, `compare.mjs`, `fingerprint.mjs`, `build-font-pool.mjs`.
- Rules cut to 8 short files. Taste moved from rules into the catalogue and skills.
- Brief merged for both stacks and extended with facts, personality and design-freedom blocks. Three fictional sample briefs for acceptance tests.
- Skills added: Anthropic `frontend-design` and `webapp-testing`; own `new-site`, `reference-hunt`, `design-catalog`, `content-writing`, `css-motion`, `astro-modules`, `next-modules`, `deploy-ubuntu`.
- Skills removed: hexagonal-architecture, contract-first, api-design, typescript-pro, coding-standards, design-system, frontend-design-direction, make-interfaces-feel-better, frontend-patterns, frontend-a11y, motion-advanced, react-patterns, react-testing, backend-patterns. Rules removed: the ECC agent roster and development workflow.
- Stack templates unchanged in code (Russian UI strings); moved to `stacks/`.

Reversed decision: design prototypes are back, as three throwaway prototypes that exist to be compared. Design scoring is still not used; `fingerprint.mjs` only measures closeness to your own earlier sites and feeds the next roll.
