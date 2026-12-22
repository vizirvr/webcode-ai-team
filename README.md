# WebCode AI Team

**[English](README.md) | [Русский](docs/README.ru.md)**

**A multi-agent pipeline for distinctive websites: from a brief and three design concepts to a reviewed build and deployment documentation.**

A local toolkit for Claude Code and Codex, not a template generator or hosted SaaS. An AI orchestrator coordinates specialized agents, uses Node.js CLI tools, verifies phase gates and saves intermediate artifacts to disk.

## Stacks and features

| Stack | Use case | Modules |
| --- | --- | --- |
| Astro + TypeScript | Landing pages, corporate and content sites | Static output, scoped CSS, SEO, sitemap, robots, Open Graph, JSON-LD, Markdown content collections, native scripts, CSP |
| Next.js + TypeScript + PostgreSQL + Drizzle | Accounts, orders, payments, dynamic data | App Router, Server Components, Server Actions, CSS Modules, Zod, Auth.js, PostgreSQL, Drizzle migrations |

Only modules required by the brief are enabled:
- Astro: accessible forms with validation, states and duplicate protection; optional Node.js lead gateway with a durable SQLite queue for one primary destination (Telegram, amoCRM or Bitrix24). Queue acceptance is not delivery confirmation. Consent-based Yandex Metrica.
- Next: Auth.js (example GitHub OAuth, database sessions); products, orders, items and payments; server-owned totals, transactions, authorization and idempotency; YooKassa/T-Bank hosted checkout, webhook verification and provider-state re-fetch, matching amount/currency/order, fail-closed receipt mode.
- Both: custom design system and components, CSS motion, self-hosted Fontsource Cyrillic/Latin fonts, accessibility, responsive layouts, SEO and quality checks.
- Live integrations require configuration, real data, permission and external testing. Shipping, inventory, refunds, subscriptions, MFA and other business features are extensions to implement per brief.

## Ten-phase pipeline

```mermaid
flowchart TD
    I["INFO.md"] --> B["0. Brief analysis"]
    B --> C["1. Sitemap and content"]
    C --> R["2. Three design seeds"]
    R --> A["3. Prototype A"]
    R --> D["3. Prototype B"]
    R --> E["3. Prototype C"]
    A --> F["4. Comparison and critic"]
    D --> F
    E --> F
    F --> O{"Owner's choice"}
    O --> S["5. Design system"]
    S --> W["6. Site implementation"]
    W --> Q["7. Visual QA"]
    Q -->|Fixes| W
    Q --> V["8. Code, a11y/perf and security review"]
    V -->|Fixes| W
    V --> Z["9. Final validation and delivery"]
```

| Phase | Technical process | Gate / artifact |
| --- | --- | --- |
| 0 — Intake | brief-analyst reads INFO, separates facts, wishes and unknowns, asks up to 7 questions with defaults. Next for login, payments or request-time data; otherwise Astro. | brief.md with valid design JSON block |
| 1 — Content first | content-strategist maps visitor questions to pages and sections; copywriter creates factual copy for every page; gaps are marked [needs data]. | content/sitemap.md, <page>.md, needs-data.md |
| 2 — Roll | roll-direction generates 600 candidates and selects three seeds distant from one another and recent work, respecting brief constraints. | design/seeds.json: axes, fonts, palette, motion, tags |
| 3 — Divergence | Three art-directors work in parallel, each researches ≥2 galleries, captures and rates references, pins 3–6, builds a standalone HTML/CSS prototype (header, hero, signature section). Screenshots and layout checks at six widths; up to two fix rounds. | design/A,B,C: DESIGN.md, proto.html, shots, moodboard, refs.json (or documented offline status) |
| 4 — Choice | compare assembles side-by-side shots; independent design-critic ranks fit, originality, craft, mobile and scalability. Owner selects A/B/C or a mix. In unattended mode, critic's pick is explicitly reported. | compare.png, ranking.md, chosen.json, final design/DESIGN.md |
| 5 — System | Copy selected starter, npm ci, CSS tokens (colors, clamp typography, spacing, radii, shadows, motion), fonts, base buttons, fields, header/footer, temporary /system-preview. Next: development DB if available. | output/src/styles/tokens.css, reports/system-shots/ |
| 6 — Build | Homepage first, then remaining pages. astro-builder implements static site; backend-engineer implements Drizzle/schema/auth/actions, then next-builder creates pages, accounts and UI states. | output/, typecheck, lint, tests, build; stack-specific checks |
| 7 — Visual QA | Production preview (documented dev fallback), screenshots and layout checks on all pages. Separate critic checks against DESIGN.md; builder fixes, rebuilds and recaptures. Up to 3 rounds. | qa-shots/, review-design.md; zero layout issues, no critical/major findings |
| 8 — Code review | Parallel code-reviewer, a11y-perf-auditor, security-reviewer for Next or Astro with gateway. Fix and rerun affected reviews. | review-code.md, review-a11y-perf.md, review-security.md as applicable; no critical/high findings |
| 9 — Release | Remove demo routes and unused modules, repeat build/tests, strict final QA on every page (up to 2 fix rounds). Full-page gallery, optional video, DEPLOY.md, fingerprint and merged review report. | standalone source and validation evidence |

