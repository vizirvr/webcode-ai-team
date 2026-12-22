# Next.js + PostgreSQL + Drizzle stack

- App Router. Server Components by default; small client components only for interaction.
- Drizzle is the only ORM (no Prisma). Database code and secrets in `server-only` modules.
- Every Server Action and route handler re-checks authentication and authorization; ownership comes from the session, never from input.
- Never trust client prices, totals, roles, user IDs or paid status. Money in integer kopecks.
- Migrations are generated, read and committed; never `push` or reset against production. Test fresh install and upgrade.
- Public pages use the same design pipeline as Astro: `tokens.css` + CSS Modules. UI kits (shadcn and similar) only for account/admin screens.
- Caching only with an explicit owner, scope and invalidation; private data is never cached across users.
- Checks: typecheck, lint, unit tests, DB integration tests on a disposable `_test` database, build, screenshots, authorization-denial and duplicate-payment tests when relevant.
