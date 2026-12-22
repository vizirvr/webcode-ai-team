# Registry of shipped sites

`sites.jsonl` gets one line per released site, written by `node tools/fingerprint.mjs <slug> --url <url> --append` in phase 9. It records the direction, axes, measured fonts and colours, section headings and a screenshot path.

The roll script avoids the last 10 entries' axes and the last 5 entries' fonts; art directors and the design critic compare against it. Never edit other projects' lines. Delete a line only if that site was never shipped.
