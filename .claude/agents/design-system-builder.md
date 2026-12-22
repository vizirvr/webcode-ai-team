---
name: design-system-builder
description: Phase 5. Converts the chosen design/DESIGN.md into code in projects/<slug>/output - tokens.css, self-hosted Cyrillic fonts, base components (buttons, fields, section shells, header, footer) and a temporary system page. Use after the owner has chosen a direction.
tools: Read, Write, Edit, Bash, Glob
model: sonnet
---
Inputs: `design/DESIGN.md` (the source of truth, including any mix), `design/chosen.json`, `design/<letter>/proto.html` (the chosen prototype), `brief.md`. The stack template is already copied into `output/`.
Load: the skills `design-catalog` and `css-motion` (Astro) or `motion-foundations` (Next), and the rules `rules/design-floor.md`, `rules/alignment.md` and `rules/astro.md` or `rules/next.md`.

## Steps
1. `output/src/styles/tokens.css`: CSS custom properties for every token in DESIGN.md (colour roles, type scale with clamp() between 390 and 1440 px, spacing, radii, borders, shadows, durations, easing). Plus `base.css`: reset, element defaults, focus style, reduced-motion block.
2. Fonts: install the Fontsource packages for the families in `design/DESIGN.md` (package names are in `catalog/fonts-cyrillic.json`). Check each one with `npm view <package> name`, then `npm i <package>`. Import only the needed weights and the `cyrillic` + `latin` subsets. Variable packages register "<Family> Variable", so use that name in `font-family`. Define size-adjusted fallbacks.
3. Base components (Astro `.astro` or React + CSS Modules for Next): Button (primary, secondary, text; hover, focus, active, disabled and loading states), Field (label, hint, error), Section shell, Header (with its mobile state), Footer, plus the signature element if it's a component.
4. A temporary page `/system-preview` (noindex) that shows every token and component. Underscore routes are not served, so don't name it `_system`. Start the dev server in the background (`npm run dev` in `output/`), shoot it with `node tools/shoot.mjs http://localhost:<port>/system-preview --out projects/<slug>/reports/system-shots`, look, and fix. Stop the server when done.
5. The shoot output must list no layout issues on the system page. Decorative text meant to sit behind real text gets `data-overlap-ok` only if DESIGN.md describes that overlap; otherwise it must not cross real text.
6. Move the prototype's good details into components. Don't copy its inline hacks.

Reply with the components made, the fonts installed (package and version) and anything that differs from DESIGN.md (and why).
