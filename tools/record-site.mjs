#!/usr/bin/env node
// Video walkthrough of EVERY page of a running site, the way a visitor sees it: each page loads,
// pauses, scrolls smoothly to the footer with its real animations, and the next page follows.
// One continuous video per device plus a player page with chapters.
//   desktop 1440×900 (CSS px), mobile 390×844 CSS px recorded at 2× (780×1688) so text stays sharp.
//   node tools/record-site.mjs <project-slug> --url http://localhost:4321/
//        [--device both|desktop|mobile] [--speed 0.6] [--hold 1] [--fps 30] [--max 60]
//        [--only /,/uslugi] [--out dir] [--clean] [--webm]
// --speed   screens per second while scrolling (0.6 ≈ calm reading pace; 1.2 = quick skim)
// --hold    extra seconds at the top (after loading) and at the bottom of each page
// --only    record just these paths, in this order (otherwise sitemap + links, home first)
// --out     output folder (default projects/<slug>/reports/video); lets you record any site
// --clean   no page label in the corner
// --webm    use Playwright's ffmpeg (VP8 .webm) even when a full ffmpeg is on PATH
// Encoding (tools/lib/recorder.mjs): H.264 .mp4 when ffmpeg with libx264 is on PATH, otherwise
// high-bitrate VP8 .webm through Playwright's own ffmpeg.
// Output: desktop.mp4|webm, mobile.mp4|webm, video.json (chapters) and index.html (player).
import path from 'node:path';
import { mkdir, writeFile, rm, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch, newPage, open, writeJson, parseArgs, list as listFlag, VIEWPORTS } from './lib/browser.mjs';
import { discoverPages } from './lib/site-pages.mjs';
import { findEncoder, startRecording } from './lib/recorder.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { positional, flags } = parseArgs(process.argv.slice(2));
const slug = positional[0];
if (!slug || !flags.url) {
  console.error('usage: node tools/record-site.mjs <project-slug> --url http://localhost:4321/ [--device both|desktop|mobile] [--speed 0.6] [--only /,/uslugi] [--out dir]');
  process.exit(1);
}
const projectDir = path.join(KIT, 'projects', slug);
if (!flags.out && !existsSync(projectDir)) {
  console.error(`projects/${slug} does not exist (use --out <dir> to record a site that is not a kit project)`);
  process.exit(1);
}
const outDir = path.resolve(flags.out ? String(flags.out) : path.join(projectDir, 'reports', 'video'));
const base = new URL(String(flags.url));
const speed = Math.max(0.1, Number(flags.speed || 0.6));
const holdMs = Math.max(0, Number(flags.hold ?? 1) * 1000);
const fps = Math.min(60, Math.max(10, Number(flags.fps || 30)));
const max = Number(flags.max || 60);
const devices = flags.device && flags.device !== 'both' ? [String(flags.device)] : ['desktop', 'mobile'];
if (devices.some((d) => !VIEWPORTS[d])) {
  console.error('--device must be desktop, mobile or both');
  process.exit(1);
}
// Pixel density per device. Phones are recorded at 2× like a real phone screen; desktop stays at
// 1× because a 2× desktop capture drops to ~18 frames per second and the scroll would stutter.
const SCALE = { desktop: 1, mobile: 2 };
const MAX_PAGE_MS = 180000; // never scroll one page longer than 3 minutes (endless feeds)

const encoder = findEncoder({ webm: Boolean(flags.webm) });
if (encoder.error) {
  console.error(encoder.help.join('\n'));
  process.exit(2);
}

