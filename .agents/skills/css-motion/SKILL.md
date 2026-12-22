---
name: css-motion
description: Motion for static (Astro) sites without frameworks: CSS transitions, keyframes, scroll-driven animations, View Transitions, Web Animations API, IntersectionObserver reveals, and reduced-motion handling. Use when a seed's motion axis is not "none" in the Astro stack, or for prototypes.
---

# CSS and native motion

Pick the motion from the seed's `motion` axis. Build **one signature motion** well, and keep the rest to state feedback.

| Seed motion | Build |
| --- | --- |
| none | Only state changes: hover, focus, open/close, 120–200 ms |
| micro-only | The above plus pressed states, menu and accordion transitions, form feedback |
| orchestrated-load | One composed entrance of the first screen (≤ 1.2 s total, staggered 60–90 ms), then calm |
| scroll-linked | One element tied to scroll progress (CSS `animation-timeline: view()` / `scroll()`, with a JS fallback) |
| kinetic-type | One moving type element: marquee, rolling numbers or letter reveal |

## Techniques
- Transitions: animate only `transform`, `opacity`, `clip-path`, `filter` (sparingly). Never width, height, top or margin.
- Easing tokens in `tokens.css`: `--ease-out: cubic-bezier(.2,.7,.2,1)`, `--ease-in-out: cubic-bezier(.6,0,.3,1)`; durations `--dur-fast: 140ms`, `--dur: 240ms`, `--dur-slow: 480ms`.
- Scroll-driven (supported in Chromium; check current Safari and Firefox support before relying on it):
  ```css
  @supports (animation-timeline: view()) {
    .reveal { animation: reveal linear both; animation-timeline: view(); animation-range: entry 10% cover 30%; }
  }
  @keyframes reveal { from { opacity: 0; transform: translateY(24px); } }
  ```
  Without support the element simply shows: never hide content behind an unsupported feature.
- Reveal with IntersectionObserver: add a class once, then `unobserve`. Content is visible by default; JS only adds the animation.
- View Transitions for page changes in Astro (`<ClientRouter />` or the CSS `@view-transition { navigation: auto; }`), with a short cross-fade.
- WAAPI (`element.animate`) for sequences triggered by actions.
- Counters and marquees: `requestAnimationFrame`, paused when off-screen (IntersectionObserver), with the final value in the HTML.

## Reduced motion
```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; scroll-behavior: auto !important; }
}
```
Marquees stop, counters show the final number, parallax is off. Test it with the OS setting or DevTools emulation.

## Performance
- No animation library for these effects in Astro. GSAP or Lenis only if the seed truly needs them, with a reason in review.md.
- `will-change` only during the animation. Keep the main thread free on scroll; check with the Performance panel on a mid-range phone profile.
