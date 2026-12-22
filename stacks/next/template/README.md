Acceptance scope: follow the new-site skill (.claude/skills/new-site); external access, unavailable platform/tools and owner/legal confirmation are non-blocking follow-up checks. Keep all available local checks and fix defects.

# Next / Auth.js / Drizzle starter modules

Copy source, configuration, lockfile and needed tests into output/. Leave README and examples in stacks/; they are not part of the website. `npm ci`; run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. The lockfile records tested dependencies. Auth.js uses next-auth **5.0.0-beta.32** deliberately; this is a beta API, not next-auth v4. Do not replace it with `latest` without adapting the integration. Framework versions are pinned; refresh dependencies deliberately and rerun review before a production project.

## Authentication

`src/auth.ts`, `src/app/api/auth/[...nextauth]/route.ts` and auth tables implement Auth.js with database sessions and the Drizzle adapter. GitHub OAuth is an executable example provider, not a requirement for Russian customers. Replace it with the agreed supported provider, set AUTH_SECRET and provider secrets outside source control and register the exact callback URL `/api/auth/callback/github` (or chosen provider ID). Configure trusted host/proxy behavior for the actual deployment; never blindly trust arbitrary incoming Host headers. Test sign-in, sign-out, expiry, revoked sessions and account-linking rules. Never enable dangerous email account linking to bypass an integration issue. Password recovery/MFA/registration forms are not silently included.

## PostgreSQL and Server Actions

`src/db/schema.ts` defines users, OAuth accounts, sessions, verification tokens, products, orders, order_items and payments with actual constraints. All prices use integer kopecks and RUB; order items snapshot names/prices. `src/db/index.ts` is server-only and uses a bounded pg pool. Set DATABASE_URL for the intended environment; SSL/certificates and pool sizing are deployment decisions.

`src/app/actions/orders.ts` validates unknown input, derives the current user from auth(), reads active product prices on the server, stores an idempotency key per user, and creates order/items in one transaction. Reading an order checks ownership on the server. Do not pass userId, roles, totals or prices from client input as authority. Product editing/admin roles, stock reservation, shipping, discounts and multi-tenancy are extensions to implement only when selected in INFO.

An initial SQL migration and Drizzle metadata are included. For a new empty DB, review SQL then apply `db:migrate` with environment loaded explicitly. For an existing DB, baseline/adapt the migration; never run initial table creation blindly. `db:generate` updates migrations from schema. Do not use push/reset on production. Test both fresh deployment and upgrade of existing data.

`npm run test:integration` requires an EMPTY disposable PostgreSQL database whose name ends in `_test`, via TEST_DATABASE_URL. It refuses non-test names/existing tables and leaves the test DB for inspection; it does not delete real databases. It tests migrations, uniqueness, checks, rollback and session records. It does not replace HTTP authorization, OAuth sandbox or concurrent checkout tests in a real deployment.

## Payments: YooKassa and T-Bank

Files: `src/lib/payments/`, `src/app/actions/payments.ts`, `src/app/api/payments/`. Select PAYMENT_PROVIDER. The action verifies ownership and server-owned amount, stores a durable payment/idempotency record, then returns a hosted payment URL. Card details never enter this application. Callback handlers re-fetch payment state using server credentials and match provider ID, order ID, amount and currency before an atomic state change. T-Bank also validates its token; YooKassa does not invent a webhook signature. Restrict/limit notification traffic at the proxy as documented by the provider. A browser return URL does not mark an order paid.

YooKassa retries reuse the same persisted key; after 23 hours uncertain creation requires reconciliation rather than risking a new charge. T-Bank Init has no equivalent key in this adapter: an uncertain/repeated initialization without a stored URL is blocked for reconciliation. Configure notifications in the merchant dashboard. Handle callbacks arriving before provider ID storage by retrying/reconciliation. A repeated paid event cannot re-run fulfillment; attach fulfillment through a durable order-ID-keyed outbox, not an email inside the DB transaction.

Receipt handling is fail-closed: default PAYMENT_RECEIPT_MODE=unconfigured. `provider` builds a receipt from server order snapshots and authenticated email; configure YOOKASSA_VAT_CODE or TBANK_TAXATION/TBANK_TAX as confirmed by the merchant. The supplied receipt mapper is for ordinary goods with full payment and one chosen tax treatment; marked goods, services, prepayments, agents, split taxes and shipping need the correct per-line extension. `not-required` is allowed only when explicitly confirmed for that business, not as a shortcut around an error. No fiscal requirement is inferred from this code.

Refunds, chargebacks, recurring payments, inventory and fulfillment are not implemented by this starter. If required by INFO, implement their state transitions, idempotency, receipts and tests before PASS. Add alerting/reconciliation for uncertain payments and provider outages. Never retry writes with a newly generated key after an ambiguous response.

## Release checks

Set APP_ORIGIN, register provider callbacks, replace sample UI/copy and establish Next-specific CSP (nonce/hash handling for framework scripts; do not copy the Astro script-src self rule). Verify cookies, CSRF behavior, role/ownership denials, paid/cancelled/duplicate/wrong-amount events, database restore and deployment migration order. Live credentials are absent; unit-test mocks are not live certification. Keep technical evidence in the kit's reports folder.

Sources: [Auth.js](https://authjs.dev/getting-started/installation), [Drizzle adapter](https://authjs.dev/getting-started/adapters/drizzle), [Next security](https://nextjs.org/docs/app/guides/data-security), [YooKassa](https://yookassa.ru/developers/using-api/webhooks), [receipts](https://yookassa.ru/developers/payment-acceptance/receipts/54fz/yoomoney/parameters-values), [T-Bank token](https://developer.tbank.ru/eacq/intro/developer/token), [T-Bank notifications](https://developer.tbank.ru/eacq/intro/developer/notification).