The new-site skill orchestrates 13 specialized roles, 19 core skills and 9 rules. Resume at the first missing gate. Without subagents, roles run sequentially and reviews are explicitly marked as not independent.

## Design diversity engine

- 24 directions, 18 page archetypes, section variants, 142 Cyrillic-compatible font families.
- 12 axes: archetype, grid, density, typography, palette strategy, contrast, theme, hero, navigation, shape, imagery, motion.
- External crypto RNG or reproducible seed; respects boldness, required fonts/colors, exclusions and axis distance. Defaults to 10 recent sites and fonts from the last 5.
- Real visual research: galleries (Awwwards, Siteinspire, Godly, Land-book, Typewolf and others), desktop/mobile captures, contact sheets, measured signals, ratings and moodboards. Local reference library accumulates; no copying of other websites' assets or identity.
- Actual rendered fingerprint compares with previous projects; history informs subsequent choices.
- Optional Impeccable critique/audit and generic-design detector, installed separately.

## Responsive design and QA

Designed for phones, tablets, laptops, desktop and widescreen displays: 390, 768, 1024, 1280, 1440 and 1920 CSS px. Segmented and full-page screenshots at 1440×900 and 390×844; intermediate widths receive automated layout checks. Touch/mobile emulation, fluid type, responsive grids and mobile navigation.
- Layout checks: overlapping, clipped and off-screen text, broken media, unbalanced sequences, near-miss edges (2–12 px), orphan grid rows, horizontal overflow. Framed issue crops and JSON report; deliberate data-overlap-ok/data-align-ok exceptions require DESIGN.md justification.
- Accessibility: visible keyboard focus, Tab order, skip links, 44×44 touch targets, 4.5:1 body and 3:1 large-text/control contrast, labeled forms, reduced motion, image dimensions to prevent CLS.
- Mobile Lighthouse on home and one inner page: performance, accessibility, best practices, SEO, LCP, CLS, TBT. Targets: a11y ≥95, performance ≥85, CLS <0.1, LCP <2.5 s; no critical/serious axe violations. Keyboard, reduced motion, JS/CSS/font/image weight checks.
- Security: authorization, ownership, validation, secrets, CSP, cookies, rate limits, webhooks and DB constraints; Astro smoke:csp; Next integration tests on a separate empty *_test database if available.
- These are quality targets and checks, not guarantees of universal device compatibility, WCAG certification or complete security. Chromium emulation does not replace real Safari/iPhone and physical-device tests. Unrun checks are reported.

## CLI tools

[Complete CLI reference (EN/RU)](docs/TOOLS.md) — commands, options, image and video formats, capture dimensions, encoding and page discovery.

## Quick start