// Smooth scroll to the end of the page at a constant pace, easing in and out, in the page's own
// animation frames so the motion is fluid. Follows the page as lazy content makes it grow.
async function scrollThrough(page) {
  return page.evaluate(
    ({ speed, maxMs }) =>
      new Promise((resolve) => {
        const root = document.scrollingElement || document.documentElement;
        let el = root;
        // Sites that scroll an inner container instead of the window.
        if (root.scrollHeight <= innerHeight + 2) {
          let best = null;
          for (const e of document.querySelectorAll('body *')) {
            const s = getComputedStyle(e);
            if (!/(auto|scroll)/.test(s.overflowY) || e.clientHeight < innerHeight * 0.5) continue;
            if (e.scrollHeight > e.clientHeight + 50 && (!best || e.scrollHeight > best.scrollHeight)) best = e;
          }
          if (best) el = best;
        }
        const isRoot = el === root;
        // Snap points would make every frame jump; the look of the page is unchanged.
        el.style.setProperty('scroll-snap-type', 'none', 'important');
        const view = isRoot ? innerHeight : el.clientHeight;
        const maxY = () => (isRoot ? root.scrollHeight - innerHeight : el.scrollHeight - el.clientHeight);
        const setY = (y) => (isRoot ? window : el).scrollTo({ top: y, behavior: 'instant' });
        const pxPerMs = (speed * view) / 1000;
        const easeIn = 700; // ms to reach full speed
        const easeOutPx = pxPerMs * 500; // slow down over the last half second of travel
        let y = isRoot ? scrollY : el.scrollTop;
        const t0 = performance.now();
        let last = t0;
        const frame = (t) => {
          const dt = Math.min(64, t - last); // a stalled frame must not cause a jump
          last = t;
          const remaining = maxY() - y;
          const k = Math.min(1, (t - t0) / easeIn) * Math.max(0.12, Math.min(1, remaining / easeOutPx));
          y = Math.min(maxY(), y + dt * pxPerMs * k);
          setY(y);
          if (maxY() - y < 1) return resolve({ reached: true, ms: Math.round(t - t0) });
          if (t - t0 > maxMs) return resolve({ reached: false, ms: Math.round(t - t0) });
          requestAnimationFrame(frame);
        };
        if (maxY() < 1) return resolve({ reached: true, ms: 0 });
        requestAnimationFrame(frame);
      }),
    { speed, maxMs: MAX_PAGE_MS },
  );
}

// A small label for the first seconds of each page, so the video can be followed without the gallery.
async function showLabel(page, text) {
  await page
    .evaluate((text) => {
      const d = document.createElement('div');
      d.textContent = text;
      Object.assign(d.style, {
        position: 'fixed', left: '12px', top: '12px', zIndex: '2147483647', padding: '6px 10px', borderRadius: '6px',
        font: '600 13px/1.2 system-ui, sans-serif', color: '#fff', background: 'rgba(0,0,0,.75)', pointerEvents: 'none', transition: 'opacity .4s',
      });
      document.documentElement.appendChild(d);
      setTimeout(() => (d.style.opacity = '0'), 2200);
      setTimeout(() => d.remove(), 2800);
    }, text)
    .catch(() => {});
}

const fmt = (ms) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const videos = [];
let pages = [];
{
  const browser = await launch();
  try {
    pages = await discoverPages(browser, base, { max, only: listFlag(flags.only) });
  } finally {
    await browser.close();
  }
}
if (!pages.length) {
  console.error(`no pages answered at ${base.href}; is the site running?`);
  process.exit(1);
}
console.log(`${pages.length} pages: ${pages.map((p) => p.name).join(', ')}`);
console.log(`encoder: ${encoder.label}`);
await mkdir(outDir, { recursive: true });
for (const f of await readdir(outDir)) if (/^(desktop|mobile)\.(mp4|webm)$|^video\.json$|^index\.html$/.test(f)) await rm(path.join(outDir, f), { force: true });

