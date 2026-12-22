// Shared Playwright helpers for the inspiration tool, shoot.mjs and fingerprint.mjs.
// Loaded through createRequire so a globally installed Playwright (NODE_PATH) also works.
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const require = createRequire(import.meta.url);

function loadPlaywright() {
  try {
    return require('playwright');
  } catch {
    console.error('Playwright is not installed. Run once:  cd tools && npm install && npx playwright install chromium');
    process.exit(2);
  }
}

// The user agent must match the real engine version, otherwise some sites answer 403.
function userAgent(browser, mobile) {
  const major = String(browser.version()).split('.')[0] || '141';
  return mobile
    ? `Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Mobile Safari/537.36`
    : `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`;
}

export const VIEWPORTS = {
  desktop: { width: 1440, height: 900, mobile: false },
  mobile: { width: 390, height: 844, mobile: true },
};

// Uses Playwright's own Chromium if it was downloaded (npm run setup); otherwise falls back to
// an installed Google Chrome or Microsoft Edge (Edge ships with Windows 10/11).
// Force one with PW_CHANNEL=chrome or PW_CHANNEL=msedge.
export async function launch(extraArgs = []) {
  const { chromium } = loadPlaywright();
  const forced = process.env.PW_CHANNEL;
  const attempts = forced ? [{ channel: forced }] : [{}, { channel: 'chrome' }, { channel: 'msedge' }];
  let lastError;
  for (const options of attempts) {
    try {
      return await chromium.launch({ args: ['--disable-dev-shm-usage', ...extraArgs], ...options });
    } catch (err) {
      lastError = err;
      if (!/executable doesn't exist|is not found|not found at|install/i.test(String(err.message))) throw err;
    }
  }
  console.error('No browser found: install Google Chrome or Microsoft Edge, or run  cd tools && npm run setup');
  throw lastError;
}

export async function newPage(browser, viewport, extra = {}) {
  const context = await browser.newContext({
    ...extra,
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: extra.deviceScaleFactor ?? 1,
    isMobile: viewport.mobile,
    hasTouch: viewport.mobile,
    userAgent: userAgent(browser, viewport.mobile),
    locale: 'ru-RU',
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 300));
  });
  page.on('pageerror', (err) => consoleErrors.push(String(err).slice(0, 300)));
  page.consoleErrors = consoleErrors;
  return page;
}

export function toUrl(target) {
  if (/^https?:\/\//i.test(target) || target.startsWith('file:')) return target;
  if (/^(localhost|127\.0\.0\.1|\[::1\]|[\w.-]+):\d+(\/.*)?$/i.test(target)) return `http://${target}`;
  if (/^[\w.-]+\.[a-z]{2,}(\/.*)?$/i.test(target) && !target.endsWith('.html')) return `https://${target}`;
  return new URL(`file://${path.resolve(target).replace(/\\/g, '/')}`).href;
}

export async function open(page, url, { timeout = 45000 } = {}) {
  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout });
  await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(1200);
  await dismissOverlays(page);
  await page.waitForTimeout(500);
  return response;
}

