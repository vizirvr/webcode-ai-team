#!/usr/bin/env node
// Phase 2: rolls 3 design seeds that are far from each other and from recently shipped sites.
//   node tools/roll-direction.mjs <project-slug> [--count 3] [--seed 1234] [--recent 10]
// Reads  projects/<slug>/brief.md (the ```json design block), catalog/*.json, registry/sites.jsonl
// Writes projects/<slug>/design/seeds.json
import path from 'node:path';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { makePalette } from './lib/color.mjs';
import { parseArgs, normalizeFamily } from './lib/browser.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { positional, flags } = parseArgs(process.argv.slice(2));
const slug = positional[0];
if (!slug) {
  console.error('usage: node tools/roll-direction.mjs <project-slug> [--count 3] [--seed N] [--recent 10]');
  process.exit(1);
}
const projectDir = path.join(KIT, 'projects', slug);
const briefFile = path.join(projectDir, 'brief.md');
if (!existsSync(briefFile)) {
  console.error(`missing ${path.relative(KIT, briefFile)} — run phase 0 (brief-analyst) first`);
  process.exit(1);
}

// ---------- randomness: crypto by default, reproducible with --seed ----------
let rand;
let rngSeed = null;
if (flags.seed !== undefined) {
  rngSeed = Number(flags.seed) >>> 0;
  let a = rngSeed;
  rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
} else rand = () => randomInt(0, 2 ** 32) / 2 ** 32;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const weighted = (items) => {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let x = rand() * total;
  for (const [item, w] of items) {
    if ((x -= w) <= 0) return item;
  }
  return items.at(-1)[0];
};

// ---------- inputs ----------
const briefText = await readFile(briefFile, 'utf8');
const block = [...briefText.matchAll(/```json\s*([\s\S]*?)```/g)].map((m) => m[1]).find((t) => t.includes('boldness'));
if (!block) {
  console.error('brief.md has no ```json design block with "boldness" — see .claude/agents/brief-analyst.md');
  process.exit(1);
}
const brief = JSON.parse(block);
const boldness = Math.min(5, Math.max(1, Number(brief.boldness ?? 3)));
const tags = [...(brief.industry || []), ...(brief.mood || [])].map((t) => String(t).toLowerCase());

const { axes, signatureHints } = JSON.parse(await readFile(path.join(KIT, 'catalog', 'axes.json'), 'utf8'));
const { directions } = JSON.parse(await readFile(path.join(KIT, 'catalog', 'directions.json'), 'utf8'));
const fonts = JSON.parse(await readFile(path.join(KIT, 'catalog', 'fonts-cyrillic.json'), 'utf8'));

const recentCount = Number(flags.recent || 10);
const registryFile = path.join(KIT, 'registry', 'sites.jsonl');
const recent = existsSync(registryFile)
  ? (await readFile(registryFile, 'utf8')).split('\n').filter(Boolean).map((l) => JSON.parse(l)).slice(-recentCount)
  : [];
const recentFonts = new Set(
  recent.slice(-5).flatMap((r) => [r.fonts?.display, r.fonts?.body, ...(r.seedFonts || [])]).filter(Boolean).map(normalizeFamily),
);

// ---------- one candidate ----------
const allowed = (axis, value) => (axes[axis][value]?.bold ?? 1) <= boldness + 1;
const avoid = brief.avoidValues || {};

function rollAxis(axis, preset) {
  const values = Object.keys(axes[axis]).filter((v) => !(avoid[axis] || []).includes(v));
  if (preset !== undefined) {
    const options = [].concat(preset).filter((v) => values.includes(v));
    const ok = options.filter((v) => allowed(axis, v));
    if (ok.length) return pick(ok);
    if (options.length) return pick(options);
  }
  const ok = values.filter((v) => allowed(axis, v));
  // Lean towards the brief's boldness: values near it weigh more.
  return weighted(ok.map((v) => [v, 1 + (Math.abs(axes[axis][v].bold - boldness) <= 1 ? 1.5 : 0)]));
}

