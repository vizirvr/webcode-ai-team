# TypeScript (builders and reviewers)

- `strict` mode; no `any` (use `unknown` + narrowing); no non-null `!` without a comment explaining why it is safe.
- Validate every external input at the boundary with zod (forms, route handlers, Server Actions, env vars, webhooks).
- Prefer small pure functions; immutable updates; early returns over deep nesting.
- Name things by what they mean to the visitor or business, not by implementation.
- Errors: return typed results for expected failures; throw only for bugs; never swallow errors silently.
- No unused exports, dead code or demo routes in `output/`.
- Dependencies: add one only with a reason written in review.md; pin through the lockfile.
- Tests cover real scenarios (form success/failure, authorization denial, money calculations), not coverage numbers.
