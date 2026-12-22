# Design floor (builders and critic)

This is the quality floor every direction must meet. It is not taste.
- Contrast: body text ≥ 4.5:1, large text and controls ≥ 3:1 (WCAG 2.2 AA).
- Visible keyboard focus on every interactive element; logical tab order; skip link on multi-section pages.
- Touch targets ≥ 44×44 px; no hover-only information.
- `prefers-reduced-motion: reduce` turns off non-essential motion; nothing flashes more than 3 times per second.
- No layout shift: images and media have width/height or aspect-ratio; fonts use `font-display: swap` with size-adjusted fallbacks.
- Fonts are self-hosted (Fontsource packages or local files) with the Cyrillic subset. No runtime calls to Google Fonts.
- Readable at 390 px: no horizontal scroll, body ≥ 16 px, line length 45–80 characters on desktop.
- Every form field has a visible label, a clear error message and a success state that reflects the real server answer.
- Icons and arrows are SVG, not emoji or text glyphs.
- Alignment follows `rules/alignment.md` (one set of content edges, no near misses, balanced sequences, no orphan rows).
- No text overlaps other text, is clipped by its box, or runs off the screen at any width from 390 to 1920 px (`tools/shoot.mjs` checks 390, 768, 1024, 1280, 1440 and 1920). Decorative text counts too (visitors see it). An overlap that is a deliberate design decision gets `data-overlap-ok` and is described in DESIGN.md; `aria-hidden` alone does not exempt it.
- Every image and visual renders at every width: no broken or empty image boxes (`tools/shoot.mjs` reports `media-broken`).
