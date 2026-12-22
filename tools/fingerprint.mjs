#!/usr/bin/env node
// Phase 9: records what the shipped site looks like and how close it is to earlier sites.
//   node tools/fingerprint.mjs <project-slug> --url <running site url> [--append]
// Reads  projects/<slug>/brief.md, design/seeds.json, design/chosen.json, registry/sites.jsonl
// Prints the fingerprint and the 3 nearest earlier sites; --append adds it to the registry.
import path from 'node:path';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch, newPage, open, toUrl, extractSignals, captureSegments, scrollToTop, parseArgs, normalizeFamily, VIEWPORTS } from './lib/browser.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { positional, flags } = parseArgs(process.argv.slice(2));
const slug = positional[0];
if (!slug || !flags.url) {
  console.error('usage: node tools/fingerprint.mjs <project-slug> --url http://localhost:4321 [--append]');
  process.exit(1);
}
const projectDir = path.join(KIT, 'projects', slug);
const readJson = async (f, fallback = null) => (existsSync(f) ? JSON.parse(await readFile(f, 'utf8')) : fallback);

const seeds = await readJson(path.join(projectDir, 'design', 'seeds.json'), { seeds: [] });
const chosen = await readJson(path.join(projectDir, 'design', 'chosen.json'), {});
const seed = seeds.seeds.find((s) => s.letter === chosen.letter) || null;
let brief = {};
if (existsSync(path.join(projectDir, 'brief.md'))) {
  const text = await readFile(path.join(projectDir, 'brief.md'), 'utf8');
  const block = [...text.matchAll(/```json\s*([\s\S]*?)```/g)].map((m) => m[1]).find((t) => t.includes('boldness'));
  if (block) brief = JSON.parse(block);
}

const browser = await launch();
let signals;
let sections;
const shotDir = path.join(projectDir, 'reports', 'fingerprint');
try {
  const page = await newPage(browser, VIEWPORTS.desktop);
  await open(page, toUrl(String(flags.url)));
  await captureSegments(page, shotDir, 'home', { segments: 1, type: 'png' });
  await scrollToTop(page);
  signals = await extractSignals(page);
  sections = await page.evaluate(() =>
    [...document.querySelectorAll('main > section, main > div > section, main > *')]
      .map((s) => (s.getAttribute('aria-label') || s.querySelector('h1, h2, h3')?.textContent || s.id || '').trim().replace(/\s+/g, ' ').slice(0, 60))
      .filter(Boolean)
      .slice(0, 20),
  );
} finally {
  await browser.close();
}

const record = {
  date: new Date().toISOString().slice(0, 10),
  slug,
  industry: brief.industry || [],
  direction: seed?.direction?.id || chosen.direction || null,
  axes: { ...(seed?.axes || {}), ...(chosen.axesOverride || {}) },
  fonts: { display: normalizeFamily(signals.type.display?.family) || null, body: normalizeFamily(signals.type.body?.family) || null, loaded: signals.loadedFonts.map(normalizeFamily) },
  seedFonts: [chosen.typography?.display, chosen.typography?.body, seed?.typography?.display?.family, seed?.typography?.body?.family].filter(Boolean).map(normalizeFamily),
  mix: chosen.mix || null,
  colors: signals.colors.backgrounds.slice(0, 5),
  header: signals.header,
  sections,
  signature: chosen.signature || null,
  screenshot: path.relative(KIT, path.join(shotDir, 'home-01.png')).replace(/\\/g, '/'),
};

const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const colorDistance = (a, b) => Math.min(...a.map((x) => Math.min(...b.map((y) => Math.hypot(...hexToRgb(x).map((v, i) => v - hexToRgb(y)[i]))))));
const registryFile = path.join(KIT, 'registry', 'sites.jsonl');
const previous = existsSync(registryFile)
  ? (await readFile(registryFile, 'utf8')).split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((r) => r.slug !== slug)
  : [];
const compared = previous
  .map((p) => {
    const sameAxes = Object.keys(record.axes).filter((k) => record.axes[k] && record.axes[k] === p.axes?.[k]);
    const theirs = [p.fonts?.display, p.fonts?.body, ...(p.seedFonts || [])].filter(Boolean).map(normalizeFamily);
    const sameFonts = [...new Set([record.fonts.display, record.fonts.body].filter((f) => f && theirs.includes(f)))];
    const nearestColour = record.colors.length && p.colors?.length ? Math.round(colorDistance(record.colors, p.colors)) : null;
    return { slug: p.slug, date: p.date, sameAxes, sameFonts, nearestColour, overlap: sameAxes.length + sameFonts.length * 2 };
  })
  .sort((a, b) => b.overlap - a.overlap)
  .slice(0, 3);

console.log(JSON.stringify(record, null, 2));
console.log(previous.length ? '\nNearest earlier sites:' : '\nNo earlier sites in the registry.');
for (const c of compared) {
  console.log(`  ${c.slug} (${c.date}): ${c.sameAxes.length} shared axes [${c.sameAxes.join(', ')}], shared fonts [${c.sameFonts.join(', ')}], nearest colour distance ${c.nearestColour}`);
}
if (compared[0]?.sameFonts.length === 2) console.log('! same font pair as an earlier site');
if (flags.append) {
  // One line per project: a re-release replaces the project's earlier line.
  await mkdir(path.dirname(registryFile), { recursive: true });
  const others = existsSync(registryFile)
    ? (await readFile(registryFile, 'utf8')).split('\n').filter(Boolean).filter((l) => JSON.parse(l).slug !== slug)
    : [];
  await writeFile(registryFile, [...others, JSON.stringify(record)].join('\n') + '\n', 'utf8');
  console.log(`\nwritten to registry/sites.jsonl`);
}
