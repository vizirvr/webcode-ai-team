// Deterministic layout checks of a rendered page: text that overlaps other text, text clipped by
// its box, text pushed off the screen, and alignment (unbalanced sequences, near-miss edges, orphan
// grid rows). Runs in the browser through page.evaluate.
//
// Decorative text (giant numbers, stamps) is checked too: visitors see it. An overlap is allowed
// only when the element, or an ancestor, has data-overlap-ok (a deliberate, documented decision).
// Skipped: closed <details> content, visually hidden text (.sr-only), invisible elements.
// Fixed and sticky elements (headers, bottom bars) are skipped: they overlap content by design
// while scrolling. Run with reduced motion so reveal animations show their final state.
import path from 'node:path';
import { mkdir } from 'node:fs/promises';

export const LAYOUT_WIDTHS = [390, 768, 1024, 1280, 1440, 1920];

function inPage() {
  const docW = document.documentElement.clientWidth;
  const sx = window.scrollX;
  const sy = window.scrollY;
  const skip = (el) => {
    if (el.closest('[data-overlap-ok], script, style, noscript, template, title, desc')) return true;
    // Closed <details>: Chrome still reports layout boxes for the hidden content.
    const det = el.closest('details:not([open])');
    if (det && !el.closest('summary')) return true;
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) return true;
    // Visually hidden (sr-only): a 1-2 px box or a clip.
    for (let e = el, i = 0; e && e !== document.body && i < 3; e = e.parentElement, i++) {
      const r = e.getBoundingClientRect();
      const st = getComputedStyle(e);
      if (r.width <= 2 || r.height <= 2) return true;
      if ((st.clip && st.clip !== 'auto' && /rect\(0/.test(st.clip)) || /inset\(50%/.test(st.clipPath)) return true;
    }
    return false;
  };
  const pinned = (el) => {
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const p = getComputedStyle(e).position;
      if (p === 'fixed' || p === 'sticky') return true;
    }
    return false;
  };
  const scrollerOrClip = (el) => {
    for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (/(auto|scroll)/.test(s.overflowX)) return true;
    }
    return false;
  };
  const describe = (el) => {
    const parts = [];
    for (let e = el, i = 0; e && e !== document.body && i < 3; e = e.parentElement, i++) {
      let p = e.tagName.toLowerCase();
      if (e.id) p += `#${e.id}`;
      const cls = [...e.classList].filter((c) => !/^astro-|^svelte-|^css-|^_/.test(c)).slice(0, 2);
      if (cls.length) p += '.' + cls.join('.');
      parts.unshift(p);
    }
    return parts.join(' > ');
  };

  // Text boxes: one rectangle per rendered line of every visible text node.
  const boxes = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let nodeIndex = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.textContent.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el || skip(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || Number(cs.opacity) < 0.1) continue;
    let hiddenAncestor = false;
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (Number(s.opacity) < 0.1 || s.visibility === 'hidden' || s.display === 'none') {
        hiddenAncestor = true;
        break;
      }
    }
    if (hiddenAncestor) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    nodeIndex += 1;
    for (const r of range.getClientRects()) {
      if (r.width < 2 || r.height < 2) continue;
      boxes.push({ node: nodeIndex, el, pinned: pinned(el), x: r.left + sx, y: r.top + sy, w: r.width, h: r.height, text: text.slice(0, 50) });
    }
  }

  const issues = [];
  const seenPairs = new Set();
  const live = boxes.filter((b) => !b.pinned);
  live.sort((a, b) => a.y - b.y);
  for (let i = 0; i < live.length; i++) {
    const a = live[i];
    for (let j = i + 1; j < live.length; j++) {
      const b = live[j];
      if (b.y > a.y + a.h) break; // sorted by top: nothing further down can overlap a
      if (a.node === b.node || a.el === b.el) continue;
      const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (ix > 4 && iy > 0.4 * Math.min(a.h, b.h)) {
        const key = [describe(a.el), describe(b.el)].sort().join('|');
        if (seenPairs.has(key)) continue;
        seenPairs.add(key);
        const x = Math.min(a.x, b.x);
        const y = Math.min(a.y, b.y);
        issues.push({
          type: 'text-overlap',
          texts: [a.text, b.text],
          elements: [describe(a.el), describe(b.el)],
          rect: { x: Math.round(x), y: Math.round(y), w: Math.round(Math.max(a.x + a.w, b.x + b.w) - x), h: Math.round(Math.max(a.y + a.h, b.y + b.h) - y) },
          boxes: [a, b].map((q) => ({ x: Math.round(q.x), y: Math.round(q.y), w: Math.round(q.w), h: Math.round(q.h) })),
        });
      }
    }
  }

  // Off-screen text (wider than the viewport, outside horizontal scrollers).
  const offscreen = new Set();
  for (const b of boxes) {
    if (b.pinned || offscreen.has(b.el)) continue;
    // Only text that is partly on screen: elements parked fully outside (honeypot fields) are intended.
    const partly = b.x < docW && b.x + b.w > 0;
    if (partly && (b.x + b.w > docW + 1 || b.x < -1) && !scrollerOrClip(b.el)) {
      offscreen.add(b.el);
      issues.push({ type: 'text-offscreen', texts: [b.text], elements: [describe(b.el)], rect: { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) } });
    }
  }

  // Clipped text: a box with overflow hidden/clip whose text doesn't fit (ellipsis and line-clamp are intended).
  const owners = new Set(boxes.map((b) => b.el));
  for (const el of owners) {
    for (let e = el, depth = 0; e && e !== document.body && depth < 3; e = e.parentElement, depth++) {
      const s = getComputedStyle(e);
      const clips = /(hidden|clip)/.test(s.overflowX) || /(hidden|clip)/.test(s.overflowY);
      if (!clips) continue;
      if (s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none' && s.webkitLineClamp !== '' && s.webkitLineClamp !== undefined) break;
      if (skip(e)) break;
      if (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2) {
        const r = e.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && r.height < 4 * innerHeight) {
          issues.push({ type: 'text-clipped', texts: [(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50)], elements: [describe(e)], rect: { x: Math.round(r.left + sx), y: Math.round(r.top + sy), w: Math.round(r.width), h: Math.round(r.height) } });
        }
      }
      break;
    }
  }
  return { checkedTextBoxes: boxes.length, issues };
}