// Clicks the first short "accept / agree / enter" control: closes most cookie banners and entry gates.
export async function dismissOverlays(page) {
  return page
    .evaluate(() => {
      const re =
        /^(accept|allow|agree|i agree|got it|ok|okay|enter|close|dismiss|принять|принимаю|согласен|согласна|понятно|хорошо|разрешить|закрыть|войти)\b/i;
      const sameDocument = (a) => !a.getAttribute('href') || /^(#|javascript:)/i.test(a.getAttribute('href'));
      const nodes = [
        ...document.querySelectorAll('button, [role="button"], input[type="button"]'),
        ...[...document.querySelectorAll('a')].filter(sameDocument),
      ];
      for (const node of nodes) {
        const text = (node.innerText || node.value || node.getAttribute('aria-label') || '').trim();
        const rect = node.getBoundingClientRect();
        if (text.length > 0 && text.length < 30 && re.test(text) && rect.width > 0 && rect.height > 0) {
          node.click();
          return text;
        }
      }
      return null;
    })
    .catch(() => null);
}

// Waits (max ~4.5 s) while the first screen is still a preloader: almost no text or images visible.
export async function settle(page) {
  for (let i = 0; i < 3; i++) {
    const content = await page
      .evaluate(() => {
        let n = 0;
        for (const el of document.body.querySelectorAll('h1, h2, h3, p, a, img, video, canvas, button')) {
          const r = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          if (r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0 && s.visibility !== 'hidden' && Number(s.opacity) > 0.2) n += 1;
        }
        return n;
      })
      .catch(() => 99);
    if (content >= 4) return;
    await page.waitForTimeout(1500);
  }
}

// Makes lazy images in the viewport load and waits for them (max ~4 s).
export async function waitForImages(page, timeout = 4000) {
  await page
    .evaluate(async (ms) => {
      for (const img of document.images) if (img.loading === 'lazy') img.loading = 'eager';
      const inView = [...document.images].filter((i) => {
        const r = i.getBoundingClientRect();
        return r.bottom > 0 && r.top < innerHeight && r.width > 40;
      });
      const pending = inView.filter((i) => !i.complete).map((i) => new Promise((res) => {
        i.addEventListener('load', res, { once: true });
        i.addEventListener('error', res, { once: true });
      }));
      await Promise.race([Promise.all(pending), new Promise((r) => setTimeout(r, ms))]);
    }, timeout)
    .catch(() => {});
  await page.waitForTimeout(350);
}

async function scrollY(page) {
  return page.evaluate(() => Math.round(window.scrollY || document.scrollingElement?.scrollTop || 0)).catch(() => 0);
}

// Scrolls with the mouse wheel (this also drives smooth-scroll libraries and reveal animations)
// and calls onStep after every step. Stops when the page stops moving.
export async function wheelThrough(page, { maxSteps = 24, stepRatio = 0.85, pause = 450, onStep } = {}) {
  const vh = page.viewportSize()?.height ?? 900;
  await page.mouse.move((page.viewportSize()?.width ?? 1440) / 2, vh / 2);
  let still = 0;
  let last = await scrollY(page);
  let steps = 0;
  for (; steps < maxSteps; steps++) {
    await page.mouse.wheel(0, Math.round(vh * stepRatio));
    await page.waitForTimeout(pause);
    const now = await scrollY(page);
    if (onStep) await onStep(steps, now);
    if (now === last) {
      still += 1;
      if (still >= 2) break;
    } else still = 0;
    last = now;
  }
  return steps;
}

export async function scrollToTop(page) {
  await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
  await page.keyboard.press('Home').catch(() => {});
  await page.waitForTimeout(600);
}

// Captures `segments` viewport screenshots spread from top to footer in ONE wheel pass:
// every step is shot into memory, then evenly spaced frames (first and last included) are saved.
export async function captureSegments(page, outDir, prefix, { segments = 4, type = 'jpeg', quality = 72, maxSteps = 24, introWait = 0 } = {}) {
  await mkdir(outDir, { recursive: true });
  const ext = type === 'png' ? 'png' : 'jpg';
  const opts = type === 'png' ? { type: 'png' } : { type: 'jpeg', quality };
  await scrollToTop(page);
  if (introWait) await page.waitForTimeout(introWait); // let intro animations and preloaders finish
  await settle(page);
  await waitForImages(page, 3000);
  const frames = [await page.screenshot(opts)];
  if (segments > 1) {
    await wheelThrough(page, {
      maxSteps,
      pause: 350,
      onStep: async () => {
        await waitForImages(page, 800);
        frames.push(await page.screenshot(opts));
      },
    });
  }
  const pick = new Set([0]);
  const count = Math.min(segments, frames.length);
  for (let i = 1; i < count; i++) pick.add(Math.round((i * (frames.length - 1)) / (count - 1)));
  const files = [];
  let n = 0;
  for (const index of [...pick].sort((a, b) => a - b)) {
    n += 1;
    const file = path.join(outDir, `${prefix}-${String(n).padStart(2, '0')}.${ext}`);
    await writeFile(file, frames[index]);
    files.push(file);
  }
  return files;
}

// Font family names as registered by Fontsource variable packages end in " Variable".
export function normalizeFamily(name) {
  return name ? String(name).replace(/["']/g, '').replace(/\s+Variable$/i, '').trim() : name;
}

// Measurable design signals of the page as rendered. Not a score: raw facts for the art director.
export async function extractSignals(page) {
  return page.evaluate(() => {
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05;
    };
    const typeOf = (selector) => {
      const el = [...document.querySelectorAll(selector)].find(visible);
      if (!el) return null;
      const s = getComputedStyle(el);
      return {
        family: s.fontFamily.split(',')[0].replace(/["']/g, '').trim(),
        stack: s.fontFamily,
        size: s.fontSize,
        weight: s.fontWeight,
        lineHeight: s.lineHeight,
        transform: s.textTransform,
        letterSpacing: s.letterSpacing,
      };
    };
    const toHex = (value) => {
      const m = value.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const parts = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      if (parts.length === 4 && parts[3] < 0.5) return null;
      return '#' + parts.slice(0, 3).map((n) => Math.round(n).toString(16).padStart(2, '0')).join('');
    };
    const describe = (el) => {
      const s = getComputedStyle(el);
      return { family: s.fontFamily.split(',')[0].replace(/["']/g, '').trim(), size: s.fontSize, weight: s.fontWeight, transform: s.textTransform, letterSpacing: s.letterSpacing };
    };
    const ownText = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
    // Largest visible text in the first viewport = the real display type, whatever its tag.
    let display = null;
    let displaySize = 0;
    // Most used text style in running copy = the real body type.
    const bodyTally = new Map();
    for (const el of [...document.body.querySelectorAll('*')].slice(0, 4000)) {
      const t = ownText(el);
      if (t.length < 2 || !visible(el)) continue;
      const r = el.getBoundingClientRect();
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (r.top < innerHeight && r.bottom > 0 && size > displaySize) {
        displaySize = size;
        display = { ...describe(el), sample: t.slice(0, 40) };
      }
      if (t.length > 40) {
        const d = describe(el);
        const key = `${d.family}|${d.size}|${d.weight}`;
        bodyTally.set(key, (bodyTally.get(key) || 0) + t.length);
      }
    }
    const bodyKey = [...bodyTally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    const runningText = bodyKey ? { family: bodyKey.split('|')[0], size: bodyKey.split('|')[1], weight: bodyKey.split('|')[2] } : null;
    const bg = new Map();
    const fg = new Map();
    const pageArea = Math.max(1, document.documentElement.scrollWidth * document.documentElement.scrollHeight);
    const all = [...document.body.querySelectorAll('*')].slice(0, 4000);
    bg.set(toHex(getComputedStyle(document.body).backgroundColor) || '#ffffff', pageArea * 0.5);
    for (const el of all) {
      if (!visible(el)) continue;
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const b = toHex(s.backgroundColor);
      if (b) bg.set(b, (bg.get(b) || 0) + r.width * r.height);
      const ownText = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
      if (ownText.length > 1) {
        const c = toHex(s.color);
        if (c) fg.set(c, (fg.get(c) || 0) + ownText.length);
      }
    }
    const top = (map, n) =>
      [...map.entries()].filter(([k]) => k).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);

    const header = document.querySelector('header') || document.querySelector('nav')?.parentElement;
    const hs = header ? getComputedStyle(header) : null;
    const media = [...document.querySelectorAll('img, video, canvas')].filter((el) => {
      const r = el.getBoundingClientRect();
      return visible(el) && r.width * r.height > innerWidth * innerHeight * 0.02;
    });
    const mediaArea = Math.min(pageArea, media.reduce((sum, el) => {
      const r = el.getBoundingClientRect();
      return sum + r.width * r.height;
    }, 0));
    const buttons = [...document.querySelectorAll('button, a[class*="btn"], a[class*="button"], [role="button"]')].filter(visible);
    const radii = [...new Set(buttons.slice(0, 20).map((b) => getComputedStyle(b).borderRadius))].slice(0, 5);
    const sections = document.querySelectorAll('main > section, main > div > section, body > section, [data-section], section').length;
    const w = window;
    const hasCanvas = !!document.querySelector('canvas');
    return {
      title: document.title,
      lang: document.documentElement.lang || null,
      type: {
        h1: typeOf('h1'),
        h2: typeOf('h2'),
        display,
        body: runningText || typeOf('main p, p'),
        nav: typeOf('nav a, header a'),
        button: typeOf('button, a[class*="btn"], a[class*="button"]'),
      },
      loadedFonts: [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, '')))].slice(0, 12),
      colors: { backgrounds: top(bg, 6), text: top(fg, 4) },
      header: hs ? { position: hs.position, height: Math.round(header.getBoundingClientRect().height) } : null,
      layout: {
        pageHeight: document.documentElement.scrollHeight,
        sections,
        mediaShare: Math.round((mediaArea / pageArea) * 100) / 100,
        buttonRadii: radii,
      },
      tech: {
        webgl: hasCanvas,
        video: !!document.querySelector('video'),
        gsap: !!w.gsap,
        three: !!w.THREE,
        lenis: document.documentElement.classList.contains('lenis') || !!w.lenis,
        webflow: !!w.Webflow,
        framer: !!document.querySelector('[data-framer-name], [data-framer-component-type]'),
        tilda: !!document.querySelector('.t-records, #allrecords'),
        next: !!w.__NEXT_DATA__ || !!document.querySelector('script[src*="/_next/"]'),
        astro: !!document.querySelector('astro-island, [data-astro-cid], [class*="astro-"]'),
        wordpress: !!document.querySelector('link[href*="wp-content"], script[src*="wp-content"]'),
      },
    };
  });
}

export async function writeJson(file, data) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

const BOOLEAN_FLAGS = new Set(['force', 'append', 'help', 'quick', 'strict', 'png', 'clean', 'webm']);

export function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (BOOLEAN_FLAGS.has(key) || next === undefined || next.startsWith('--')) flags[key] = true;
      else {
        flags[key] = flags[key] === undefined ? next : [].concat(flags[key], next);
        i += 1;
      }
    } else positional.push(arg);
  }
  return { positional, flags };
}

export function list(value) {
  if (value === undefined || value === true) return [];
  return [].concat(value).flatMap((v) => String(v).split(',')).map((v) => v.trim()).filter(Boolean);
}
