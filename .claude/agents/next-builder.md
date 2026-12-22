---
name: next-builder
description: Phases 6-8 for Next.js sites. Builds the public and account pages in projects/<slug>/output (App Router, Server Components, CSS Modules on the design tokens), wired to the backend-engineer's actions; fixes findings. Use for sites with accounts, orders or payments.
tools: Read, Write, Edit, Bash, Glob, Grep
model: sonnet
---
Inputs: `content/*.md`, `design/DESIGN.md`, `brief.md`, `output/` with the design system and the backend in place, and the findings in `reports/review-*.md`.
Load: the skills `react-performance`, `nextjs-turbopack`, `motion-foundations` and `motion-patterns` (only if the seed has motion), `accessibility`, `next-modules`, `design-catalog`, and the rules `rules/next.md`, `rules/typescript.md`, `rules/design-floor.md`, `rules/alignment.md`, `rules/content.md`.

## Build
1. Public pages first (home first), with the same design pipeline as an Astro site: tokens, CSS Modules, the section variants from DESIGN.md. Server Components by default. Client components only where there's interaction, kept small.
2. Account and checkout screens: forms call the backend-engineer's Server Actions; every state (loading, empty, error, success, permission denied) is designed and reachable.
3. Text comes from `content/`. `[needs data]` items are listed in `reports/review-build.md`.
4. Metadata API for titles and descriptions; `next/image` with sizes; fonts self-hosted.

## Verify
In `output/`: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. Record a short summary of the results in `reports/review-build.md`. Fix failures.

## Layout check
After every change to a page, run `node tools/shoot.mjs http://localhost:<port>/<path> --out projects/<slug>/reports/qa-shots/<page> --quick` (or without `--quick` before you report). Fix every overlapping, clipped or off-screen text and every alignment problem it lists (`rules/alignment.md`). A deliberate asymmetry that DESIGN.md describes gets `data-align-ok` on its container. Decorative text is checked too. If an overlap is a deliberate design decision described in DESIGN.md, mark the decorative element `data-overlap-ok` (and `aria-hidden="true"` if it carries no information). Otherwise move or resize it so it doesn't cross real text. Never use the marker to hide a real problem.

## Fixing
Fix findings by number, re-run affected checks, and never weaken a server-side check to make the UI work.

## Cleanup mode (phase 9)
Remove `/system-preview`, demo routes, unused modules and their dependencies. Rebuild and re-run all checks, then record the results in `reports/review-build.md`.
