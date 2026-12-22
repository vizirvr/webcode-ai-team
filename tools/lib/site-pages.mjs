// Finds every page of a running site: sitemap.xml (if any) plus same-site links followed from the
// home page. Shared by snapshot-site.mjs (full-page screenshots) and record-site.mjs (video).
import { newPage, open, VIEWPORTS } from './browser.mjs';

const ASSET = /\.(png|jpe?g|webp|avif|gif|svg|pdf|zip|xml|txt|json|ico|css|js|woff2?|mp4|webm)$/i;

// Absolute same-origin page URL without hash and query, or null for assets and other origins.
export function normalise(href, base) {
  try {
    const u = new URL(href, base);
    if (u.origin !== base.origin) return null;
    if (ASSET.test(u.pathname)) return null;
    if (/^\/(api|_astro|_next)\//.test(u.pathname)) return null;
    u.hash = '';
    u.search = '';
    return u.href;
  } catch {
    return null;
  }
}

// One page per path: /privacy, /privacy/ and /privacy/index.html are the same page.
export const pageKey = (href) => new URL(href).pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/\/+$/, '') || '/';

// File-safe page name: "/" → home, "/a/b/" → a-b.
export function pageName(href) {
  const p = new URL(href).pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/^\/|\/$/g, '');
  return p ? p.replace(/[^\w-]+/g, '-').toLowerCase() : 'home';
}

async function sitemapUrls(page, base) {
  const found = [];
  for (const file of ['sitemap-index.xml', 'sitemap.xml']) {
    try {
      const res = await page.request.get(new URL(file, base).href);
      if (!res.ok()) continue;
      const xml = await res.text();
      const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
      for (const loc of locs) {
        if (/\.xml$/.test(loc)) {
          // nested sitemap: fetch it from the local origin, whatever origin the file names
          const local = new URL(new URL(loc).pathname, base).href;
          const sub = await page.request.get(local).catch(() => null);
          if (sub?.ok()) for (const m of (await sub.text()).matchAll(/<loc>([^<]+)<\/loc>/g)) found.push(new URL(new URL(m[1].trim()).pathname, base).href);
        } else found.push(new URL(new URL(loc).pathname, base).href);
      }
      if (found.length) break;
    } catch {
      /* no sitemap */
    }
  }
  return found;
}

// Returns [{ href, title, name }] in discovery order (home first), at most `max` pages.
// `only` (list of paths such as "/", "/uslugi") limits the result to those pages, in that order.
export async function discoverPages(browser, base, { max = 60, only = [] } = {}) {
  const probe = await newPage(browser, VIEWPORTS.desktop, { reducedMotion: 'reduce' });
  const list = [];
  try {
    const seed = only.length ? only.map((p) => normalise(p, base)) : [normalise(base.href, base), ...(await sitemapUrls(probe, base)).map((h) => normalise(h, base))];
    const queue = seed.filter(Boolean);
    const seen = new Set();
    const captured = new Set();
    while (queue.length && list.length < max) {
      const href = queue.shift();
      if (seen.has(pageKey(href))) continue;
      seen.add(pageKey(href));
      const res = await open(probe, href).catch(() => null);
      if (!res || res.status() >= 400) continue;
      const finalUrl = normalise(probe.url(), base) || href;
      if (captured.has(pageKey(finalUrl))) continue; // a redirect to a page already listed
      captured.add(pageKey(finalUrl));
      seen.add(pageKey(finalUrl));
      list.push({ href: finalUrl, title: await probe.title() });
      if (only.length) continue; // explicit list: don't follow links
      const links = await probe.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.href));
      for (const l of links.map((h) => normalise(h, base))) if (l && !seen.has(pageKey(l))) queue.push(l);
    }
  } finally {
    await probe.context().close().catch(() => {});
  }
  const names = new Set();
  for (const p of list) {
    let name = pageName(p.href);
    while (names.has(name)) name += '-2';
    names.add(name);
    p.name = name;
  }
  return list;
}
