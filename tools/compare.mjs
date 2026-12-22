#!/usr/bin/env node
// Side-by-side image of several directions for the phase-4 choice.
//   node tools/compare.mjs <project-slug> [A B C]
// Uses projects/<slug>/design/<X>/shots/desktop-1440-01.png, -02.png and mobile-390-01.png.
import path from 'node:path';
import { writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, newPage } from './lib/browser.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [slug, ...letters] = process.argv.slice(2);
if (!slug) {
  console.error('usage: node tools/compare.mjs <project-slug> [A B C]');
  process.exit(1);
}
const design = path.join(KIT, 'projects', slug, 'design');
const dirs = (letters.length ? letters : ['A', 'B', 'C']).filter((l) => existsSync(path.join(design, l, 'shots')));
if (!dirs.length) {
  console.error('no design/<X>/shots folders yet — art directors run tools/shoot.mjs first');
  process.exit(1);
}
let seeds = {};
try {
  seeds = Object.fromEntries(JSON.parse(readFileSync(path.join(design, 'seeds.json'), 'utf8')).seeds.map((s) => [s.letter, s]));
} catch {
  /* seeds are optional here */
}
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const img = (l, f) => (existsSync(path.join(design, l, 'shots', f)) ? `<img src="${l}/shots/${f}">` : '');
const html = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;padding:20px;background:#ddd;font:15px/1.4 Arial,sans-serif;width:${dirs.length * 620 + 40}px}
main{display:grid;grid-template-columns:repeat(${dirs.length},600px);gap:20px}
section{background:#fff;padding:12px;border-radius:6px}h2{margin:0 0 4px;font-size:22px}p{margin:0 0 10px;color:#444}
.d img{width:100%;display:block;border:1px solid #ccc;margin-bottom:6px}.m{display:flex;gap:6px}.m img{width:180px;border:1px solid #ccc}</style>
<main>${dirs
  .map((l) => {
    const s = seeds[l];
    const meta = s ? `${esc(s.direction.name)} · ${esc(s.axes.archetype)} · ${esc(s.typography.display?.family ?? 'brand font')} / ${esc(s.typography.body?.family ?? '')}` : '';
    return `<section><h2>${l}</h2><p>${meta}</p><div class="d">${img(l, 'desktop-1440-01.png')}${img(l, 'desktop-1440-02.png')}</div><div class="m">${img(l, 'mobile-390-01.png')}${img(l, 'mobile-390-02.png')}</div></section>`;
  })
  .join('')}</main>`;
const htmlFile = path.join(design, 'compare.html');
await writeFile(htmlFile, html, 'utf8');
const browser = await launch();
try {
  const page = await newPage(browser, { width: dirs.length * 620 + 40, height: 900, mobile: false });
  await page.goto(pathToFileURL(htmlFile).href, { waitUntil: 'load' });
  await page.screenshot({ path: path.join(design, 'compare.png'), fullPage: true });
} finally {
  await browser.close();
}
console.log(`projects/${slug}/design/compare.png  (and compare.html)`);
