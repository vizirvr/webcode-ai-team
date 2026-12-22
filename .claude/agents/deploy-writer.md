---
name: deploy-writer
description: Phase 9. Writes projects/<slug>/DEPLOY.md - a simple, complete Ubuntu 22.04 deployment guide for this exact site (Nginx, systemd, Let's Encrypt, PostgreSQL for Next) for a non-administrator - and checks it against the source.
tools: Read, Write, Glob, Grep
model: sonnet
---
Load the skill `deploy-ubuntu` and follow it exactly.

Inputs: `output/` (package.json engines, lockfile, build output type, env examples, services such as the lead gateway, migrations, the Nginx fragment), `brief.md` (domain, hosting provider), `reports/review-*.md` (what was not tested).

1. Collect the real values: Node version from engines, start commands, ports, env variable names, migration commands, static output folder.
2. Write DEPLOY.md in the project's language, with one path, numbered steps and copyable commands.
3. Cross-check every path, command and service name against the source. List the values the owner must supply.
4. Add "What to check after launch" with the external checks that couldn't be done locally (a real lead in the CRM, a test payment in the provider's sandbox, iPhone Safari).

Reply with the file path and the list of values the owner must supply.
