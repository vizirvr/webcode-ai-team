Acceptance scope: follow the new-site skill (.claude/skills/new-site); external access, unavailable platform/tools and owner/legal confirmation are non-blocking follow-up checks. Keep all available local checks and fix defects.

# Optional server-side lead gateway

Copy source, configuration, lockfile and needed tests into `output/services/lead-gateway/` only if lead delivery is selected. Leave this README in templates. The Astro site remains static. Run this Node 22.13+ service separately, bound to localhost behind your HTTPS reverse proxy. No API token belongs in Astro public variables.

1. Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` in the service folder. Load environment variables with your process manager or Node's `--env-file` support; `.env` is not read automatically by the compiled server. Start with `node --env-file=.env dist/server.js` for local setup.
2. Choose ONE primary LEAD_PROVIDER: telegram, amocrm or bitrix24. Configure its server-only keys and PUBLIC_ORIGIN. Point the site's same-origin `/api/leads` to this service (Nginx fragment in the Astro starter). Keep direct external access closed. If TRUST_LOCAL_PROXY=true, the local proxy must replace X-Forwarded-For with the real client IP; otherwise leave it false.
3. Telegram: create a bot, supply token/chat ID and let the bot access that chat. The adapter uses sendMessage with plain text, checks both HTTP and API `ok`, and does not interpret user text as HTML.
4. amoCRM: supply the account origin and a valid bearer token, create a lead/contact via `/api/v4/leads/complex`, then append a common note for the message. Use an approved long-lived token where available or implement secure refresh-token rotation for the account's OAuth flow. An expired token moves the job to needs_attention. Custom fields, pipeline and responsible manager are account-specific mapping extensions.
5. Bitrix24: supply the incoming webhook URL with permission for crm.lead.add. HTTP 200 with an API error is a failure. If the account uses simplified CRM without leads, select a deal/contact mapping deliberately; do not pretend crm.lead.add works there.

## Delivery contract and operation

POST JSON includes requestId (UUID), name, phone, message, consent=true and website=''. The service validates origin/type/size/fields, applies a per-process rate limit and saves to SQLite before returning 202 accepted. A repeated ID with the same payload does not create a second job; changed payload with that ID gets 409. This is durable acceptance, not proof of CRM delivery.

Single process / single worker / persistent DATA_DIR is the supported mode. Jobs progress pending → processing → delivered or needs_attention. On restart, interrupted processing becomes needs_attention because the provider may already have accepted the request. The service never blindly repeats an uncertain external write. An operator must inspect the provider using the request UUID before an intentional retry; restarting alone does not retry those jobs. Add monitoring/alerts for needs_attention, a retention/deletion policy, disk capacity monitoring and restricted/backup-protected storage before release. Data contains personal information; do not put DATA_DIR under the static web root or log payloads/tokens.

This starter has one primary destination. If both CRM and Telegram are needed, add a durable per-destination outbox: CRM success must not be undone or duplicated when Telegram fails. Do not wrap two side effects in an undifferentiated Promise.all retry. For multiple instances, migrate the queue/rate limit to a shared service. Add CAPTCHA or stronger anti-abuse measures when the threat/traffic requires it.

Tests use mocked provider responses and never send real messages. Final live readiness requires a sandbox/test lead received in the selected account, error/restart/idempotency checks and operational ownership. Sources: [amoCRM leads](https://www.amocrm.ru/developers/content/crm_platform/leads-api), [Bitrix leads](https://apidocs.bitrix24.ru/api-reference/crm/leads/crm-lead-add.html), [Telegram API](https://core.telegram.org/bots/api#sendmessage).