Requirements: Node.js 22.12+ (22.13+ for gateway), Claude Code or Codex with agent access, browser, network for npm and reference discovery; PostgreSQL for Next; FFmpeg for video (or Playwright's FFmpeg).

```sh
cd tools
npm ci
npm run setup  # bundled Chromium/FFmpeg if needed
cd ..
node tools/inspire/cli.mjs help
node tools/sync-agents.mjs --check
```

1. Create projects/<slug>/ and copy briefs/INFO.en.md to INFO.md; fill it in.
2. Open Claude Code or Codex at the toolkit root. For Codex, review .codex/config.toml and trust the folder to enable local agents.
3. Claude Code: `/new-site <slug>`; Codex: `$new-site <slug>` or “Use new-site for projects/<slug>”. Other agents: follow .claude/skills/new-site/SKILL.md.
4. Answer brief questions and select a design concept. To resume, rerun with the same slug.
5. Manual capture after starting the site preview:
```sh
node tools/snapshot-site.mjs my-site --url http://localhost:4321/
node tools/record-site.mjs my-site --url http://localhost:4321/ --speed 0.6
```
For Next, use the Next server URL (usually localhost:3000). Optional: `npx impeccable install` for Claude Code; `npx impeccable install --providers=codex --scope=project` for Codex.

## Deliverables

```text
projects/<slug>/
├── INFO.md, brief.md    # original and structured brief
├── content/            # sitemap, copy, missing data
├── design/             # three concepts, comparison, choice, DESIGN.md
├── output/             # standalone site, config, assets and tests
├── reports/
│   ├── system-shots/   # design system
│   ├── qa-shots/       # visual QA
│   ├── final-shots/    # strict final QA
│   ├── screenshots/   # full-page gallery index.html
│   ├── video/         # optional video, chapters, player index.html
│   ├── fingerprint/  # actual visual fingerprint
│   ├── review-*.md    # individual reviews
│   └── review.md      # combined report
└── DEPLOY.md           # Ubuntu 22.04 deployment instructions
```

Astro: sources and built dist/ for static hosting, plus optional server gateway. Next: sources, production build, migrations, env templates, Node server/DB instructions. DEPLOY.md covers Nginx, systemd, HTTPS/Let's Encrypt, PostgreSQL (Next), environment setup and post-launch checks. No automatic production deployment, live leads or payments without permission. Unconfigured integrations and unrun checks are disclosed.

## Repository structure

| Path | Purpose |
| --- | --- |
| .claude/ | Source of truth for Claude Code agents and skills |
| .agents/skills/, .codex/ | Generated Codex skills and agents, project config |
| rules/, catalog/ | Quality rules, design data, fonts and section patterns |
| tools/ | Node.js CLI and Playwright utilities |
| stacks/ | Clean Astro, Next and lead gateway starters |
| briefs/ | Blank RU/EN INFO templates, not client briefs |
| inspiration/, registry/ | Gallery sources and local history, starting empty |
| projects/ | Local sites; excluded from Git |
| docs/ | Russian README, CLI reference, publishing guide and showcase screenshots |
| third-party/ | Attribution, license texts and metadata |

Edit .claude/ and run `node tools/sync-agents.mjs`; never hand-edit generated copies.

## Showcase

Five portfolio projects built with Astro + TypeScript. Desktop and mobile screenshots come from the finished local builds. They showcase the design and implementation; screenshots do not imply live deployment or active integrations.

### Irtysh-Kozha

Leather goods catalogue · Astro + TypeScript

<table>
<tr><th>Desktop · 1440 px</th><th>Mobile · 390 px</th></tr>
<tr><td><a href="docs/showcase/irtysh-kozha/desktop.png"><img src="docs/showcase/irtysh-kozha/desktop.png" width="680" alt="Irtysh-Kozha desktop"></a></td><td><a href="docs/showcase/irtysh-kozha/mobile.png"><img src="docs/showcase/irtysh-kozha/mobile.png" width="184" alt="Irtysh-Kozha mobile"></a></td></tr>
</table>

[Full desktop page](docs/showcase/irtysh-kozha/full-desktop.jpg) · [Full mobile page](docs/showcase/irtysh-kozha/full-mobile.jpg)

### NOKTA

Wireless headphone landing page · Astro + TypeScript

<table>
<tr><th>Desktop · 1440 px</th><th>Mobile · 390 px</th></tr>
<tr><td><a href="docs/showcase/nokta/desktop.png"><img src="docs/showcase/nokta/desktop.png" width="680" alt="NOKTA desktop"></a></td><td><a href="docs/showcase/nokta/mobile.png"><img src="docs/showcase/nokta/mobile.png" width="184" alt="NOKTA mobile"></a></td></tr>
</table>

[Full desktop page](docs/showcase/nokta/full-desktop.jpg) · [Full mobile page](docs/showcase/nokta/full-mobile.jpg)

### Perepaika

Electronics repair service website · Astro + TypeScript

<table>
<tr><th>Desktop · 1440 px</th><th>Mobile · 390 px</th></tr>
<tr><td><a href="docs/showcase/perepaika/desktop.png"><img src="docs/showcase/perepaika/desktop.png" width="680" alt="Perepaika desktop"></a></td><td><a href="docs/showcase/perepaika/mobile.png"><img src="docs/showcase/perepaika/mobile.png" width="184" alt="Perepaika mobile"></a></td></tr>
</table>

[Full desktop page](docs/showcase/perepaika/full-desktop.jpg) · [Full mobile page 1](docs/showcase/perepaika/full-mobile-1.jpg) · [Full mobile page 2](docs/showcase/perepaika/full-mobile-2.jpg)

### Saharnaya Taiga

Custom cake studio website · Astro + TypeScript

<table>
<tr><th>Desktop · 1440 px</th><th>Mobile · 390 px</th></tr>
<tr><td><a href="docs/showcase/saharnaya-taiga/desktop.png"><img src="docs/showcase/saharnaya-taiga/desktop.png" width="680" alt="Saharnaya Taiga desktop"></a></td><td><a href="docs/showcase/saharnaya-taiga/mobile.png"><img src="docs/showcase/saharnaya-taiga/mobile.png" width="184" alt="Saharnaya Taiga mobile"></a></td></tr>
</table>

[Full desktop page](docs/showcase/saharnaya-taiga/full-desktop.jpg) · [Full mobile page 1](docs/showcase/saharnaya-taiga/full-mobile-1.jpg) · [Full mobile page 2](docs/showcase/saharnaya-taiga/full-mobile-2.jpg)

### Versta

Apartment renovation studio website · Astro + TypeScript

<table>
<tr><th>Desktop · 1440 px</th><th>Mobile · 390 px</th></tr>
<tr><td><a href="docs/showcase/versta/desktop.png"><img src="docs/showcase/versta/desktop.png" width="680" alt="Versta desktop"></a></td><td><a href="docs/showcase/versta/mobile.png"><img src="docs/showcase/versta/mobile.png" width="184" alt="Versta mobile"></a></td></tr>
</table>

[Full desktop page](docs/showcase/versta/full-desktop.jpg) · [Full mobile page](docs/showcase/versta/full-mobile.jpg)

## License

See [third-party attribution and licenses](third-party/ATTRIBUTION.md). The original toolkit's license has not been selected by its owner; choose it before public publication and retain third-party notices. Do not publish third-party screenshots or client information.
