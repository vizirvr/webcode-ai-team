# Credits and licences

## Included in this kit
| Material | Where | Source | Licence |
| --- | --- | --- | --- |
| `frontend-design`, `webapp-testing` skills (unchanged) | `.claude/skills/` | [anthropics/skills](https://github.com/anthropics/skills) @ `dbd4588f` | Apache-2.0, `LICENSE.txt` in each skill folder |
| `astro-best-practices` skill (unchanged) | `.claude/skills/` | [Incluud / astro-agent-skills](https://github.com/incluud/astro-agent-skills) | MIT, `licenses/astro-agent-skills-LICENSE.txt` |
| `accessibility`, `nextjs-turbopack`, `postgres-patterns`, `database-migrations`, `motion-foundations`, `motion-patterns` skills (unchanged) | `.claude/skills/` | [affaan-m / ECC](https://github.com/affaan-m/ECC) and contributors; motion skills name the author `jeff` | MIT, `licenses/ECC-LICENSE.txt` |
| `react-performance` skill (unchanged) | `.claude/skills/` | ECC, based on [Vercel Labs agent-skills](https://github.com/vercel-labs/agent-skills) react-best-practices (credits [shuding](https://github.com/shuding)) | MIT, `licenses/Vercel-LICENSE.txt` |
| `drizzle-orm-patterns` skill (unchanged) | `.claude/skills/` | [Giuseppe Trisciuoglio / developer-kit](https://github.com/giuseppe-trisciuoglio/developer-kit) | MIT, `licenses/developer-kit-LICENSE.txt` |
| Google Fonts metadata (`google-fonts.csv`) | `third-party/data/` | [nextlevelbuilder / ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill), derived from [google/fonts](https://github.com/google/fonts) METADATA | MIT, `licenses/ui-ux-pro-max-LICENSE.txt` |
| Stack templates, reviewers' checklists (condensed into the agents) | `stacks/`, `.claude/agents/` | Original WebCode-AI-Team material (Vsevolod; earlier versions written with OpenAI Codex) | — |

## Ideas borrowed, no files copied
- [pbakaus / impeccable](https://github.com/pbakaus/impeccable) (Apache-2.0): critique, audit and polish vocabulary for the design critic; install it separately with `npx impeccable install`.
- [wshobson / agents](https://github.com/wshobson/agents) (MIT): `avoid-ai-writing` (basis of `content-writing`), `brand-landingpage` interview structure (basis of the brief's personality block), `ui-design` accessibility expert (basis of `a11y-perf-auditor`).
- [VoltAgent / awesome-design-md](https://github.com/voltagent/awesome-design-md) (MIT): DESIGN.md token sections.
- [VoltAgent / awesome-claude-code-subagents](https://github.com/VoltAgent/awesome-claude-code-subagents) (MIT): subagent file conventions.
- [Leonxlnx / taste-skill](https://github.com/Leonxlnx/taste-skill) (MIT): "equal edges", row-line and split-pair ideas in `rules/alignment.md` and the alignment checks of `tools/lib/layout.mjs`.
- [INSANE0777 / Awwwards-mcp](https://github.com/INSANE0777/Awwwards-mcp) (MIT): the original research idea; still usable as an optional discovery source.
- Russian infostyle principles: M. Ilyakhov, «Пиши, сокращай».

## Fonts
Fonts listed in `catalog/fonts-cyrillic.json` are distributed by Google Fonts (mostly SIL OFL). Check each family's licence on its specimen page before shipping.

## Websites and screenshots
Galleries and websites captured with the inspiration tool belong to their authors. Captures in `inspiration/refs/` are for private study, are git-ignored, and must not be published or copied into client sites.

This is not an official release of any credited project.