// ---------- alignment ----------
// Rows and edges that look unbalanced: sequences (timelines, numbered steps, markers joined by a
// line) that reach one content edge but stop short of the other; blocks in one section whose left
// edges miss each other by 2-12 px; card grids with an orphan last row. A container (or ancestor)
// with data-align-ok is skipped: a deliberate, documented asymmetry.
function alignInPage() {
  const sx = window.scrollX;
  const sy = window.scrollY;
  const R = (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + sx, y: r.top + sy, w: r.width, h: r.height, r: r.right + sx, b: r.bottom + sy };
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    return el.checkVisibility ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true;
  };
  const transparent = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c);
  const boxed = (el) => {
    const s = getComputedStyle(el);
    const border = ['Top', 'Right', 'Bottom', 'Left'].some((k) => parseFloat(s[`border${k}Width`]) > 0 && s[`border${k}Style`] !== 'none' && !transparent(s[`border${k}Color`]));
    return !transparent(s.backgroundColor) || border || s.boxShadow !== 'none' || s.backgroundImage !== 'none';
  };
  const contentBox = (el) => {
    const r = R(el);
    const s = getComputedStyle(el);
    return { l: r.x + (parseFloat(s.paddingLeft) || 0) + (parseFloat(s.borderLeftWidth) || 0), r: r.r - (parseFloat(s.paddingRight) || 0) - (parseFloat(s.borderRightWidth) || 0) };
  };
  const describe = (el) => {
    const parts = [];
    for (let e = el, i = 0; e && e !== document.body && i < 3; e = e.parentElement, i++) {
      let p = e.tagName.toLowerCase();
      if (e.id) p += `#${e.id}`;
      const cls = [...e.classList].filter((c) => !/^astro-|^svelte-|^css-|^_/.test(c)).slice(0, 2);
      if (cls.length) p += '.' + cls.join('.');
      parts.unshift(p);
    }
    return parts.join(' > ');
  };
  const optedOut = (el) => !!el.closest('[data-align-ok], [data-overlap-ok]');
  const firstVisibleDescendant = (el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT);
    while (walker.nextNode()) {
      const n = walker.currentNode;
      if (visible(n) && n.children.length === 0) return n;
      if (visible(n) && n.textContent.trim() && getComputedStyle(n).display !== 'inline' && n.getBoundingClientRect().width < el.getBoundingClientRect().width * 0.6) return n;
    }
    return null;
  };
  // Thin line drawn with ::before/::after (a connector), resolved to page coordinates.
  const connector = (item) => {
    const out = [];
    for (const pseudo of ['::before', '::after']) {
      const s = getComputedStyle(item, pseudo);
      if (!s || s.content === 'none' || s.content === 'normal' || s.display === 'none') continue;
      if (s.position !== 'absolute') continue;
      const w = parseFloat(s.width);
      const h = parseFloat(s.height);
      if (!(h <= 6 || w <= 6)) continue;
      if (transparent(s.backgroundColor) && !(parseFloat(s.borderTopWidth) > 0)) continue;
      const r = R(item);
      const is = getComputedStyle(item);
      const bl = parseFloat(is.borderLeftWidth) || 0;
      const br = parseFloat(is.borderRightWidth) || 0;
      const left = parseFloat(s.left);
      const right = parseFloat(s.right);
      const x1 = Number.isFinite(left) ? r.x + bl + left : Number.isFinite(right) && Number.isFinite(w) ? r.r - br - right - w : r.x;
      const x2 = Number.isFinite(right) ? r.r - br - right : Number.isFinite(w) ? x1 + w : r.r;
      if (x2 - x1 > 6) out.push({ x: x1, r: x2 });
    }
    return out;
  };

  const issues = [];
  const all = [...document.body.querySelectorAll('*')].filter((el) => el.children.length >= 3 && visible(el) && !optedOut(el));

  // 1. Sequences (each visual row of a wrapping list is checked on its own).
  for (const box of all) {
    const children = [...box.children].filter(visible);
    if (children.length < 3) continue;
    const rows = [];
    for (const el of children) {
      const r = R(el);
      const row = rows.find((q) => Math.abs(q.top - r.y) <= 4);
      if (row) row.items.push(el);
      else rows.push({ top: r.y, items: [el] });
    }
    for (const { items } of rows) {
      if (items.length < 3) continue;
      const rects = items.map(R);
      if (!rects.every((r, i) => i === 0 || r.x >= rects[i - 1].x + rects[i - 1].w / 2)) continue;
      const leads = items.map(firstVisibleDescendant);
      if (leads.some((l) => !l)) continue;
      const lr = leads.map(R);
      const ws = lr.map((r) => r.w);
      const hs = lr.map((r) => r.h);
      if (Math.max(...ws) / Math.max(1, Math.min(...ws)) > 1.3 || Math.max(...hs) / Math.max(1, Math.min(...hs)) > 1.3) continue;
      if (lr.some((r, i) => r.w > rects[i].w * 0.6)) continue;
      const numbers = leads.map((l) => parseInt(l.textContent.trim(), 10));
      const numbered = Number.isFinite(numbers[0]) && numbers.every((n, i) => n === numbers[0] + i);
      const lines = items.flatMap(connector);
      if (!numbered && !lines.length) continue;
      const cb = contentBox(box);
      const width = cb.r - cb.l;
      const L = Math.min(...lr.map((r) => r.x), ...lines.map((l) => l.x));
      const Rr = Math.max(...lr.map((r) => r.r), ...lines.map((l) => l.r));
      const leftGap = Math.round(L - cb.l);
      const rightGap = Math.round(cb.r - Rr);
      const limit = Math.max(40, width * 0.04);
      const what = rows.length > 1 ? `a ${items.length}-step row of the sequence` : `the ${items.length}-step sequence`;
      let msg = null;
      if (leftGap <= 12 && rightGap > limit) msg = `${what} starts at the left content edge but ends ${rightGap}px short of the right edge`;
      else if (rightGap <= 12 && leftGap > limit) msg = `${what} ends at the right content edge but starts ${leftGap}px in from the left edge`;
      else if (leftGap > 12 && rightGap > 12 && Math.abs(leftGap - rightGap) > Math.max(32, width * 0.03)) msg = `${what} is off-centre: ${leftGap}px from the left edge, ${rightGap}px from the right`;
      if (msg) {
        const y = Math.min(...lr.map((r) => r.y));
        const h = Math.max(...lr.map((r) => r.b)) - y;
        issues.push({
          type: 'align-sequence',
          texts: [msg],
          elements: [describe(box)],
          rect: { x: Math.round(cb.l), y: Math.round(y), w: Math.round(width), h: Math.round(h) },
          boxes: [
            { x: Math.round(cb.l), y: Math.round(y), w: Math.round(width), h: Math.round(h) },
            { x: Math.round(L), y: Math.round(y), w: Math.round(Rr - L), h: Math.round(h) },
          ],
        });
        break; // one report per list
      }
    }
  }

  // 2. Orphan last row in a grid of equal items.
  for (const box of all) {
    const s = getComputedStyle(box);
    if (!(s.display.includes('grid') || (s.display.includes('flex') && s.flexWrap === 'wrap'))) continue;
    const items = [...box.children].filter(visible);
    if (items.length < 4) continue;
    const rects = items.map(R);
    const ws = rects.map((r) => r.w);
    if (Math.max(...ws) / Math.max(1, Math.min(...ws)) > 1.1) continue;
    const rows = [];
    for (const r of rects) {
      const row = rows.find((q) => Math.abs(q.y - r.y) <= 4);
      if (row) row.n += 1;
      else rows.push({ y: r.y, n: 1, x: r.x });
    }
    if (rows.length < 2) continue;
    const first = rows[0].n;
    const last = rows.at(-1);
    if (first >= 3 && last.n < first && last.n <= Math.floor(first / 2)) {
      const cb = contentBox(box);
      const lastRects = rects.filter((r) => Math.abs(r.y - last.y) <= 4);
      if (Math.abs(lastRects[0].x - cb.l) > 12) continue; // already centred or placed on purpose
      const b = R(box);
      issues.push({
        type: 'align-orphan-row',
        texts: [`the last row holds ${last.n} of ${first} items and leaves the rest of the row empty`],
        elements: [describe(box)],
        rect: { x: Math.round(b.x), y: Math.round(last.y), w: Math.round(b.w), h: Math.round(Math.max(...lastRects.map((r) => r.h))) },
      });
    }
  }

  // 3. Near-miss left edges inside a section (same box context).
  const sections = [...document.querySelectorAll('main > *, body > header, body > footer, section')].filter((el) => visible(el) && !optedOut(el));
  const seen = new Set();
  for (const sec of sections) {
    const groups = new Map();
    for (const el of sec.querySelectorAll('h1, h2, h3, h4, p, ul, ol, blockquote, figure, img, picture, video, table, form, a, button')) {
      if (!visible(el) || optedOut(el)) continue;
      const s = getComputedStyle(el);
      if (s.position === 'absolute' || s.position === 'fixed' || s.position === 'sticky') continue;
      if (s.display === 'inline' && !['IMG'].includes(el.tagName)) continue;
      if (s.textAlign === 'center' || s.textAlign === 'right' || s.textAlign === 'end') continue;
      const r = R(el);
      if (r.w < 60) continue;
      let ctx = el.parentElement;
      while (ctx && ctx !== sec && !boxed(ctx)) ctx = ctx.parentElement;
      // Elements centred in their parent are not edge-aligned on purpose.
      const parent = contentBox(el.parentElement);
      if (Math.abs(r.x - parent.l - (parent.r - r.r)) <= 2 && r.x - parent.l > 12) continue;
      const key = ctx || sec;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ el, x: Math.round(r.x), r });
    }
    for (const list of groups.values()) {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          const d = Math.abs(a.x - b.x);
          if (d < 2 || d > 12) continue;
          if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
          const key = [describe(a.el), describe(b.el)].sort().join('|');
          if (seen.has(key)) continue;
          seen.add(key);
          const x = Math.min(a.r.x, b.r.x);
          const y = Math.min(a.r.y, b.r.y);
          issues.push({
            type: 'align-near-miss',
            texts: [`left edges ${a.x}px and ${b.x}px: ${d}px apart, which reads as a mistake rather than an offset`],
            elements: [describe(a.el), describe(b.el)],
            rect: { x: Math.round(x), y: Math.round(y), w: Math.round(Math.max(a.r.r, b.r.r) - x), h: Math.round(Math.max(a.r.b, b.r.b) - y) },
            boxes: [a.r, b.r].map((q) => ({ x: Math.round(q.x), y: Math.round(q.y), w: Math.round(q.w), h: Math.round(q.h) })),
          });
        }
      }
    }
  }
  return issues;
}

