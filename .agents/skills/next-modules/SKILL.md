---
name: next-modules
description: What the Next.js + Drizzle starter in stacks/next contains (Auth.js with database sessions, Drizzle schema and migrations, idempotent orders, YooKassa and T-Bank payments with fail-closed receipts, webhooks, integration tests) and how to enable, adapt or remove each part. Use in phases 5-6 for Next sites.
---

# Next starter modules

The starter is `stacks/next/template/`, copied into `projects/<slug>/output/` in phase 5. Full details: `stacks/next/template/README.md`. Versions are pinned in the lockfile (Next 16.4, React 19.3, next-auth 5.0.0-beta.32, drizzle-orm 0.45). Check the official docs for these exact versions before version-sensitive work.

| Module | Files | Use when | Otherwise |
| --- | --- | --- | --- |
| Auth.js | `src/auth.ts`, `src/app/api/auth/[...nextauth]/route.ts`, auth tables in `src/db/schema.ts` | Visitors need accounts. GitHub is only an example provider: replace it with the agreed one (e.g. Yandex ID or VK ID; verify current Auth.js provider support first) | Remove the files, the tables and the dependency |
| Database | `src/db/index.ts` (server-only, bounded pool), `src/db/schema.ts`, `drizzle/` migrations, `drizzle.config.ts` | Always for this stack | — |
| Catalogue + orders | `products`, `orders`, `order_items` tables; `src/app/actions/orders.ts`; `src/lib/order-input.ts` | Visitors order products. Prices are read on the server; idempotency key per user; one transaction | Remove the tables, the actions and the migration lines (generate a fresh initial migration) |
| Payments | `src/lib/payments/`, `src/app/actions/payments.ts`, `src/app/api/payments/{yookassa,tbank}/route.ts`, `payments` table | Online payment is required and the provider is contracted. Callbacks re-fetch and match amount, currency and order | Remove the whole set |
| Receipts (54-FZ) | `src/lib/payments/receipt.ts`, `PAYMENT_RECEIPT_MODE` | The merchant confirms tax settings. Default `unconfigured` fails closed | Keep `unconfigured` only if payments are off |
| Tests | `tests/payment.test.ts`, `tests/database.integration.ts` (needs an EMPTY database whose name ends in `_test`) | Always run the ones that apply | Delete tests of removed modules |

Not included (build only if the brief requires it, with tests): refunds, recurring payments, stock reservation, delivery, discounts, admin roles, password sign-in, multi-tenancy.

Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:integration` (disposable DB), `npm run build`. Never run `db:migrate` against a database you did not create for the test.
