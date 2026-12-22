---
name: design-catalog
description: How to read a design seed and use the kit's catalogue (axes, directions, archetypes, section variants, Cyrillic font pool, palette) to turn it into a one-page DESIGN.md. Use in phase 3 (art directors), phase 4 (critic) and phase 5 (design-system-builder).
---

# Design catalogue

Files in `catalog/`:
- `axes.json`: the 12 design axes and what each value means (`say`).
- `directions.json` + `directions.md`: 24 art directions, with presets, mood, habits and traps.
- `archetypes.md`: 18 page structures with desktop and mobile wireframes.
- `sections/*.md`: 5–9 structural variants per section type (header, hero, offer, proof, process, pricing, team, location-contacts, faq, closing, footer).
- `fonts-cyrillic.json`: 142 verified Cyrillic families grouped by voice, with weights and Fontsource package names. Built by `tools/build-font-pool.mjs`.

## Reading a seed
A seed (`design/seeds.json` → `seeds[]`) has:
- `direction`: read its paragraph in `directions.md` (mood, habits, **traps**).
- `axes`: archetype, grid, density, typeVoice, paletteStrategy, contrast, theme, hero, nav, shape, imagery, motion. Each value's meaning is in `axes.json`.
- `typography.display` / `typography.body`: the families to use, or `fixed` brand fonts. `fontsource` is the npm package; `@fontsource-variable/*` packages register the family as "<Family> Variable".
- `searchTags`: words to use with the inspiration tool.
- `palette`: bg, surface, ink, muted, accent, accent2, line, in hex and OKLCH, with contrast checks already met. You may shift hue or lightness slightly for harmony; keep the checks passing.
- `signatureHints`: two prompts for the memorable element. Use one, combine them, or invent a better one that fits the brief.

## DESIGN.md format (max ~60 lines)
```markdown
# DESIGN — <slug> / <letter>: <direction name>
## Idea
One paragraph: the feeling, the audience, the one signature element.
## Tokens
- Colour: bg #…, surface #…, ink #…, muted #…, accent #… (role of each), accent2 #…, line #…
- Type: display <family> <weights>, body <family> <weights>; scale (px at 1440 / 390): h1 …/…, h2 …/…, body 18/16, small 14/14; line heights; letter-spacing rules
- Space: base unit, section padding, grid columns and gutters at 1440 / 768 / 390
- Shape: radii per component type, border widths, shadows (or none, and why)
- Motion: the signature motion and the micro-interactions; durations and easing; reduced-motion behaviour
## Layout
ASCII wireframe of the home page (desktop and mobile), with the section variant names from catalog/sections.
## Components
Header, buttons (primary / secondary / text), form fields, cards or rows, footer — one line each.
## References (principle → transformation)
- <ref id>: what I saw → how it changes here
## Changed axes
Up to two axes that the direction does not preset, changed because they contradicted the brief, and why. Or "none".
## Risks
What could go wrong with this direction for this brief.
```
