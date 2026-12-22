---
name: reference-hunt
description: How an art director finds, captures, compares, rates and selects real website references with the kit's inspiration tool (tools/inspire/cli.mjs) before designing. Use in phase 3 before writing DESIGN.md, or whenever you need visual references for a direction.
---

# Reference hunt

Designers build on visual experience. You get yours here: browse real galleries, look at real sites from top to footer, judge them, and keep the best. Every capture goes into the shared library (`inspiration/refs/`), so the kit's eye gets better with each project.

The tool: `node tools/inspire/cli.mjs <command>` (run from the kit root; `help` lists everything). It needs Playwright once: `cd tools && npm install && npm run setup`.

## 1. Know what you are looking for (2 minutes)
Read your seed in `design/seeds.json` (its `searchTags` are words the galleries understand) and the brief's audience. Write three search intentions in your notes, e.g. "editorial grids with huge numerals", "dark industrial with real equipment photos", "calm clinic with booking in the first screen". **Look outside the client's industry**: navigation from a museum or photo rhythm from fashion can serve a car workshop.

## 2. Start from the library
`search --tag <one searchTag> --min-score 4 --unused 3 --project <slug>` lists strong references that other projects found and that the last 3 other projects didn't use. Reuse is fine. Copying the last site's references is not.

## 3. Browse galleries
`sources --tags <searchTags>` ranks galleries for your seed. Pick **at least two different galleries**, and always add `--label <your letter>`:
```
node tools/inspire/cli.mjs browse siteinspire --screens 6 --label A
node tools/inspire/cli.mjs browse awwwards --category architecture --screens 6 --label A
```
Each browse creates a session and prints its name, the tile screenshots (with **yellow numbers drawn on every card**) and the candidate list. Read the tile images. Pick 3–6 cards per session that relate to your intentions, by number. Ads are marked `[probably an ad]`; skip them.
If a gallery blocks the browser or rate-limits (HTTP 403/429), use another gallery. The Awwwards MCP's `search_sites`, if this session has it, is another discovery source: pass the site URLs it returns to `capture`.

## 4. Capture
One capture per session, with that session's name:
```
node tools/inspire/cli.mjs capture 3 7 12 --session <session name from browse> --tags <searchTags>
```
Use plain numbers: `#` starts a comment in bash. Numbers always need `--session`, because three art directors browse at the same time. Urls work too. Each site gets desktop frames from the top to the footer, mobile frames, and measured signals: the real display and body fonts, the main colours, header behaviour, and the tech (WebGL, GSAP, Lenis…). About 30–60 s per site, two at a time. Blocked sites are skipped, not saved.

## 5. Compare and judge
`sheet <ids…>` (or `sheet --session <name>`) renders contact sheets of 6 references each. Read every sheet image. For the 3–5 strongest, open their full frames (`show <id>` gives the file paths) and look at the middle and the footer, not only the hero.

Rate each one you looked at, honestly. A 2 is useful too: it records what not to do.
```
node tools/inspire/cli.mjs rate studio-x.com --score 4 --project <slug> --direction A \
  --take "index list of services that opens a photo on hover" \
  --avoid "grey 12px body text" --notes "nav sits inside the hero as content"
```
`--take` is a **principle you will transform**, never "copy this section". Scores: 5 = could teach a class; 4 = a clear principle for this seed; 3 = one detail; 1–2 = an anti-example.

## 6. Pin the moodboard
`board <slug> <A|B|C> <id> <id> <id> …` with 3–6 references. It writes `design/<X>/refs/moodboard.html`, `moodboard.png` and `refs.json`, and marks them as used by this project.

## 7. Transfer, don't copy
In DESIGN.md, write one line per reference: *principle seen → how it changes for this brief*. Example: "lpas.com: photography bands at full width between short text → our workshop photos as full-width bands between price blocks, black-white to fit the blueprint seed."
Never take code, copy, images, logos, or a recognisable layout as a whole. Two references must not dominate. The final page should not look like any one of them.

## Time box
About 15 minutes of tool time: 2 galleries, 8–12 captures, 1–2 contact sheets, 3–6 on the board. Stop when you can name the principles; more references do not make a better design.
