#!/usr/bin/env node
// Inspiration tool for art directors: browse galleries, capture real sites, compare them on
// contact sheets, rate them and pin the chosen ones to a moodboard. Everything is stored in
// inspiration/ so good references accumulate across projects.
//
//   node tools/inspire/cli.mjs help
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import {
  launch, newPage, open, toUrl, wheelThrough, scrollToTop, captureSegments, extractSignals, dismissOverlays, waitForImages,
  writeJson, parseArgs, list, VIEWPORTS,
} from '../lib/browser.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const INSP = path.join(KIT, 'inspiration');
const REFS = path.join(INSP, 'refs');
const SESSIONS = path.join(INSP, 'sessions');
const SOURCES = path.join(INSP, 'sources.json');

const HELP = `Inspiration tool — commands

  sources [--tags a,b]                 list galleries, best matches for the tags first
  browse <source|url> [--category c]   open a gallery, number every card (1, 2 …),
         [--screens 6] [--label A]     save screenshots + candidates.json in a new session
  capture <n|url ...> [--session s]    capture real sites: desktop + mobile screenshots
         [--segments 4] [--tags a,b]   (top → footer) and measured signals, into the library
         [--parallel 2] [--force]      (about 30-60 s per site; 2 sites at a time by default)
  sheet [ids...] [--session s]         contact sheets (6 refs per image) to compare at a glance;
                                       --session s = everything captured from that session
        [--tag t] [--min-score n]
  rate <id> --score 1-5 [--project p]  record your judgement: what to take, what to avoid
       [--direction A] [--take "..."] [--avoid "..."] [--notes "..."] [--tags a,b]
  search [--tag t] [--min-score n]     find references already in the library
         [--font f] [--tech gsap] [--text q] [--limit 30]
         [--unused 3 --project <slug>] skip refs used by the last 3 OTHER projects
  board <project> <A|B|C> <ids...>     moodboard for one direction (html + png) and refs.json
  show <id>                            meta and file paths of one reference

Ids are hostnames as printed by capture (e.g. studio-example.com).
Screens and captures are for private study. Never copy assets, code or copy from them.`;

// ---------- library ----------
// The library is the set of inspiration/refs/<id>/meta.json files. One file per reference keeps
// parallel art directors from overwriting each other's work.
async function loadLibrary() {
  const map = new Map();
  if (!existsSync(REFS)) return map;
  for (const dir of readdirSync(REFS)) {
    const file = path.join(REFS, dir, 'meta.json');
    if (!existsSync(file)) continue;
    try {
      const rec = JSON.parse(await readFile(file, 'utf8'));
      map.set(rec.id, rec);
    } catch {
      /* skip a broken record */
    }
  }
  return map;
}

async function saveRecord(rec) {
  await writeJson(path.join(REFS, rec.id, 'meta.json'), rec);
}

// Re-reads a record right before changing it, so concurrent edits are not lost.
async function updateRecord(id, change) {
  const file = path.join(REFS, id, 'meta.json');
  if (!existsSync(file)) return null;
  const rec = JSON.parse(await readFile(file, 'utf8'));
  change(rec);
  await saveRecord(rec);
  return rec;
}

function refId(url) {
  const u = new URL(url);
  const host = u.hostname.replace(/^www\./, '');
  const p = u.pathname.replace(/\/+$/, '');
  if (!p || p === '') return host;
  const slug = p.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 40).toLowerCase();
  return slug ? `${host}--${slug}` : host;
}

function cleanUrl(href) {
  try {
    const u = new URL(href);
    for (const key of [...u.searchParams.keys()]) {
      if (/^(utm_|ref$|via$|source$)/i.test(key)) u.searchParams.delete(key);
    }
    u.hash = '';
    return u.href;
  } catch {
    return href;
  }
}

function avgScore(rec) {
  const scores = (rec.ratings || []).map((r) => r.score).filter((n) => typeof n === 'number');
  return scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null;
}

