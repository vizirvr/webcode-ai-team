#!/usr/bin/env node
// Full-page screenshots of EVERY page of a finished site, desktop (1440) and mobile (390),
// plus an index.html gallery. Run against the production preview in phase 9.
//   node tools/snapshot-site.mjs <project-slug> --url http://localhost:4321/ [--max 60] [--png]
// Pages are found from sitemap.xml (if any) and by following same-site links from the home page.
// Output: projects/<slug>/reports/screenshots/<page>/desktop.jpg, mobile.jpg (very tall pages are
// split into desktop-1.jpg, desktop-2.jpg …), pages.json and index.html.
import path from 'node:path';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch, newPage, open, wheelThrough, scrollToTop, writeJson, parseArgs, VIEWPORTS } from './lib/browser.mjs';
import { discoverPages } from './lib/site-pages.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { positional, flags } = parseArgs(process.argv.slice(2));
const slug = positional[0];
if (!slug || !flags.url) {
  console.error('usage: node tools/snapshot-site.mjs <project-slug> --url http://localhost:4321/ [--max 60] [--png]');
  process.exit(1);
}
const projectDir = path.join(KIT, 'projects', slug);
if (!existsSync(projectDir)) {
  console.error(`projects/${slug} does not exist`);
  process.exit(1);
}
const base = new URL(String(flags.url));
const max = Number(flags.max || 60);
const ext = flags.png ? 'png' : 'jpg';
const shotOpts = flags.png ? { type: 'png' } : { type: 'jpeg', quality: 85 };
const outDir = path.join(projectDir, 'reports', 'screenshots');
const TILE = 12000; // px: very tall pages are captured in parts (browsers cap a single capture)

async function loadEverything(page) {
  await wheelThrough(page, { maxSteps: 60, pause: 120 });
  await page
    .evaluate(async () => {
      for (const img of document.images) {
        img.loading = 'eager';
        img.decoding = 'sync';
      }
      const pending = [...document.images].filter((i) => !i.complete).map((i) => new Promise((res) => {
        i.addEventListener('load', res, { once: true });
        i.addEventListener('error', res, { once: true });
      }));
      await Promise.race([Promise.all(pending), new Promise((r) => setTimeout(r, 8000))]);
      await document.fonts?.ready;
    })
    .catch(() => {});
  await scrollToTop(page);
  await page.waitForTimeout(400);
}

