---
name: astro-modules
description: What the Astro starter in stacks/astro contains (SEO, Markdown blog, LeadForm, Yandex Metrica with consent, CSP-safe scripts, Nginx fragment, optional lead gateway for amoCRM/Bitrix24/Telegram) and how to enable or remove each module. Use in phases 5-6 for Astro sites.
---

# Astro starter modules

The starter is `stacks/astro/template/`. It is copied into `projects/<slug>/output/` in phase 5. Full details: `stacks/astro/template/README.md` and `stacks/astro/lead-gateway/README.md`. UI strings are in Russian; translate them from content for other languages.

| Module | Files | Enable when | Remove when not needed |
| --- | --- | --- | --- |
| SEO | `src/components/Seo.astro`, `src/lib/seo.mjs` | Always. Set `SITE_URL`; pass truthful Organization or LocalBusiness JSON-LD; no invented ratings | Never remove |
| Blog / articles | `src/content.config.ts`, `src/content/blog/`, `src/pages/blog/[...id].astro` | Brief asks for news or articles. Add a listing page and Article JSON-LD | Delete all three together |
| Lead form | `src/components/LeadForm.astro`, `src/scripts/lead-form.ts` | There is an agreed endpoint (the gateway below or the owner's). Restyle fully with the design tokens | Delete both |
| Yandex Metrica | `src/components/Metrika.astro`, `src/scripts/metrika.ts` | The owner has a counter ID and consent text. Loads only after `analytics:consent-granted`; add its domains to the CSP | Delete both |
| Icons | `src/components/Icon.astro` | You need inline SVG icons | Delete |
| Motion demo | `src/scripts/motion-demo.ts` | Never in a real site | Always delete |
| CSP smoke test | `tools/serve-csp.mjs`, `npm run smoke:csp` | Always run before release | Keep (dev tool) |
| Nginx fragment | `deploy/nginx.conf.example` | Basis for DEPLOY.md; merge with the real TLS config | Keep |
| Lead gateway | `stacks/astro/lead-gateway/` → `output/services/lead-gateway/` | Leads must reach amoCRM, Bitrix24 or Telegram. ONE primary provider. Node 22.13+ service behind Nginx, SQLite queue, honest 202 = "accepted", not "delivered" | Don't copy it |

Rules:
- The home page placeholder (`src/pages/index.astro`) is replaced by the real design; it is not a layout to keep.
- Application scripts stay compiled modules (no `is:inline`) so `script-src 'self'` works.
- Fixtures (`examples/csp-regression.astro.txt`, blog drafts) never ship.
- Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run smoke:csp`.