const today = () => new Date().toISOString().slice(0, 10);
const rel = (file) => path.relative(KIT, file).replace(/\\/g, '/');

async function loadSources() {
  return JSON.parse(await readFile(SOURCES, 'utf8')).sources;
}

function latestSession() {
  if (!existsSync(SESSIONS)) return null;
  const dirs = readdirSync(SESSIONS).filter((d) => existsSync(path.join(SESSIONS, d, 'candidates.json'))).sort();
  return dirs.length ? path.join(SESSIONS, dirs.at(-1)) : null;
}

function resolveSession(flag) {
  if (!flag || flag === true) return latestSession();
  const direct = path.resolve(String(flag));
  if (existsSync(direct)) return direct;
  const named = path.join(SESSIONS, String(flag));
  return existsSync(named) ? named : null;
}

// ---------- sources ----------
async function cmdSources(flags) {
  const tags = list(flags.tags);
  const sources = await loadSources();
  const ranked = sources
    .map((s) => ({ ...s, hit: tags.filter((t) => s.good_for.includes(t)).length }))
    .sort((a, b) => b.hit - a.hit);
  for (const s of ranked) {
    console.log(`${s.id.padEnd(15)} ${s.name}`);
    console.log(`${''.padEnd(15)} good for: ${s.good_for.join(', ')}${s.categories ? `\n${''.padEnd(15)} categories: ${s.categories.join(', ')}` : ''}`);
  }
}

// ---------- browse ----------
const BADGE_SCRIPT = () => {
  const host = location.hostname.replace(/^www\./, '');
  let n = Number(document.body.dataset.inspireCount || 0);
  const known = new Set([...document.querySelectorAll('a[data-inspire-n]')].map((a) => a.href));
  const found = [];
  for (const a of document.querySelectorAll('a[href]')) {
    if (a.dataset.inspireN || known.has(a.href)) continue;
    const media = a.querySelector('img, picture, video');
    if (!media) continue;
    const r = a.getBoundingClientRect();
    if (r.width < 140 || r.height < 90) continue;
    if (!/^https?:/.test(a.href)) continue;
    n += 1;
    known.add(a.href);
    a.dataset.inspireN = String(n);
    const tag = document.createElement('span');
    tag.textContent = '#' + n;
    tag.style.cssText =
      'position:absolute;z-index:2147483647;top:6px;left:6px;background:#ffe600;color:#000;font:700 20px/1.1 Arial,sans-serif;padding:4px 8px;border:2px solid #000;border-radius:4px;pointer-events:none;';
    if (getComputedStyle(a).position === 'static') a.style.position = 'relative';
    a.appendChild(tag);
    const img = a.querySelector('img');
    const title = (a.getAttribute('title') || a.getAttribute('aria-label') || img?.getAttribute('alt') || a.innerText || '')
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/^(view details for|view details|view|visit)\s+/i, '')
      .slice(0, 100);
    const external = !a.hostname.replace(/^www\./, '').endsWith(host);
    const ad = (external && /[?&]utm_(medium|source|campaign)=/i.test(a.href)) || /\/(go|out|sponsor|ads?)\//i.test(a.pathname);
    found.push({ n, href: a.href, title, external, ad });
  }
  document.body.dataset.inspireCount = String(n);
  return found;
};