// A full-page capture draws fixed elements where they sit on the FIRST screen, so a bottom bar
// lands mid-page over the content. Pin each fixed bar where a visitor sees it at that end of the
// page: top-anchored bars at the top, bottom-anchored bars at the very end (in the space the site
// keeps free for them). Full-screen overlays (open menus, dialogs) are left alone.
async function pinFixedBars(page) {
  return page.evaluate(() => {
    const vh = innerHeight;
    const docH = document.documentElement.scrollHeight;
    const moved = [];
    for (const el of document.querySelectorAll('body *')) {
      const s = getComputedStyle(el);
      if (s.position !== 'fixed' || s.display === 'none' || s.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (r.height > vh * 0.6) continue; // overlay, not a bar
      const atBottom = r.top + r.height / 2 > vh / 2;
      const targetTop = atBottom ? docH - (vh - r.top) : r.top + scrollY;
      const targetLeft = r.left + scrollX;
      el.style.setProperty('position', 'absolute', 'important');
      el.style.setProperty('top', `${Math.round(targetTop)}px`, 'important');
      el.style.setProperty('bottom', 'auto', 'important');
      el.style.setProperty('left', `${Math.round(targetLeft)}px`, 'important');
      el.style.setProperty('right', 'auto', 'important');
      el.style.setProperty('width', `${Math.round(r.width)}px`, 'important');
      // The bar may now be positioned inside a wrapper, not the page: correct by the measured offset.
      const now = el.getBoundingClientRect();
      const dy = targetTop - (now.top + scrollY);
      const dx = targetLeft - (now.left + scrollX);
      if (Math.abs(dy) > 0.5) el.style.setProperty('top', `${Math.round(targetTop + dy)}px`, 'important');
      if (Math.abs(dx) > 0.5) el.style.setProperty('left', `${Math.round(targetLeft + dx)}px`, 'important');
      moved.push(atBottom ? 'bottom' : 'top');
    }
    return moved;
  });
}

async function fullPage(page, file) {
  await pinFixedBars(page);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const width = await page.evaluate(() => document.documentElement.clientWidth);
  if (height <= TILE) {
    await page.screenshot({ path: `${file}.${ext}`, fullPage: true, ...shotOpts });
    return { files: [`${path.basename(file)}.${ext}`], height };
  }
  const files = [];
  for (let y = 0, n = 1; y < height; y += TILE, n++) {
    const name = `${file}-${n}.${ext}`;
    await page.screenshot({ path: name, fullPage: true, clip: { x: 0, y, width, height: Math.min(TILE, height - y) }, ...shotOpts });
    files.push(path.basename(name));
  }
  return { files, height };
}

const browser = await launch();
const pages = [];
try {
  const list = await discoverPages(browser, base, { max });

  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  for (const { href, title, name } of list) {
    const dir = path.join(outDir, name);
    await mkdir(dir, { recursive: true });
    const entry = { name, url: href, title, desktop: [], mobile: [] };
    for (const [kind, viewport] of [['desktop', VIEWPORTS.desktop], ['mobile', VIEWPORTS.mobile]]) {
      const page = await newPage(browser, viewport, { reducedMotion: 'reduce' });
      try {
        await open(page, href);
        await loadEverything(page);
        const shot = await fullPage(page, path.join(dir, kind));
        entry[kind] = shot.files.map((f) => `${name}/${f}`);
        entry[`${kind}Height`] = shot.height;
      } catch (err) {
        entry[`${kind}Error`] = String(err.message || err).split('\n')[0];
      } finally {
        await page.context().close().catch(() => {});
      }
    }
    pages.push(entry);
    console.log(`✓ ${name.padEnd(28)} desktop ${entry.desktopHeight ?? '–'}px${entry.desktop.length > 1 ? ` (${entry.desktop.length} parts)` : ''} · mobile ${entry.mobileHeight ?? '–'}px${entry.mobile.length > 1 ? ` (${entry.mobile.length} parts)` : ''}${entry.desktopError || entry.mobileError ? `  ! ${entry.desktopError || entry.mobileError}` : ''}`);
  }
} finally {
  await browser.close();
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Screenshots — ${esc(slug)}</title>
<style>body{margin:0;padding:24px;font:15px/1.4 system-ui,sans-serif;background:#ececea;color:#111}h1{margin:0 0 6px;font-size:22px}
.meta{color:#555;margin:0 0 24px}section{background:#fff;border:1px solid #ccc;border-radius:8px;padding:16px;margin:0 0 24px}
h2{font-size:17px;margin:0 0 4px}a{color:#0645ad}.shots{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,1fr);gap:16px;align-items:start;margin-top:12px}
.shots figure{margin:0}.shots figcaption{font-size:13px;color:#555;margin-bottom:6px}.shots img{width:100%;display:block;border:1px solid #ddd}
nav{margin-bottom:16px}nav a{margin-right:12px}@media(max-width:700px){.shots{grid-template-columns:1fr}}</style>
<h1>Full-page screenshots — ${esc(slug)}</h1><p class="meta">${pages.length} pages · desktop 1440 px · mobile 390 px · ${new Date().toISOString().slice(0, 16).replace('T', ' ')} · ${esc(base.href)}</p>
<nav>${pages.map((p) => `<a href="#${esc(p.name)}">${esc(p.name)}</a>`).join('')}</nav>
${pages
  .map(
    (p) => `<section id="${esc(p.name)}"><h2>${esc(p.title || p.name)}</h2><a href="${esc(p.url)}">${esc(p.url)}</a>
<div class="shots"><figure><figcaption>Desktop 1440</figcaption>${p.desktop.map((f) => `<a href="${esc(f)}"><img loading="lazy" src="${esc(f)}" alt="${esc(p.name)} desktop"></a>`).join('') || esc(p.desktopError)}</figure>
<figure><figcaption>Mobile 390</figcaption>${p.mobile.map((f) => `<a href="${esc(f)}"><img loading="lazy" src="${esc(f)}" alt="${esc(p.name)} mobile"></a>`).join('') || esc(p.mobileError)}</figure></div></section>`,
  )
  .join('\n')}</html>`;
await writeFile(path.join(outDir, 'index.html'), html, 'utf8');
await writeJson(path.join(outDir, 'pages.json'), { slug, url: base.href, takenAt: new Date().toISOString(), pages });
console.log(`\n${pages.length} pages → projects/${slug}/reports/screenshots/index.html`);
if (pages.some((p) => p.desktopError || p.mobileError)) process.exitCode = 1;