// ---------- media ----------
// Every visual renders (borrowed from Taste Skill's house rule 2): an image that finished loading
// with no pixels (broken URL, wrong path, blocked by CSP) leaves an empty box on the page.
function mediaInPage() {
  const sx = window.scrollX;
  const sy = window.scrollY;
  const issues = [];
  for (const img of document.images) {
    const r = img.getBoundingClientRect();
    // A broken image with alt text collapses to the size of its alt text, so only 1-3 px pixels are skipped.
    if (r.width < 4 && r.height < 4) continue;
    if (img.closest('[aria-hidden="true"][data-optional-media]')) continue;
    const vis = img.checkVisibility ? img.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true;
    if (!vis) continue;
    if (img.complete && img.naturalWidth === 0) {
      issues.push({
        type: 'media-broken',
        texts: [`image did not load: ${(img.currentSrc || img.src || '(no src)').slice(0, 120)}`],
        elements: [img.alt ? `img[alt="${img.alt.slice(0, 40)}"]` : 'img'],
        rect: { x: Math.round(r.left + sx), y: Math.round(r.top + sy), w: Math.round(r.width), h: Math.round(r.height) },
      });
    }
  }
  return issues;
}

export async function checkLayout(page) {
  const text = await page.evaluate(inPage);
  const alignment = await page.evaluate(alignInPage);
  const media = await page.evaluate(mediaInPage);
  return { checkedTextBoxes: text.checkedTextBoxes, issues: [...text.issues, ...alignment, ...media] };
}