async function cmdBrowse(positional, flags) {
  const target = positional[0];
  if (!target) throw new Error('browse needs a source id or a url (see: sources)');
  const sources = await loadSources();
  const source = sources.find((s) => s.id === target);
  let url;
  if (source) {
    url = flags.category && source.categoryUrl ? source.categoryUrl.replace('{category}', String(flags.category)) : source.url;
  } else url = toUrl(target);
  const screens = Number(flags.screens || 6);
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const who = flags.label ? `-${String(flags.label).replace(/[^\w-]+/g, '')}` : '';
  const suffix = Math.random().toString(36).slice(2, 6);
  const name = `${stamp}${who}-${source ? source.id : new URL(url).hostname.replace(/^www\./, '')}${flags.category ? '-' + flags.category : ''}-${suffix}`;
  const dir = path.join(SESSIONS, name);
  await mkdir(dir, { recursive: true });

  const browser = await launch();
  try {
    const page = await newPage(browser, VIEWPORTS.desktop);
    await open(page, url);
    const candidates = [];
    const tiles = [];
    const tile = async () => {
      await dismissOverlays(page);
      await waitForImages(page);
      candidates.push(...(await page.evaluate(BADGE_SCRIPT)));
      const file = path.join(dir, `tile-${String(tiles.length + 1).padStart(2, '0')}.jpg`);
      await page.screenshot({ path: file, type: 'jpeg', quality: 70 });
      tiles.push(file);
    };
    await tile();
    await wheelThrough(page, {
      maxSteps: screens - 1,
      stepRatio: 0.9,
      pause: 900,
      onStep: async () => tile(),
    });
    const session = {
      source: source?.id ?? null,
      url,
      category: flags.category ?? null,
      createdAt: new Date().toISOString(),
      detailHost: source?.detailHost ?? new URL(url).hostname.replace(/^www\./, ''),
      candidates,
      captured: [],
    };
    await writeJson(path.join(dir, 'candidates.json'), session);
    console.log(`Session: ${rel(dir)}`);
    console.log(`Look at the tiles (numbers are drawn on the cards):`);
    for (const t of tiles) console.log(`  ${rel(t)}`);
    console.log(`\n${candidates.length} candidates:`);
    for (const c of candidates) console.log(`  #${c.n}  ${c.title || '(no title)'}  — ${c.href}${c.ad ? '  [probably an ad]' : c.external ? '' : '  [gallery page]'}`);
    if (!candidates.length) console.log('  none detected: pick sites from the tiles and pass their urls to capture.');
    console.log(`\nNext: node tools/inspire/cli.mjs capture 3 7 12 --session ${name} --tags <seed searchTags>`);
    console.log('(plain numbers: # starts a comment in bash; --session is required with numbers)');
  } finally {
    await browser.close();
  }
}

