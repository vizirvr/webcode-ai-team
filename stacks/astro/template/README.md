Acceptance scope: follow the new-site skill (.claude/skills/new-site); external access, unavailable platform/tools and owner/legal confirmation are non-blocking follow-up checks. Keep all available local checks and fix defects.

# Astro starter: SEO, content and CSP-safe interaction

Copy source, configuration, lockfile and needed tests into output/. Leave README and examples in stacks/; they are not part of the website. Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. Use Node 22.12+ compatible with the lockfile. Set SITE_URL to the real origin before building. `npm run smoke:csp` serves dist locally with restrictive script-src; `preview` alone does not simulate hosting headers.

## Modules

- `src/components/Seo.astro`: title, description, canonical without query/hash, robots, Open Graph, optional image and safe JSON-LD. Pass truthful Organization/LocalBusiness/Article data only; do not invent reviews or ratings. JSON-LD is a data block, not executable application JavaScript. Add hreflang only for actual translated URLs. Check real canonical origin, 404s, redirects, robots and sitemap before release. SEO markup cannot guarantee search rankings.
- `src/content.config.ts`, `src/content/blog/`, `src/pages/blog/[...id].astro`: Markdown collection with title, description, publish date and draft flag. Draft/future articles are excluded. Add real listing/navigation and Article structured data if the brief needs a blog. Remove the collection and blog route together if not needed.
- `src/components/LeadForm.astro`, `src/scripts/lead-form.ts`: accessible labels, limits, consent, honeypot, double-click protection, stable retry ID for the current form contents and explicit pending/failure states. Import it only after deploying an agreed endpoint. Its 202 message means durably queued, not delivered to CRM. Add the actual privacy page and fallback contact; localize labels and error text for the customer.
- `src/components/Metrika.astro`, `src/scripts/metrika.ts`: optional counter loaded asynchronously after `analytics:consent-granted`, with idle scheduling, once per page. Import with a real counterId; wire the event to the agreed consent UI. Restore prior consent deliberately, implement withdrawal/reload behavior and SPA page hits if client routing is later added. Webvisor is off. No counter loads by default. Late loading can miss short visits; no analytics script has literally zero performance cost. Compare production timings before/after enabling it.

## Hosting

The application scripts are compiled from src and emitted as external assets with assetsInlineLimit=0. Do not place uncompiled .ts under public or add is:inline to application scripts. Check the generated HTML, actual network responses, CSP violations and JavaScript MIME type after build. The Nginx example is a merge fragment, not a full production TLS configuration. Use HTTPS for live leads; keep your existing TLS, compression and security policy. The smoke server is not production hosting.

When enabling Metrica, merge its exact documented script/connect/image domains into CSP. Do not globally add unsafe-inline to script-src. Next.js uses different CSP/nonce requirements; do not copy this Astro policy blindly. Inline styles in this example are allowed independently of scripts; tighten them if the project requires it.

Before release replace example.com, sample copy, article fixtures, demo animation and missing privacy/contact content. The kit's reviewer agents check it in phase 8. The starter intentionally does not activate paid services or send real leads.

Sources: [Astro scripts](https://docs.astro.build/en/guides/client-side-scripts/), [collections](https://docs.astro.build/en/guides/content-collections/), [Metrica CSP](https://yandex.ru/support/metrica/ru/code/install-counter-csp).


The home page deliberately has no palette, typographic style or composition. Replace it after reference research and composition selection and configure indexing for the actual site. Icon.astro and motion-demo.ts are optional technical modules. The prior visual sample is preserved only in examples/csp-regression.astro.txt: for isolated testing copy it to temporary src/pages/__regression.astro, check the built route under CSP, then remove that temporary route and rebuild before delivery. Never publish the fixture or treat it as design.