// Draws red/blue frames around each issue and saves a crop of the area.
export async function cropIssues(page, issues, outDir, prefix, max = 16) {
  await mkdir(outDir, { recursive: true });
  const files = [];
  const size = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
  for (const [k, issue] of issues.slice(0, max).entries()) {
    const frames = issue.boxes || [issue.rect];
    await page.evaluate((list) => {
      for (const [i, b] of list.entries()) {
        const d = document.createElement('div');
        d.setAttribute('data-layout-check', '');
        d.style.cssText = `position:absolute;left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;outline:3px solid ${i ? '#0057ff' : '#ff0033'};z-index:2147483647;pointer-events:none;`;
        document.body.appendChild(d);
      }
    }, frames);
    const m = 48;
    const x = Math.max(0, issue.rect.x - m);
    const y = Math.max(0, issue.rect.y - m);
    const clip = { x, y, width: Math.min(size.w - x, issue.rect.w + 2 * m), height: Math.min(size.h - y, Math.min(900, issue.rect.h + 2 * m)) };
    const file = path.join(outDir, `${prefix}-issue-${String(k + 1).padStart(2, '0')}.png`);
    if (clip.width > 0 && clip.height > 0) {
      await page.screenshot({ path: file, clip, fullPage: true });
      files.push(file);
      issue.crop = path.basename(file);
    }
    await page.evaluate(() => document.querySelectorAll('[data-layout-check]').forEach((n) => n.remove()));
  }
  return files;
}
