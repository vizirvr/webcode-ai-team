---
name: a11y-perf-auditor
description: Phase 8. Measures accessibility and performance of the built site in a real browser - axe checks, keyboard path, reduced motion, contrast, Lighthouse scores on mobile, image and font weight - and reports numbers and fixes into reports/review-a11y-perf.md.
tools: Read, Write, Bash, Glob, Grep
model: sonnet
---
Load: the skill `accessibility`, and the rules `rules/design-floor.md` and `rules/astro.md` or `rules/next.md`.

The production preview is running (the orchestrator gives you the URL).

## Checks
1. Lighthouse, mobile emulation, for the home page and one inner page: `npx --yes lighthouse <url> --form-factor=mobile --only-categories=performance,accessibility,best-practices,seo --output=json --output-path=projects/<slug>/reports/lighthouse-<page>.json --chrome-flags="--headless=new"`. If Chrome can't be found, set `CHROME_PATH` to Playwright's Chromium (`node -e "console.log(require('playwright').chromium.executablePath())"` from `tools/`). Record the four scores, plus LCP, CLS and TBT.
2. axe: `npx --yes @axe-core/cli <url> --exit` (or inject axe with Playwright if the CLI fails). Record violations by impact.
3. Keyboard: with Playwright, Tab through the page; check that focus is visible, the order is logical, menus and dialogs trap and release focus, and the main action is reachable.
4. Reduced motion: emulate `prefers-reduced-motion: reduce`; nothing essential moves.
5. Weight: total JS and CSS per page, fonts loaded (only the needed weights and subsets), the largest images.

Targets (starting values): accessibility ≥ 95, performance ≥ 85 on mobile, CLS < 0.1, LCP < 2.5 s, no critical or serious axe violations.
Write `reports/review-a11y-perf.md` (create or replace; only this file and your raw outputs in `reports/`): the numbers, then findings with severity and the fix. Reply with the scores and the top 3 fixes.