const takenFonts = new Set();
function rollTypography(voice) {
  if (brief.fixedFonts?.length) return { fixed: brief.fixedFonts, note: 'brand fonts are fixed by the brief' };
  const pool = fonts.voices;
  const blocked = (f) => recentFonts.has(f.family) || takenFonts.has(f.family);
  const fresh = (list) => (list.filter((f) => !blocked(f)).length ? list.filter((f) => !blocked(f)) : list);
  const display = pick(fresh(pool[voice]));
  let body;
  if (display.body && rand() < 0.35) body = display;
  else {
    const bodyVoice = pick(fonts.pairWith[voice] || ['grotesk']);
    const candidates = fresh(pool[bodyVoice].filter((f) => f.body && f.family !== display.family));
    body = pick(candidates.length ? candidates : pool.grotesk.filter((f) => f.body));
  }
  takenFonts.add(display.family);
  takenFonts.add(body.family);
  const slim = (f) => ({ family: f.family, voice: f.voice, weights: f.weights, italic: f.italic, variable: f.variable, fontsource: f.fontsource, specimen: f.specimen });
  return { display: slim(display), body: slim(body), sameFamily: display.family === body.family };
}

function candidate() {
  const eligible = directions.filter((d) => d.bold <= boldness + 1 && !d.badFor.some((t) => tags.includes(t)));
  const direction = weighted((eligible.length ? eligible : directions).map((d) => [d, d.goodFor.some((t) => tags.includes(t)) ? 3 : 1]));
  const values = {};
  for (const axis of Object.keys(axes)) values[axis] = rollAxis(axis, direction.preset[axis]);
  if (brief.theme) values.theme = brief.theme;
  if (brief.mustHaveHero) values.hero = brief.mustHaveHero;
  const darkAllowed = brief.theme !== 'light' && !(avoid.theme || []).includes('dark');
  if (values.paletteStrategy === 'deep-dark') {
    if (darkAllowed) values.theme = 'dark';
    else values.paletteStrategy = 'mono-accent';
  }
  // Overrides above must still respect what the client rejected.
  for (const [axis, rejected] of Object.entries(avoid)) {
    if (axis === 'theme' && brief.theme) continue;
    if ((rejected || []).includes(values[axis])) values[axis] = rollAxis(axis, undefined);
  }
  return { direction, axes: values };
}

const AXIS_KEYS = Object.keys(axes);
function distance(a, b) {
  let d = 0;
  for (const k of AXIS_KEYS) if (a.axes[k] !== b.axes?.[k]) d += 1;
  if ((a.direction.id ?? a.direction) !== (b.direction?.id ?? b.direction)) d += 1;
  return d;
}