for (const device of devices) {
  const viewport = VIEWPORTS[device];
  const scale = SCALE[device];
  const width = viewport.width * scale;
  const height = viewport.height * scale;
  // --force-device-scale-factor makes headless Chrome hand out frames at device pixels.
  const browser = await launch(scale > 1 ? [`--force-device-scale-factor=${scale}`] : []);
  const file = path.join(outDir, `${device}.${encoder.kind}`);
  const chapters = [];
  try {
    const page = await newPage(browser, viewport, { deviceScaleFactor: scale });
    const rec = await startRecording(page, file, { encoder, fps, width, height });
    console.log(`\n${device} ${viewport.width}×${viewport.height}${scale > 1 ? ` at ${scale}× → ${width}×${height}` : ''}`);
    for (const [i, p] of pages.entries()) {
      const start = rec.now();
      try {
        await open(page, p.href); // loads, waits for the network, closes cookie banners
        if (!flags.clean) await showLabel(page, `${i + 1}/${pages.length} · ${new URL(p.href).pathname}`);
        await page.waitForTimeout(holdMs);
        const run = await scrollThrough(page);
        await page.waitForTimeout(holdMs);
        chapters.push({ name: p.name, url: p.href, title: p.title, start, scrollSeconds: run.ms / 1000, ...(run.reached ? {} : { note: 'stopped before the end (page kept growing)' }) });
        console.log(`  ✓ ${fmt(start * 1000)}  ${p.name}${run.reached ? '' : '  (stopped: page kept growing)'}`);
      } catch (err) {
        chapters.push({ name: p.name, url: p.href, title: p.title, start, error: String(err.message || err).split('\n')[0] });
        console.log(`  ! ${p.name}: ${String(err.message || err).split('\n')[0]}`);
      }
    }
    console.log('  finishing the video…');
    const result = await rec.stop();
    const smooth = result.captured / Math.max(1, result.seconds);
    videos.push({ device, file: path.basename(file), width, height, cssWidth: viewport.width, cssHeight: viewport.height, scale, fps, duration: result.seconds, capturedFps: Math.round(smooth), chapters });
    console.log(`  → ${path.basename(file)} (${fmt(result.seconds * 1000)}, ${width}×${height}, ${Math.round(smooth)} captured frames per second)`);
    if (smooth < fps * 0.6) console.log(`  ! the browser delivered only ${Math.round(smooth)} frames per second; scrolling may look uneven. Close heavy programs or use --fps 24.`);
  } catch (err) {
    console.error(`  ! ${device} video failed: ${String(err.message || err).split('\n')[0]}`);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

if (videos.length) {
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Video — ${esc(slug)}</title>
<style>body{margin:0;padding:24px;font:15px/1.4 system-ui,sans-serif;background:#ececea;color:#111}h1{margin:0 0 6px;font-size:22px}
.meta{color:#555;margin:0 0 24px}.grid{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,1fr);gap:24px;align-items:start}
section{background:#fff;border:1px solid #ccc;border-radius:8px;padding:16px}h2{font-size:17px;margin:0 0 10px}
video{width:100%;display:block;background:#000;border-radius:4px}ol{margin:12px 0 0;padding-left:22px}li{margin:2px 0}
button{all:unset;cursor:pointer;color:#0645ad}button:hover{text-decoration:underline}.t{color:#777;font-variant-numeric:tabular-nums;margin-right:6px}
.err{color:#b00}@media(max-width:800px){.grid{grid-template-columns:1fr}}</style>
<h1>Video walkthrough — ${esc(slug)}</h1>
<p class="meta">${pages.length} pages · ${esc(base.href)} · ${new Date().toISOString().slice(0, 16).replace('T', ' ')} · click a page to jump to it</p>
<div class="grid">${videos
    .map(
      (v) => `<section><h2>${v.device === 'desktop' ? 'Desktop' : 'Mobile'} ${v.cssWidth}×${v.cssHeight}${v.scale > 1 ? ` (${v.scale}×)` : ''} · ${fmt(v.duration * 1000)}</h2>
<video id="${v.device}" src="${esc(v.file)}" controls preload="metadata"></video>
<ol>${v.chapters.map((c) => `<li><span class="t">${fmt(c.start * 1000)}</span><button data-v="${v.device}" data-t="${c.start}">${esc(c.title || c.name)}</button>${c.error ? ` <span class="err">${esc(c.error)}</span>` : ''}</li>`).join('')}</ol></section>`,
    )
    .join('\n')}</div>
<script>document.addEventListener('click',e=>{const b=e.target.closest('button[data-v]');if(!b)return;const v=document.getElementById(b.dataset.v);v.currentTime=Number(b.dataset.t);v.play();});</script></html>`;
  await writeFile(path.join(outDir, 'index.html'), html, 'utf8');
  await writeJson(path.join(outDir, 'video.json'), { slug, url: base.href, recordedAt: new Date().toISOString(), speed, encoder: encoder.label, videos });
  const shown = path.relative(KIT, outDir).startsWith('..') ? outDir : path.relative(KIT, outDir).replace(/\\/g, '/');
  console.log(`\n${videos.map((v) => v.file).join(', ')} → ${shown}/index.html`);
  if (encoder.kind === 'webm') console.log('(.webm plays in Chrome, Edge, Firefox and VLC; for .mp4 install ffmpeg, e.g. winget install Gyan.FFmpeg)');
  if (videos.some((v) => v.chapters.some((c) => c.error))) process.exitCode = 1;
}
