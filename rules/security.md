# Security (Next backend, reviewers)

- Map every entry point: public, authenticated, admin. Each one validates input, authenticates, authorizes, then acts.
- Resource ownership is checked on the server for every read and write of private data.
- Idempotency keys for orders and payments; a retried request never creates a second charge or order.
- Webhooks: verify by the provider's documented method, re-fetch state through the provider API, match amount, currency and order before changing state, process duplicates atomically.
- A browser return URL never marks anything paid.
- Rate-limit sign-in, forms and webhooks at the proxy or in code.
- Secrets in env vars on the server only; never `NEXT_PUBLIC_*`; never logged.
- CSP with nonces for Next scripts; do not copy the Astro static CSP.
- Errors shown to users are generic; details go to server logs without personal data.
