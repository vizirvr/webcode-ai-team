# Inspiration library

Art directors build their visual experience here with `node tools/inspire/cli.mjs` (see the `reference-hunt` skill).

- `sources.json`: galleries to browse, with the tags they're good for. Add galleries here.
- `refs/<site-id>/`: one folder per captured site, with `meta.json` (measured fonts, colours, header, tech; tags; ratings with what to take and avoid; which projects used it), desktop frames from the top to the footer, and mobile frames.
- `sessions/`: browse sessions (numbered tile screenshots + candidates.json). Safe to delete.
- `sheets/`: contact sheets. Safe to delete.

The library grows with every project: `search --min-score 4 --unused 3` finds strong references that weren't used recently. Captures are for private study only. Never publish them or copy their content into a site. `refs/`, `sessions/` and `sheets/` are git-ignored.
