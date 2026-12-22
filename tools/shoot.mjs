#!/usr/bin/env node
// Screenshots of YOUR page (a prototype file or a running site) for self-critique and QA.
//   node tools/shoot.mjs <file.html|url> [--out dir] [--segments 4] [--mobile-segments 3]
//        [--widths 390,768,1024,1280,1440,1920] [--quick] [--strict]
// Writes desktop-1440-01.png …, mobile-390-01.png …, shoot.json (console errors, measured signals,
// layout issues), and layout-<width>-issue-NN.png crops with the problem framed in red/blue.
// Layout check: overlapping, clipped or off-screen text at every width (reduced motion, so reveal
// animations show their final state). --quick checks only 390 and 1440; --strict exits 1 on issues.
import path from 'node:path';
import { launch, newPage, open, toUrl, captureSegments, extractSignals, scrollToTop, wheelThrough, writeJson, parseArgs, list, VIEWPORTS } from './lib/browser.mjs';
import { checkLayout, cropIssues, LAYOUT_WIDTHS } from './lib/layout.mjs';

const { positional, flags } = parseArgs(process.argv.slice(2));
const target = positional[0];
if (!target) {
  console.error('usage: node tools/shoot.mjs <file.html|url> [--out dir] [--segments 4] [--mobile-segments 3]');
  process.exit(1);
}
const url = toUrl(target);
const outDir = path.resolve(flags.out ? String(flags.out) : target.startsWith('http') ? 'shots' : path.join(path.dirname(target), 'shots'));
const browser = await launch();
try {
  const desk = await newPage(browser, VIEWPORTS.desktop);
  const res = await open(desk, url);
  const desktop = await captureSegments(desk, outDir, 'desktop-1440', { segments: Number(flags.segments || 4), type: 'png' });
  await scrollToTop(desk);
  const signals = await extractSignals(desk);
  const overflowX = await desk.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  const mob = await newPage(browser, VIEWPORTS.mobile);
  await open(mob, url);
  const mobile = await captureSegments(mob, outDir, 'mobile-390', { segments: Number(flags['mobile-segments'] || 3), type: 'png' });
  const mobileOverflowX = await mob.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);

  // Layout check at several widths.
  const widths = flags.quick ? [390, 1440] : list(flags.widths).map(Number).filter(Boolean).length ? list(flags.widths).map(Number) : LAYOUT_WIDTHS;
  const layout = { widths, issues: [], checkedTextBoxes: {} };
  layout.failed = [];
  for (const width of widths) {
    const page = await newPage(browser, { width, height: width < 768 ? 844 : 900, mobile: width < 1024 }, { reducedMotion: 'reduce' });
    try {
      await open(page, url);
      await wheelThrough(page, { maxSteps: 30, pause: 150 });
      await scrollToTop(page);
      const result = await checkLayout(page);
      layout.checkedTextBoxes[width] = result.checkedTextBoxes;
      const issues = result.issues.map((i) => ({ width, ...i }));
      await cropIssues(page, issues, outDir, `layout-${width}`);
      layout.issues.push(...issues);
    } catch (err) {
      layout.failed.push({ width, error: String(err.message || err).split('\n')[0] });
    } finally {
      await page.context().close().catch(() => {});
    }
  }

  const report = {
    url,
    status: res?.status() ?? null,
    shotAt: new Date().toISOString(),
    files: { desktop: desktop.map((f) => path.basename(f)), mobile: mobile.map((f) => path.basename(f)) },
    consoleErrors: [...desk.consoleErrors, ...mob.consoleErrors],
    horizontalOverflow: { desktop: overflowX, mobile: mobileOverflowX },
    layout,
    signals,
  };
  await writeJson(path.join(outDir, 'shoot.json'), report);
  console.log(`shots in ${outDir}`);
  for (const f of [...desktop, ...mobile]) console.log(`  ${path.basename(f)}`);
  console.log(`console errors: ${report.consoleErrors.length}${report.consoleErrors.length ? '\n  ' + report.consoleErrors.slice(0, 5).join('\n  ') : ''}`);
  if (overflowX || mobileOverflowX) console.log(`! horizontal overflow: desktop ${overflowX}, mobile ${mobileOverflowX}`);
  const t = signals.type;
  console.log(`measured type: display ${t.display?.family ?? '-'} ${t.display?.size ?? ''} | body ${t.body?.family ?? '-'} ${t.body?.size ?? ''}`);
  console.log('Fonts actually loaded:', signals.loadedFonts.join(', ') || 'none (check @font-face paths)');
  if (layout.issues.length) {
    // The same problem at several widths is listed once, with all its widths.
    const groups = new Map();
    for (const i of layout.issues) {
      const key = `${i.type}|${i.elements.join('×')}`;
      if (!groups.has(key)) groups.set(key, { ...i, widths: [], crops: [] });
      const g = groups.get(key);
      g.widths.push(i.width);
      if (i.crop) g.crops.push(i.crop);
    }
    console.log(`! layout issues: ${groups.size} distinct (${layout.issues.length} across widths ${widths.join(', ')})`);
    for (const g of [...groups.values()].slice(0, 20)) {
      console.log(`  ${g.type} at ${g.widths.join('/')}px: "${g.texts.join('" × "')}" — ${g.elements.join(' × ')} — see ${g.crops[0] ?? 'shoot.json'}`);
    }
    if (groups.size > 20) console.log(`  … ${groups.size - 20} more in shoot.json`);
  } else console.log(`layout check: no overlapping, clipped or off-screen text and no alignment problems at ${widths.join(', ')} px`);
  if (layout.failed.length) console.log(`! layout check could not run at: ${layout.failed.map((f) => `${f.width}px (${f.error})`).join(', ')}`);
  if (flags.strict && (layout.issues.length || layout.failed.length)) process.exitCode = 1;
} finally {
  await browser.close();
}