// ---------- choose the most distant set ----------
const count = Math.max(1, Number(flags.count || 3));
const pool = Array.from({ length: 600 }, candidate);
const minTo = (c, set) => (set.length ? Math.min(...set.map((s) => distance(c, s))) : AXIS_KEYS.length + 1);
const chosen = [];
while (chosen.length < count) {
  let best = null;
  let bestScore = -1;
  for (const c of pool) {
    if (chosen.some((s) => s.direction.id === c.direction.id)) continue;
    // Far enough apart (distance counts up to 7 axes), then prefer directions that fit the brief.
    const fit = c.direction.goodFor.some((t) => tags.includes(t)) ? 2.5 : 0;
    const score = Math.min(minTo(c, chosen), 7) * 2 + Math.min(minTo(c, recent), 7) + fit + rand() * 1.5;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  if (!best) break;
  chosen.push(best);
}

// Words that match the galleries' good_for tags in inspiration/sources.json.
const GALLERY_TAGS = {
  archetype: { 'editorial-longread': ['editorial'], 'magazine-cover': ['editorial'], 'catalogue-grid': ['product'], 'tool-first': ['ux', 'product'], 'index-list': ['typographic', 'minimal'], 'case-led': ['agency', 'portfolio'], 'product-stage': ['product', '3d'], 'poster': ['expressive', 'typographic'], 'manifesto': ['typographic', 'expressive'], 'horizontal-gallery': ['portfolio', 'motion'], 'story-scroll': ['motion'], 'directory': ['corporate'], 'bento-board': ['product', 'saas'] },
  typeVoice: { 'serif-display': ['serif', 'typographic', 'luxury'], 'serif-text': ['serif', 'editorial'], condensed: ['typographic', 'expressive'], wide: ['typographic', 'expressive'], mono: ['typographic', 'experimental'], techno: ['experimental'], 'script-accent': ['typographic'] },
  density: { airy: ['minimal', 'calm'], dense: ['editorial'] },
  imagery: { '3d-render': ['3d'], illustration: ['illustration'], typographic: ['typographic'], 'black-white': ['minimal'] },
  motion: { 'scroll-linked': ['motion'], 'kinetic-type': ['motion', 'typographic'], 'orchestrated-load': ['motion'] },
  grid: { overlapping: ['experimental'], 'strict-modular': ['minimal'] },
};
const galleryVocab = new Set(
  existsSync(path.join(KIT, 'inspiration', 'sources.json'))
    ? JSON.parse(await readFile(path.join(KIT, 'inspiration', 'sources.json'), 'utf8')).sources.flatMap((x) => x.good_for)
    : [],
);
function searchTags(c) {
  const out = new Set();
  for (const [axis, map] of Object.entries(GALLERY_TAGS)) for (const t of map[c.axes[axis]] || []) out.add(t);
  if (c.direction.bold >= 4) out.add('expressive');
  for (const t of c.direction.goodFor) out.add(t);
  return [...out].filter((t) => galleryVocab.has(t));
}

const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
const seeds = chosen.map((c, i) => {
  const typography = rollTypography(c.axes.typeVoice);
  return {
    letter: letters[i],
    direction: { id: c.direction.id, name: c.direction.name },
    axes: c.axes,
    typography,
    palette: brief.fixedColors?.length
      ? { fixed: brief.fixedColors, note: 'brand colours are fixed by the brief; build the rest of the palette around them', suggestion: makePalette(c.axes.paletteStrategy, c.axes.theme, rand) }
      : makePalette(c.axes.paletteStrategy, c.axes.theme, rand),
    signatureHints: [pick(signatureHints), pick(signatureHints)].filter((v, k, a) => a.indexOf(v) === k),
    searchTags: searchTags(c),
    distance: { toOtherSeeds: minTo(c, chosen.filter((s) => s !== c)), toRecentSites: recent.length ? minTo(c, recent) : null },
  };
});

const out = {
  createdAt: new Date().toISOString(),
  rngSeed,
  boldness,
  tags,
  recentSitesCompared: recent.length,
  seeds,
};
await mkdir(path.join(projectDir, 'design'), { recursive: true });
const outFile = path.join(projectDir, 'design', 'seeds.json');
await writeFile(outFile, JSON.stringify(out, null, 2) + '\n', 'utf8');

console.log(`${path.relative(KIT, outFile).replace(/\\/g, '/')}  (boldness ${boldness}, compared with ${recent.length} recent sites)`);
for (const s of seeds) {
  const t = s.typography.fixed ? `fixed: ${s.typography.fixed.join(', ')}` : `${s.typography.display.family} / ${s.typography.body.family}`;
  console.log(`\n${s.letter}  ${s.direction.name}`);
  console.log(`   ${s.axes.archetype} · hero ${s.axes.hero} · nav ${s.axes.nav} · grid ${s.axes.grid} · ${s.axes.density}`);
  console.log(`   type ${s.axes.typeVoice}: ${t}`);
  console.log(`   colour ${s.axes.paletteStrategy} on ${s.axes.theme}: ${s.palette.fixed ? 'fixed' : `${s.palette.bg.hex} ink ${s.palette.ink.hex} accent ${s.palette.accent.hex}`}`);
  console.log(`   shape ${s.axes.shape} · imagery ${s.axes.imagery} · motion ${s.axes.motion}`);
  console.log(`   distance: ${s.distance.toOtherSeeds} axes from the other seeds${s.distance.toRecentSites !== null ? `, ${s.distance.toRecentSites} from recent sites` : ''}`);
}