// ---------- capture ----------
// Finds the real site behind a gallery detail page: scores outbound links by their label
// ("visit", "launch"…), by a match with the card title, and by a ?ref=<gallery> marker.
const RESOLVE_SCRIPT = ({ galleryHost, title }) => {
  const bad =
    /(facebook|instagram|twitter|x\.com|linkedin|pinterest|youtube|vimeo|dribbble|behance|t\.me|telegram|vk\.com|tiktok|google\.|apple\.com|github\.com|medium\.com|figma\.com|awwwards|godly|siteinspire|land-book|onepagelove|lapa\.ninja|httpster|minimal\.gallery|cssdesignawards|typewolf|fontsinuse|cloudflare|doubleclick)/i;
  const words = String(title || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter((w) => w.length > 2);
  const links = [...document.querySelectorAll('a[href^="http"]')].filter((a) => !a.hostname.includes(galleryHost) && !bad.test(a.hostname));
  const label = (a) => `${a.innerText || ''} ${a.title || ''} ${a.getAttribute('aria-label') || ''}`;
  let best = null;
  let bestScore = -1;
  links.forEach((a, index) => {
    let score = 0;
    if (/visit|live site|launch|view site|open site|website|перейти|на сайт/i.test(label(a))) score += 3;
    const target = (a.hostname + a.pathname).toLowerCase();
    if (words.some((w) => target.includes(w))) score += 4;
    if (new RegExp(`ref=${galleryHost.split('.')[0]}`, 'i').test(a.href)) score += 1;
    score -= index * 0.01; // earlier links win ties
    if (score > bestScore) {
      bestScore = score;
      best = a;
    }
  });
  return best ? best.href : null;
};

async function resolveTargets(positional, flags) {
  const usesNumbers = positional.some((p) => /^#?\d+$/.test(String(p)));
  if (usesNumbers && (!flags.session || flags.session === true)) {
    throw new Error('numbers refer to a browse session: add --session <name> (printed by browse)');
  }
  const sessionDir = usesNumbers ? resolveSession(flags.session) : null;
  if (usesNumbers && !sessionDir) throw new Error(`session not found: ${flags.session}`);
  const session = sessionDir ? JSON.parse(await readFile(path.join(sessionDir, 'candidates.json'), 'utf8')) : null;
  const targets = [];
  for (const raw of positional) {
    const m = String(raw).match(/^#?(\d+)$/);
    if (m) {
      if (!session) throw new Error(`${raw}: no browse session found; run browse first or pass a url`);
      const c = session.candidates.find((x) => x.n === Number(m[1]));
      if (!c) throw new Error(`${raw}: not in ${rel(sessionDir)}`);
      targets.push({ input: raw, url: c.href, needsResolve: !c.external, galleryHost: session.detailHost, title: c.title, source: session.source });
    } else {
      const url = toUrl(raw);
      targets.push({ input: raw, url, needsResolve: false, source: flags.source ?? null });
    }
  }
  return { targets, sessionDir, session };
}

async function captureOne(browser, t, { segments, tags, library, force }) {
  let url = t.url;
  if (t.needsResolve) {
    const p = await newPage(browser, VIEWPORTS.desktop);
    const res = await open(p, url);
    const code = res?.status() ?? 0;
    const ext = code < 400 ? await p.evaluate(RESOLVE_SCRIPT, { galleryHost: t.galleryHost, title: t.title }) : null;
    await p.context().close().catch(() => {});
    if (!ext) {
      return {
        line:
          code >= 400
            ? `✗ ${t.input}: the gallery answered HTTP ${code} for ${url} (rate limit?) — wait a minute, or pass the site url directly`
            : `✗ ${t.input}: no outbound site link on ${url} — pass the site url directly`,
      };
    }
    url = ext;
  }
  url = cleanUrl(url);
  const id = refId(url);
  const dir = path.join(REFS, id);
  const existing = library.get(id);
  if (existing && !force && existsSync(path.join(dir, 'meta.json'))) {
    await updateRecord(id, (r) => {
      r.tags = [...new Set([...(r.tags || []), ...tags])];
    });
    return { id, line: `= ${id}: already in the library (use --force to recapture)` };
  }
  // Desktop and mobile run in parallel contexts.
  const desktopJob = (async () => {
    const page = await newPage(browser, VIEWPORTS.desktop);
    try {
      const response = await open(page, url, { timeout: 60000 });
      const files = await captureSegments(page, dir, 'desktop', { segments, introWait: 2500 });
      await scrollToTop(page);
      return { files, signals: await extractSignals(page), finalUrl: page.url(), status: response?.status() ?? null };
    } finally {
      await page.context().close().catch(() => {});
    }
  })();
  const mobileJob = (async () => {
    const page = await newPage(browser, VIEWPORTS.mobile);
    try {
      await open(page, url, { timeout: 60000 });
      return await captureSegments(page, dir, 'mobile', { segments: Math.min(3, segments), maxSteps: 14, introWait: 2500 });
    } finally {
      await page.context().close().catch(() => {});
    }
  })();
  const [desk, mobileFiles] = await Promise.all([desktopJob, mobileJob]);
  if (desk.status >= 400) {
    if (!existing) await rm(dir, { recursive: true, force: true });
    return { line: `✗ ${t.input}: ${url} answered HTTP ${desk.status} (blocks automated browsers) — look at it in a normal browser instead` };
  }
  const { signals } = desk;
  const rec = {
    id,
    url: desk.finalUrl,
    title: signals.title || t.title || id,
    source: t.source,
    capturedAt: new Date().toISOString(),
    tags: [...new Set([...(existing?.tags || []), ...tags])],
    signals,
    files: { desktop: desk.files.map(rel), mobile: mobileFiles.map(rel) },
    ratings: existing?.ratings || [],
    usedIn: existing?.usedIn || [],
  };
  await saveRecord(rec);
  library.set(id, rec);
  const ty = signals.type;
  const tech = Object.entries(signals.tech).filter(([, v]) => v).map(([k]) => k);
  const lines = [
    `✓ ${id}`,
    `  type: display ${ty.display?.family ?? '-'} ${ty.display?.size ?? ''} ${ty.display?.weight ?? ''} | h1 ${ty.h1?.family ?? '-'} | body ${ty.body?.family ?? '-'} ${ty.body?.size ?? ''}`,
    `  colours: ${signals.colors.backgrounds.join(' ')} | text ${signals.colors.text.join(' ')}`,
    `  header: ${signals.header ? `${signals.header.position}, ${signals.header.height}px` : '-'} | media share ${signals.layout.mediaShare} | ${tech.join(', ') || 'plain'}`,
    `  files: ${rel(dir)}/desktop-01..${String(desk.files.length).padStart(2, '0')}.jpg, mobile-01..${String(mobileFiles.length).padStart(2, '0')}.jpg`,
  ];
  return { id, line: lines.join('\n') };
}

async function cmdCapture(positional, flags) {
  if (!positional.length) throw new Error('capture needs numbers from a browse session or urls');
  const { targets, sessionDir, session } = await resolveTargets(positional, flags);
  const options = { segments: Number(flags.segments || 4), tags: list(flags.tags), library: await loadLibrary(), force: !!flags.force };
  const parallel = Math.max(1, Math.min(4, Number(flags.parallel || 2)));
  const browser = await launch();
  const done = [];
  try {
    const queue = [...targets];
    const worker = async () => {
      while (queue.length) {
        const t = queue.shift();
        try {
          // A heavy or hanging site must not block the rest: 120 s per site.
          let timer;
          const result = await Promise.race([
            captureOne(browser, t, options),
            new Promise((_, reject) => {
              timer = setTimeout(() => reject(new Error('timed out after 120 s (very heavy page?) — skipped')), 120000);
            }),
          ]).finally(() => clearTimeout(timer));
          if (result.id) done.push(result.id);
          console.log(result.line);
        } catch (err) {
          console.log(`✗ ${t.input} (${t.url}): ${String(err.message || err).split('\n')[0]}`);
        }
      }
    };
    await Promise.all(Array.from({ length: parallel }, worker));
  } finally {
    await browser.close();
  }
  if (session && sessionDir) {
    session.captured = [...new Set([...(session.captured || []), ...done])];
    await writeJson(path.join(sessionDir, 'candidates.json'), session);
  }
  if (done.length) console.log(`\nNext: node tools/inspire/cli.mjs sheet ${done.join(' ')}`);
}

// ---------- sheet ----------
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function cardHtml(rec, k, fromDir) {
  const img = (f) => (f ? esc(path.relative(fromDir, path.join(KIT, f)).replace(/\\/g, '/')) : '');
  const ty = rec.signals?.type || {};
  const sw = (rec.signals?.colors?.backgrounds || []).slice(0, 5).concat(rec.signals?.colors?.text?.slice(0, 2) || []);
  const tech = Object.entries(rec.signals?.tech || {}).filter(([, v]) => v).map(([t]) => t).join(' · ');
  const score = avgScore(rec);
  return `<article><header><b>#${k}</b> ${esc(rec.id)}${score ? ` <i>★ ${score}</i>` : ''}</header>
  <div class="shots"><img class="d" src="${img(rec.files?.desktop?.[0])}"><img class="d2" src="${img(rec.files?.desktop?.[1])}"><img class="m" src="${img(rec.files?.mobile?.[0])}"></div>
  <p>Display <b>${esc(ty.display?.family ?? ty.h1?.family ?? '–')}</b> ${esc(ty.display?.size ?? '')} ${esc(ty.display?.weight ?? '')} · Body <b>${esc(ty.body?.family ?? '–')}</b> ${esc(ty.body?.size ?? '')}</p>
  <p class="sw">${sw.map((c) => `<span style="background:${esc(c)}"></span>`).join('')} <small>${esc(tech)}</small></p></article>`;
}

const SHEET_CSS = `body{margin:0;padding:20px;background:#e9e9e6;font:14px/1.35 Arial,sans-serif;color:#111;width:1560px}
main{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
article{background:#fff;border:1px solid #bbb;border-radius:6px;padding:10px}
header{font-size:17px;margin-bottom:8px}header b{background:#ffe600;padding:1px 6px;border:1px solid #000}
.shots{display:grid;grid-template-columns:1fr 112px;grid-template-rows:auto auto;gap:6px;align-items:start}
.shots img{width:100%;display:block;border:1px solid #ddd;background:#f4f4f4}
.shots .d{grid-column:1;grid-row:1}.shots .d2{grid-column:1;grid-row:2}.shots .m{grid-column:2;grid-row:1/3}
p{margin:6px 0 0}.sw span{display:inline-block;width:22px;height:22px;border:1px solid #999;margin-right:3px;vertical-align:middle}
small{color:#555;margin-left:6px}h1{font-size:18px;margin:0 0 14px}`;

async function renderHtmlToPng(htmlFile, pngFile) {
  const browser = await launch();
  try {
    const page = await newPage(browser, { width: 1600, height: 1000, mobile: false });
    await page.goto(pathToFileURL(htmlFile).href, { waitUntil: 'load' });
    await page.waitForTimeout(300);
    await page.screenshot({ path: pngFile, fullPage: true, type: 'png' });
  } finally {
    await browser.close();
  }
}

async function pickRefs(positional, flags) {
  const library = await loadLibrary();
  let ids = positional;
  if (!ids.length && flags.session && flags.session !== true) {
    const dir = resolveSession(flags.session);
    if (dir) ids = JSON.parse(await readFile(path.join(dir, 'candidates.json'), 'utf8')).captured || [];
  }
  let recs = ids.length ? ids.map((id) => library.get(id)).filter(Boolean) : [...library.values()];
  if (flags.tag) recs = recs.filter((r) => list(flags.tag).every((t) => (r.tags || []).includes(t)));
  if (flags['min-score']) recs = recs.filter((r) => (avgScore(r) ?? 0) >= Number(flags['min-score']));
  const missing = ids.filter((id) => !library.has(id));
  if (missing.length) console.log(`not in library: ${missing.join(', ')}`);
  return recs;
}

async function cmdSheet(positional, flags) {
  const recs = await pickRefs(positional, flags);
  if (!recs.length) throw new Error('no references to show');
  const per = Number(flags.per || 6);
  const outDir = flags.out ? path.resolve(String(flags.out)) : path.join(INSP, 'sheets', new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-'));
  await mkdir(outDir, { recursive: true });
  const outputs = [];
  for (let i = 0; i < recs.length; i += per) {
    const chunk = recs.slice(i, i + per);
    const n = String(i / per + 1).padStart(2, '0');
    const html = `<!doctype html><meta charset="utf-8"><style>${SHEET_CSS}</style><h1>Contact sheet ${n} — ${chunk.length} references</h1><main>${chunk
      .map((r, j) => cardHtml(r, i + j + 1, outDir))
      .join('')}</main>`;
    const htmlFile = path.join(outDir, `sheet-${n}.html`);
    await writeFile(htmlFile, html, 'utf8');
    const png = path.join(outDir, `sheet-${n}.png`);
    await renderHtmlToPng(htmlFile, png);
    outputs.push(png);
  }
  console.log('Contact sheets (read each image):');
  recs.forEach((r, k) => console.log(`  #${k + 1} ${r.id}`));
  for (const o of outputs) console.log(`  ${rel(o)}`);
  console.log('\nNext: open the full segments of the strongest ones (show <id>), then rate them.');
}

// ---------- rate / search / show ----------
async function cmdRate(positional, flags) {
  const id = positional[0];
  const score = Number(flags.score);
  if (!(score >= 1 && score <= 5)) throw new Error('--score must be 1..5');
  const rec = await updateRecord(id, (r) => {
  r.ratings = r.ratings || [];
  r.ratings.push({
    date: today(),
    project: flags.project ?? null,
    direction: flags.direction ?? null,
    score,
    take: flags.take ?? null,
    avoid: flags.avoid ?? null,
    notes: flags.notes ?? null,
  });
  r.tags = [...new Set([...(r.tags || []), ...list(flags.tags)])];
  });
  if (!rec) throw new Error(`${id}: not in library`);
  console.log(`${id}: rated ${score} (average ${avgScore(rec)}, ${rec.ratings.length} ratings)`);
}

async function cmdSearch(flags) {
  const library = await loadLibrary();
  let recs = [...library.values()];
  for (const t of list(flags.tag)) recs = recs.filter((r) => (r.tags || []).includes(t));
  if (flags['min-score']) recs = recs.filter((r) => (avgScore(r) ?? 0) >= Number(flags['min-score']));
  if (flags.font) {
    const f = String(flags.font).toLowerCase();
    recs = recs.filter((r) => JSON.stringify(r.signals?.type || {}).toLowerCase().includes(f) || (r.signals?.loadedFonts || []).some((x) => x.toLowerCase().includes(f)));
  }
  if (flags.tech) recs = recs.filter((r) => list(flags.tech).every((t) => r.signals?.tech?.[t]));
  if (flags.text) {
    const q = String(flags.text).toLowerCase();
    recs = recs.filter((r) => JSON.stringify([r.id, r.title, r.tags, r.ratings]).toLowerCase().includes(q));
  }
  if (flags.unused) {
    const projects = [];
    for (const r of library.values()) for (const u of r.usedIn || []) if (u.project !== flags.project) projects.push(u);
    const recent = [...new Set(projects.sort((a, b) => String(b.date).localeCompare(String(a.date))).map((u) => u.project))].slice(0, Number(flags.unused));
    recs = recs.filter((r) => !(r.usedIn || []).some((u) => recent.includes(u.project)));
  }
  recs.sort((a, b) => (avgScore(b) ?? 0) - (avgScore(a) ?? 0));
  const limit = Number(flags.limit || 30);
  for (const r of recs.slice(0, limit)) {
    const ty = r.signals?.type || {};
    console.log(`${(avgScore(r) ?? '–').toString().padEnd(4)} ${r.id.padEnd(40)} ${ty.display?.family ?? ty.h1?.family ?? '-'} / ${ty.body?.family ?? '-'}  [${(r.tags || []).join(', ')}]${r.usedIn?.length ? `  used: ${r.usedIn.map((u) => u.project).join(', ')}` : ''}`);
  }
  console.log(`${recs.length} found${recs.length > limit ? `, showing ${limit}` : ''}`);
}

async function cmdShow(positional) {
  const library = await loadLibrary();
  const rec = library.get(positional[0]);
  if (!rec) throw new Error(`${positional[0]}: not in library`);
  console.log(JSON.stringify({ ...rec, signals: { ...rec.signals, tech: undefined } }, null, 2));
}

// ---------- board ----------
async function cmdBoard(positional, flags) {
  const [project, direction, ...ids] = positional;
  if (!project || !direction || !ids.length) throw new Error('board <project> <direction> <ids...>');
  const library = await loadLibrary();
  const projectDir = path.join(KIT, 'projects', project);
  if (!existsSync(projectDir)) throw new Error(`projects/${project} does not exist`);
  const outDir = path.join(projectDir, 'design', direction, 'refs');
  await mkdir(outDir, { recursive: true });
  const chosen = [];
  for (const id of ids) {
    const rec = library.get(id);
    if (!rec) {
      console.log(`skip ${id}: not in library`);
      continue;
    }
    const mine = (rec.ratings || []).filter((r) => r.project === project && (!r.direction || r.direction === direction)).at(-1) || {};
    chosen.push({ rec, mine });
    await updateRecord(id, (r) => {
      r.usedIn = (r.usedIn || []).filter((u) => !(u.project === project && u.direction === direction));
      r.usedIn.push({ project, direction, date: today() });
    });
  }
  const img = (f) => esc(path.relative(outDir, path.join(KIT, f)).replace(/\\/g, '/'));
  const html = `<!doctype html><meta charset="utf-8"><title>Moodboard ${esc(project)} ${esc(direction)}</title>
<style>body{margin:0;padding:24px;background:#f1f0ec;font:15px/1.45 Arial,sans-serif;color:#111;width:1520px}
h1{margin:0 0 18px;font-size:22px}section{display:grid;grid-template-columns:2fr 2fr 110px 1.3fr;gap:12px;background:#fff;border:1px solid #ccc;border-radius:6px;padding:12px;margin-bottom:16px}
img{width:100%;display:block;border:1px solid #ddd}h2{font-size:17px;margin:0 0 6px}dt{font-weight:700;margin-top:6px}dd{margin:0}</style>
<h1>Moodboard — ${esc(project)}, direction ${esc(direction)}</h1>
${chosen
  .map(({ rec, mine }) => `<section><img src="${img(rec.files.desktop[0])}"><img src="${img(rec.files.desktop[Math.min(1, rec.files.desktop.length - 1)])}"><img src="${img(rec.files.mobile[0])}">
<div><h2>${esc(rec.id)}</h2><dl><dt>Take</dt><dd>${esc(mine.take ?? '—')}</dd><dt>Avoid</dt><dd>${esc(mine.avoid ?? '—')}</dd><dt>Notes</dt><dd>${esc(mine.notes ?? '—')}</dd>
<dt>Type</dt><dd>${esc(rec.signals?.type?.display?.family ?? rec.signals?.type?.h1?.family ?? '–')} / ${esc(rec.signals?.type?.body?.family ?? '–')}</dd></dl></div></section>`)
  .join('\n')}`;
  const htmlFile = path.join(outDir, 'moodboard.html');
  await writeFile(htmlFile, html, 'utf8');
  await renderHtmlToPng(htmlFile, path.join(outDir, 'moodboard.png'));
  await writeJson(
    path.join(outDir, 'refs.json'),
    chosen.map(({ rec, mine }) => ({ id: rec.id, url: rec.url, score: mine.score ?? null, take: mine.take ?? null, avoid: mine.avoid ?? null, notes: mine.notes ?? null })),
  );
  console.log(`Moodboard: ${rel(htmlFile)}\n           ${rel(path.join(outDir, 'moodboard.png'))}\nRefs:      ${rel(path.join(outDir, 'refs.json'))}`);
}

// ---------- main ----------
const [command, ...rest] = process.argv.slice(2);
const { positional, flags } = parseArgs(rest);
const commands = {
  sources: () => cmdSources(flags),
  browse: () => cmdBrowse(positional, flags),
  capture: () => cmdCapture(positional, flags),
  sheet: () => cmdSheet(positional, flags),
  rate: () => cmdRate(positional, flags),
  search: () => cmdSearch(flags),
  show: () => cmdShow(positional),
  board: () => cmdBoard(positional, flags),
};
if (!command || command === 'help' || !commands[command]) {
  console.log(HELP);
  process.exit(command && command !== 'help' ? 1 : 0);
}
commands[command]().catch((err) => {
  console.error(`error: ${err.message || err}`);
  process.exit(1);
});
