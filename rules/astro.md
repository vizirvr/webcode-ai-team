# Astro stack

- Static output by default; `.astro` components with scoped styles and `tokens.css` custom properties.
- No database, ORM, auth server or server adapter. Forms post to an agreed endpoint or to `stacks/astro/lead-gateway`; never fake success.
- Small native scripts before islands. React only for a justified island, written down in review.md.
- Text, navigation and links work without JavaScript. Images through `astro:assets` with dimensions.
- Scripts are compiled modules (no `is:inline` application code) so the CSP `script-src 'self'` works.
- Content collections for repeated content (blog, cases). Real canonical origin (`SITE_URL`), sitemap, robots.
- Checks: `astro check`, lint, tests, production build, `npm run smoke:csp`, screenshots, keyboard pass.
- If the brief grows into accounts, payments or request-time data, stop and propose the Next stack.
