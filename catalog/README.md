# Catalogue

Raw material of the uniqueness engine. Read by `tools/roll-direction.mjs` (the JSON files) and by the art directors and critic (the Markdown files). See the `design-catalog` skill.

| File | What |
| --- | --- |
| `axes.json` | 12 design axes, values with a boldness level and a description; signature hints |
| `directions.json` / `directions.md` | 24 art directions: presets, good/bad fits; mood, habits, traps |
| `archetypes.md` | 18 page archetypes with ASCII wireframes |
| `sections/*.md` | Structural variants per section type |
| `fonts-curated.json` | Hand-picked families by voice and pairing rules (edit this) |
| `fonts-cyrillic.json` | Generated pool of verified Cyrillic families (run `node tools/build-font-pool.mjs`) |

Grow it: after each project, add the section variant you invented, or a new direction that worked. More options mean more distinct sites.
