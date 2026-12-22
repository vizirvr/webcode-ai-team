// OKLCH palette generation with sRGB gamut mapping and WCAG contrast checks.

function oklchToLinear(L, C, h) {
  const r = (h * Math.PI) / 180;
  const a = C * Math.cos(r);
  const b = C * Math.sin(r);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const inGamut = (rgb) => rgb.every((v) => v >= -0.0001 && v <= 1.0001);
const gamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

// Lowers chroma until the colour fits in sRGB.
export function oklch(L, C, h) {
  let c = C;
  let lin = oklchToLinear(L, c, h);
  while (!inGamut(lin) && c > 0) {
    c = Math.max(0, c - 0.005);
    lin = oklchToLinear(L, c, h);
  }
  const hex = '#' + lin.map((v) => Math.round(Math.min(1, Math.max(0, gamma(v))) * 255).toString(16).padStart(2, '0')).join('');
  return { hex, oklch: `oklch(${(L * 100).toFixed(1)}% ${c.toFixed(3)} ${Math.round(h)})`, L, C: c, h, lin };
}

function luminance(color) {
  const [r, g, b] = color.lin.map((v) => Math.min(1, Math.max(0, v)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// Moves the lightness of `fg` away from `bg` until the ratio is reached.
function ensureContrast(fg, bg, ratio) {
  let c = fg;
  const darker = luminance(bg) > 0.18;
  for (let i = 0; i < 60 && contrast(c, bg) < ratio; i++) {
    const L = Math.min(0.99, Math.max(0.02, c.L + (darker ? -0.015 : 0.015)));
    c = oklch(L, c.C, c.h);
  }
  return c;
}

const wrap = (h) => ((h % 360) + 360) % 360;

// One attempt; makePalette below retries until every contrast check passes.
function attempt(strategy, theme, rand) {
  const r = (min, max) => min + (max - min) * rand();
  const h = r(0, 360);
  let bg, surface, ink, muted, accent, accent2, accent3;
  const dark = theme === 'dark' || strategy === 'deep-dark';
  const field = theme === 'colour-field' && strategy !== 'ink-on-colour';

  switch (strategy) {
    case 'duotone': {
      const h2 = wrap(h + r(150, 210));
      bg = dark ? oklch(r(0.18, 0.24), r(0.03, 0.06), h) : oklch(r(0.93, 0.97), r(0.02, 0.05), h);
      accent = oklch(dark ? r(0.7, 0.8) : r(0.5, 0.6), r(0.14, 0.2), h2);
      accent2 = oklch(dark ? r(0.55, 0.65) : r(0.35, 0.45), r(0.1, 0.16), h);
      break;
    }
    case 'earth': {
      const he = r(35, 115);
      bg = dark ? oklch(r(0.2, 0.26), r(0.02, 0.04), he) : oklch(r(0.91, 0.96), r(0.015, 0.035), he);
      accent = oklch(r(0.45, 0.62), r(0.07, 0.12), wrap(he + r(-25, 25)));
      accent2 = oklch(r(0.45, 0.6), r(0.04, 0.08), wrap(he + r(60, 100)));
      break;
    }
    case 'high-chroma': {
      bg = dark ? oklch(r(0.16, 0.22), r(0.02, 0.05), h) : oklch(r(0.95, 0.99), r(0.01, 0.03), h);
      accent = oklch(r(0.6, 0.72), r(0.22, 0.3), wrap(h + r(0, 40)));
      accent2 = oklch(r(0.75, 0.88), r(0.16, 0.24), wrap(h + r(100, 160)));
      break;
    }
    case 'pastel': {
      bg = dark ? oklch(r(0.22, 0.27), r(0.03, 0.05), h) : oklch(r(0.94, 0.97), r(0.02, 0.04), h);
      accent = oklch(r(0.78, 0.86), r(0.07, 0.11), wrap(h + r(30, 90)));
      accent2 = oklch(r(0.8, 0.88), r(0.06, 0.1), wrap(h + r(150, 220)));
      break;
    }
    case 'ink-on-colour': {
      if (theme === 'dark') {
        // A dark saturated field with light ink of the same hue.
        bg = oklch(r(0.27, 0.36), r(0.08, 0.13), h);
        accent = oklch(r(0.85, 0.92), r(0.06, 0.1), h);
        accent2 = oklch(r(0.6, 0.7), r(0.1, 0.15), wrap(h + 30));
      } else {
        bg = oklch(r(0.7, 0.86), r(0.1, 0.16), h);
        accent = oklch(r(0.2, 0.3), r(0.05, 0.09), h);
        accent2 = oklch(r(0.92, 0.97), r(0.02, 0.05), h);
      }
      break;
    }
    case 'deep-dark': {
      bg = oklch(r(0.14, 0.2), r(0.015, 0.04), h);
      accent = oklch(r(0.72, 0.86), r(0.14, 0.22), wrap(h + r(120, 240)));
      accent2 = oklch(r(0.5, 0.6), r(0.06, 0.1), h);
      break;
    }
    case 'primary-triad': {
      bg = dark ? oklch(r(0.16, 0.2), 0.01, h) : oklch(r(0.94, 0.98), r(0.01, 0.025), wrap(h + 60));
      accent = oklch(r(0.55, 0.65), r(0.18, 0.24), h);
      accent2 = oklch(r(0.75, 0.85), r(0.14, 0.18), wrap(h + 120));
      accent3 = oklch(r(0.45, 0.55), r(0.14, 0.18), wrap(h + 240));
      break;
    }
    case 'photo-derived': {
      bg = dark ? oklch(r(0.17, 0.22), 0.012, h) : oklch(r(0.95, 0.98), 0.008, h);
      accent = oklch(r(0.5, 0.65), r(0.08, 0.14), h);
      accent2 = oklch(r(0.6, 0.7), r(0.04, 0.08), wrap(h + 40));
      break;
    }
    case 'mono-accent':
    default: {
      bg = dark ? oklch(r(0.14, 0.2), r(0.005, 0.02), h) : oklch(r(0.96, 0.99), r(0.003, 0.012), h);
      accent = oklch(dark ? r(0.68, 0.82) : r(0.5, 0.62), r(0.15, 0.24), wrap(h + r(90, 270)));
      accent2 = oklch(dark ? r(0.3, 0.38) : r(0.88, 0.93), r(0.01, 0.03), h);
      break;
    }
  }
  if (field) bg = oklch(r(0.72, 0.86), r(0.1, 0.15), h);
  const bgDark = luminance(bg) < 0.18;
  surface = surface || oklch(Math.min(0.99, Math.max(0.05, bg.L + (bgDark ? 0.06 : -0.04))), bg.C, bg.h);
  ink = ensureContrast(oklch(bgDark ? 0.96 : 0.2, Math.min(0.03, bg.C + 0.01), bg.h), bg, 7);
  muted = ensureContrast(oklch(bgDark ? 0.75 : 0.45, Math.min(0.03, bg.C), bg.h), bg, 4.6);
  accent = ensureContrast(accent, bg, 3);
  const line = oklch(Math.min(0.99, Math.max(0.05, bg.L + (bgDark ? 0.16 : -0.14))), bg.C, bg.h);
  const roles = { bg, surface, ink, muted, accent, accent2, line };
  if (accent3) roles.accent3 = accent3;
  const out = {};
  for (const [k, v] of Object.entries(roles)) out[k] = { hex: v.hex, oklch: v.oklch };
  const round = (x) => Math.round(x * 10) / 10;
  out.checks = {
    inkOnBg: round(contrast(ink, bg)),
    inkOnSurface: round(contrast(ink, surface)),
    mutedOnBg: round(contrast(muted, bg)),
    accentOnBg: round(contrast(accent, bg)),
  };
  return out;
}

const passes = (p) => p.checks.inkOnBg >= 7 && p.checks.inkOnSurface >= 4.5 && p.checks.mutedOnBg >= 4.5 && p.checks.accentOnBg >= 3;

// Returns named roles that pass ink ≥ 7:1, ink on surface ≥ 4.5:1, muted ≥ 4.5:1, accent ≥ 3:1.
// rand() is a 0..1 random function (seeded or crypto).
export function makePalette(strategy, theme, rand) {
  let last;
  for (let i = 0; i < 40; i++) {
    last = attempt(strategy, theme, rand);
    if (passes(last)) return last;
  }
  last.checks.warning = 'contrast targets not met after 40 attempts: adjust by hand';
  return last;
}
