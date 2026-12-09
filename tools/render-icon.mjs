// Paints the Maplewood Recycling touch icon and PWA icons in the same watercolor style as
// SOMA Commute (transit/tools/icon/paint_watercolor.py & paint_seasons.py):
// full-bleed square canvas, bleeding washes with darkened pigment edges, cold-press paper grain,
// framing Maplewood trees, a blue curbside recycling bin with the recycling emblem center stage,
// and two Norway maple leaves resting on the curb.
//
// Run: node tools/render-icon.mjs
// Writes opaque PNGs to public/apple-touch-icon.png (180x180), public/icon-192.png (192x192),
// public/icon-512.png (512x512), and public/favicon.png (64x64).

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const W = 1024;

// Seeded PRNG (mulberry32) so the painting is 100% deterministic.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n) => Math.round(n * 10) / 10;

// Exact watercolor filter suite from SOMA Commute's paint_watercolor.py:
// wc:    bleeding pigment wash with backrun edge darkening + paper granulation
// wcs:   very soft wash for sky & horizon glow
// wcd:   tighter wash for hero details with subtle pigment edge
// paper: cold-press watercolor paper grain
// soft:  gentle edge softening for foreground touches
function filters(p) {
  return `
<filter id="${p}wc" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="4" seed="7" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="16" xChannelSelector="R" yChannelSelector="G" result="d"/>
  <feGaussianBlur in="d" stdDeviation="1.1" result="b"/>
  <feMorphology in="b" operator="erode" radius="5" result="er"/>
  <feGaussianBlur in="er" stdDeviation="3" result="erb"/>
  <feComposite in="b" in2="erb" operator="out" result="edge"/>
  <feComponentTransfer in="edge" result="edged">
    <feFuncR type="linear" slope=".72"/><feFuncG type="linear" slope=".72"/>
    <feFuncB type="linear" slope=".75"/><feFuncA type="linear" slope=".8"/>
  </feComponentTransfer>
  <feMerge result="m"><feMergeNode in="b"/><feMergeNode in="edged"/></feMerge>
  <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="3" result="g"/>
  <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.1 0 0 0 0.3" result="ga"/>
  <feComposite in="m" in2="ga" operator="in"/>
</filter>
<filter id="${p}wcs" x="-40%" y="-40%" width="180%" height="180%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves="3" seed="11" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="90" xChannelSelector="R" yChannelSelector="G" result="d"/>
  <feGaussianBlur in="d" stdDeviation="16" result="b"/>
  <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="2" seed="5" result="g"/>
  <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.7 0 0 0 0.6" result="ga"/>
  <feComposite in="b" in2="ga" operator="in"/>
</filter>
<filter id="${p}wcd" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="3" seed="9" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" result="d"/>
  <feGaussianBlur in="d" stdDeviation="0.6" result="b"/>
  <feMorphology in="b" operator="erode" radius="3" result="er"/>
  <feComposite in="b" in2="er" operator="out" result="edge"/>
  <feComponentTransfer in="edge" result="edged">
    <feFuncR type="linear" slope=".72"/><feFuncG type="linear" slope=".72"/>
    <feFuncB type="linear" slope=".75"/><feFuncA type="linear" slope=".58"/>
  </feComponentTransfer>
  <feMerge><feMergeNode in="b"/><feMergeNode in="edged"/></feMerge>
</filter>
<filter id="${p}paper" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="21" result="t"/>
  <feColorMatrix in="t" type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.38  0 0 0 0 0.3  0 0 0 0.10 0"/>
</filter>
<filter id="${p}soft" x="-40%" y="-40%" width="180%" height="180%">
  <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="14" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="3.5" xChannelSelector="R" yChannelSelector="G" result="d"/>
  <feGaussianBlur in="d" stdDeviation="0.8"/>
</filter>`;
}

// Layered watercolor maple tree, matching SOMA Commute's paint_seasons.py.
function tree(r, x, y, s, pal, ops = [0.68, 0.42, 0.52]) {
  const w = 95 * s;
  const h = 130 * s;
  const cy = y - h * 0.55 - 40 * s;
  const dabs = (n, color, op, rad, dx, dy, spread) => {
    let g = '';
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * spread;
      const px = x + dx * s + Math.cos(a) * d * w * 0.5;
      const py = cy + dy * s + Math.sin(a) * d * h * 0.42;
      const rr = rad * s * (0.65 + r() * 0.55);
      g += `<ellipse cx="${f(px)}" cy="${f(py)}" rx="${f(rr * 1.08)}" ry="${f(rr)}"/>`;
    }
    return `<g fill="${color}" fill-opacity="${op}">${g}</g>`;
  };
  let o = `<path d="M${f(x - 5.5 * s)} ${f(y)} L${f(x - 2 * s)} ${f(cy - 10 * s)} L${f(x + 3 * s)} ${f(cy - 10 * s)} L${f(x + 6.5 * s)} ${f(y)}Z" fill="#6e5b4b" fill-opacity=".62"/>`;
  o += dabs(9, pal[0], ops[0], 38, 0, 0, 1);
  o += dabs(6, pal[1], ops[1], 26, 14, 22, 0.8);
  o += dabs(5, pal[2], ops[2], 20, -18, -24, 0.7);
  return o;
}

// A clean, bold, hand-painted 3-arrow chasing recycling emblem centered at (cx, cy).
function recyclingEmblem(cx, cy, scale = 1) {
  // Single bent ribbon arrow along the top-right edge of an equilateral triangle,
  // repeated at 0, 120, 240 degrees so all three arrows are perfectly balanced.
  // Tip vector along the 60-degree descending leg: unit direction (0.5, 0.866), normal (-0.866, 0.5).
  const arrow = `
    <g>
      <path d="M -26 -64 L 14 -64 Q 30 -64 38 -50 L 50 -29"
            fill="none" stroke="#f7f2e6" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/>
      <polygon points="62,-8 31,-21 65,-41" fill="#f7f2e6"/>
    </g>`;
  return `
    <g transform="translate(${cx} ${cy}) scale(${scale})" opacity=".95">
      <g transform="rotate(0)">${arrow}</g>
      <g transform="rotate(120)">${arrow}</g>
      <g transform="rotate(240)">${arrow}</g>
    </g>`;
}

// Maplewood's iconic blue curbside recycling bin, hero-sized and centered.
function heroBin(cx, baseY) {
  const topY = baseY - 404;       // 368
  const lidTop = topY - 68;       // 300
  const halfTop = 166;            // top body width = 332
  const halfBot = 136;            // bottom body width = 272
  const halfLid = 190;            // lid width = 380

  const bodyPath = `M${f(cx - halfTop)} ${f(topY)} L${f(cx + halfTop)} ${f(topY)} L${f(cx + halfBot)} ${f(baseY)} Q${f(cx + halfBot - 2)} ${f(baseY + 8)} ${f(cx + halfBot - 14)} ${f(baseY + 8)} L${f(cx - halfBot + 14)} ${f(baseY + 8)} Q${f(cx - halfBot + 2)} ${f(baseY + 8)} ${f(cx - halfBot)} ${f(baseY)}Z`;
  const lidPath = `M${f(cx - halfLid)} ${f(topY + 4)} L${f(cx - halfLid)} ${f(lidTop + 24)} Q${f(cx - halfLid)} ${f(lidTop)} ${f(cx - halfLid + 26)} ${f(lidTop)} L${f(cx + halfLid - 26)} ${f(lidTop)} Q${f(cx + halfLid)} ${f(lidTop)} ${f(cx + halfLid)} ${f(lidTop + 24)} L${f(cx + halfLid)} ${f(topY + 4)}Z`;
  const handleOuter = `M${f(cx - 56)} ${f(lidTop + 2)} L${f(cx - 48)} ${f(lidTop - 26)} Q${f(cx - 44)} ${f(lidTop - 36)} ${f(cx - 32)} ${f(lidTop - 36)} L${f(cx + 32)} ${f(lidTop - 36)} Q${f(cx + 44)} ${f(lidTop - 36)} ${f(cx + 48)} ${f(lidTop - 26)} L${f(cx + 56)} ${f(lidTop + 2)}Z`;
  const handleInner = `M${f(cx - 32)} ${f(lidTop + 2)} L${f(cx - 27)} ${f(lidTop - 16)} L${f(cx + 27)} ${f(lidTop - 16)} L${f(cx + 32)} ${f(lidTop + 2)}Z`;
  const handleArch = `${handleOuter} ${handleInner}`;

  let o = '';
  // Warm paper underpaint so sky/trees behind never muddy the blue wash.
  o += `<path d="${handleArch}" fill="#f6f0e3" fill-rule="evenodd"/>`;
  o += `<path d="${bodyPath}" fill="#f6f0e3"/>`;
  o += `<path d="${lidPath}" fill="#f6f0e3"/>`;

  // Lid handle (open arch so the real sunlit sky shows through)
  o += `<path d="${handleArch}" fill="#486f8d" fill-opacity=".93" fill-rule="evenodd"/>`;

  // Main bin body wash
  o += `<path d="${bodyPath}" fill="#5e8aaa" fill-opacity=".94"/>`;
  // Shaded right third for volume (matches SOMA Commute's train cab shading)
  o += `<path d="M${f(cx + 52)} ${f(topY)} L${f(cx + halfTop)} ${f(topY)} L${f(cx + halfBot)} ${f(baseY)} Q${f(cx + halfBot - 2)} ${f(baseY + 8)} ${f(cx + halfBot - 14)} ${f(baseY + 8)} L${f(cx + 40)} ${f(baseY + 8)}Z" fill="#375770" fill-opacity=".22"/>`;
  // Gentle sunlit left sheen
  o += `<path d="M${f(cx - halfTop)} ${f(topY)} L${f(cx - halfTop + 50)} ${f(topY)} L${f(cx - halfBot + 42)} ${f(baseY + 8)} L${f(cx - halfBot + 14)} ${f(baseY + 8)} Q${f(cx - halfBot + 2)} ${f(baseY + 8)} ${f(cx - halfBot)} ${f(baseY)}Z" fill="#9bc0d8" fill-opacity=".24"/>`;
  // Subtle recessed ribs along outer edges
  o += `<path d="M${f(cx - 118)} ${f(topY + 46)} L${f(cx - 102)} ${f(baseY - 36)} M${f(cx + 118)} ${f(topY + 46)} L${f(cx + 102)} ${f(baseY - 36)}" stroke="#35566e" stroke-opacity=".26" stroke-width="10" stroke-linecap="round"/>`;
  // Cast shadow right underneath the overhanging lid
  o += `<path d="M${f(cx - halfTop)} ${f(topY)} L${f(cx + halfTop)} ${f(topY)} L${f(cx + halfTop - 4)} ${f(topY + 24)} L${f(cx - halfTop + 4)} ${f(topY + 24)}Z" fill="#2c475c" fill-opacity=".3"/>`;

  // Overhanging lid
  o += `<path d="${lidPath}" fill="#4a7290" fill-opacity=".96"/>`;
  // Right-side lid shadow
  o += `<path d="M${f(cx + 58)} ${f(lidTop)} L${f(cx + halfLid - 26)} ${f(lidTop)} Q${f(cx + halfLid)} ${f(lidTop)} ${f(cx + halfLid)} ${f(lidTop + 24)} L${f(cx + halfLid)} ${f(topY + 4)} L${f(cx + 58)} ${f(topY + 4)}Z" fill="#2d4c63" fill-opacity=".22"/>`;
  // Soft sunlit highlight along top edge of lid
  o += `<path d="M${f(cx - halfLid + 28)} ${f(lidTop + 12)} L${f(cx + halfLid - 34)} ${f(lidTop + 12)}" stroke="#8fb5cf" stroke-opacity=".36" stroke-width="8" stroke-linecap="round"/>`;

  // Center recycling emblem
  o += recyclingEmblem(cx, topY + 204, 1.18);

  return o;
}

// Tied corrugated cardboard bundle sitting on the curb to the left of the bin (Fibers week).
function cardboardBundle(x, baseY) {
  let o = '';
  const layers = [
    { dx: -3, w: 138, h: 25, color: '#c89d6b' },
    { dx: 3, w: 136, h: 25, color: '#b58754' },
    { dx: -2, w: 140, h: 25, color: '#cca372' },
    { dx: 2, w: 134, h: 25, color: '#b88a58' },
  ];
  layers.forEach((l, i) => {
    const yy = baseY - (i + 1) * 26;
    o += `<rect x="${f(x - l.w / 2 + l.dx)}" y="${f(yy)}" width="${f(l.w)}" height="${f(l.h)}" rx="3" fill="#f6f0e3"/>`;
    o += `<rect x="${f(x - l.w / 2 + l.dx)}" y="${f(yy)}" width="${f(l.w)}" height="${f(l.h)}" rx="3" fill="${l.color}" fill-opacity=".9"/>`;
  });
  // Twine tying the stack
  o += `<path d="M${f(x - 26)} ${f(baseY - 106)} L${f(x - 26)} ${f(baseY + 2)} M${f(x + 28)} ${f(baseY - 106)} L${f(x + 28)} ${f(baseY + 2)}" stroke="#7a5937" stroke-opacity=".68" stroke-width="6" stroke-linecap="round"/>`;
  return o;
}

// Green glass bottle & aluminum can sitting on the curb to the right of the bin (Commingled week).
function bottleAndCan(x, baseY) {
  let o = '';
  // Bottle underpaint + green glass wash
  const bottle = `M${f(x - 24)} ${f(baseY)} L${f(x - 24)} ${f(baseY - 82)} Q${f(x - 24)} ${f(baseY - 106)} ${f(x - 10)} ${f(baseY - 118)} L${f(x - 10)} ${f(baseY - 154)} L${f(x + 10)} ${f(baseY - 154)} L${f(x + 10)} ${f(baseY - 118)} Q${f(x + 24)} ${f(baseY - 106)} ${f(x + 24)} ${f(baseY - 82)} L${f(x + 24)} ${f(baseY)}Z`;
  o += `<path d="${bottle}" fill="#f6f0e3"/>`;
  o += `<path d="${bottle}" fill="#659b75" fill-opacity=".86"/>`;
  o += `<path d="M${f(x - 12)} ${f(baseY - 18)} L${f(x - 12)} ${f(baseY - 80)}" stroke="#b8dec2" stroke-opacity=".5" stroke-width="6" stroke-linecap="round"/>`;
  // Aluminum can beside bottle
  const cx = x + 52;
  o += `<rect x="${f(cx - 22)}" y="${f(baseY - 68)}" width="44" height="68" rx="6" fill="#f6f0e3"/>`;
  o += `<rect x="${f(cx - 22)}" y="${f(baseY - 68)}" width="44" height="68" rx="6" fill="#bcc3c7" fill-opacity=".92"/>`;
  o += `<rect x="${f(cx - 22)}" y="${f(baseY - 50)}" width="44" height="24" fill="#c77159" fill-opacity=".75"/>`;
  return o;
}

// Stylized maple leaf (clean hand-painted 5-lobe maple leaf silhouette) for the foreground curb.
function mapleLeaf(cx, cy, size, rot, color, stemColor) {
  // Normalized maple leaf pointing up, centered near (0,0), span ~100x100
  const d = `
    M 0 -52
    L 11 -26 L 24 -34 L 20 -12 L 48 -18 L 32 0 L 42 10 L 18 14 L 26 30 L 6 24
    L 3 48 L -3 48 L -6 24
    L -26 30 L -18 14 L -42 10 L -32 0 L -48 -18 L -20 -12 L -24 -34 L -11 -26 Z`;
  const s = size / 100;
  return `
    <g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${f(s)})">
      <path d="${d}" fill="${color}" fill-opacity=".92"/>
      <path d="M 0 24 L 0 -32 M 0 6 L 24 -8 M 0 6 L -24 -8" stroke="${stemColor}" stroke-opacity=".35" stroke-width="3" stroke-linecap="round" fill="none"/>
    </g>`;
}

function buildSvg() {
  const p = 'ic-';
  const r = rng(19);
  const deep = ['#4f8c55', '#2f6a42', '#95c470'];
  const mid = ['#68a15e', '#3e7a4a', '#aad17e'];
  const light = ['#7eb36b', '#4d8a55', '#bedb8e'];

  // Subtle zoom & framing matching SOMA Commute's icon composition.
  let b = '';
  // 1. Warm cold-press watercolor paper base
  b += `<rect width="${W}" height="${W}" fill="#fbf5e4"/>`;
  b += `<rect width="${W}" height="${W}" filter="url(#${p}paper)"/>`;

  // 2. Sky wash, sunlit golden glow behind the bin, cloud, and green Maplewood lawn
  b += `<g filter="url(#${p}wcs)">
    <ellipse cx="512" cy="140" rx="780" ry="390" fill="#71add2" fill-opacity=".72"/>
    <ellipse cx="320" cy="240" rx="540" ry="260" fill="#a2cadc" fill-opacity=".46"/>
    <ellipse cx="512" cy="520" rx="580" ry="220" fill="#f9e0a6" fill-opacity=".68"/>
    <circle cx="512" cy="410" r="210" fill="#fbe294" fill-opacity=".82"/>
    <ellipse cx="790" cy="215" rx="145" ry="44" fill="#ffffff" fill-opacity=".78"/>
    <ellipse cx="512" cy="830" rx="780" ry="280" fill="#9bc577" fill-opacity=".86"/>
    <ellipse cx="140" cy="720" rx="260" ry="90" fill="#659e5a" fill-opacity=".46"/>
    <ellipse cx="890" cy="725" rx="260" ry="90" fill="#659e5a" fill-opacity=".44"/>
  </g>`;

  // 3. Framing Maplewood trees on left and right
  b += `<g filter="url(#${p}wc)">`;
  b += tree(r, 78, 665, 2.35, deep, [0.7, 0.44, 0.54]);
  b += tree(r, 232, 620, 1.48, mid, [0.66, 0.4, 0.5]);
  b += tree(r, 956, 665, 2.4, mid, [0.68, 0.42, 0.52]);
  b += tree(r, 796, 620, 1.48, deep, [0.68, 0.42, 0.52]);
  b += tree(r, 348, 598, 0.92, light, [0.55, 0.34, 0.45]);
  b += tree(r, 680, 598, 0.92, light, [0.55, 0.34, 0.45]);
  b += `</g>`;

  // 4. Sidewalk, curb & quiet perspective street foreground
  b += `<g filter="url(#${p}wc)">
    <path d="M-40 732 Q512 714 1064 732 L1064 812 Q512 798 -40 816Z" fill="#dfd0b4" fill-opacity=".92"/>
    <path d="M-40 808 Q512 794 1064 808 L1064 834 Q512 822 -40 836Z" fill="#b4a690" fill-opacity=".72"/>
    <path d="M-40 830 Q512 818 1064 830 L1064 1064 L-40 1064Z" fill="#d7cebe" fill-opacity=".9"/>
    <path d="M270 730 L165 812 M754 730 L859 812" stroke="#9d8e78" stroke-opacity=".35" stroke-width="6"/>
  </g>`;

  // 5. Soft shadow on the curb under the recycling items
  b += `<g filter="url(#${p}wcs)">
    <ellipse cx="512" cy="778" rx="185" ry="26" fill="#5e5749" fill-opacity=".34"/>
    <ellipse cx="268" cy="774" rx="82" ry="18" fill="#5e5749" fill-opacity=".26"/>
    <ellipse cx="752" cy="774" rx="76" ry="18" fill="#5e5749" fill-opacity=".26"/>
  </g>`;

  // 6. Hero bin + curbside cardboard bundle (Fibers) & bottle/can (Commingled)
  b += `<g filter="url(#${p}wcd)">`;
  b += cardboardBundle(268, 768);
  b += bottleAndCan(726, 768);
  b += heroBin(512, 772);
  b += `</g>`;

  // 7. Foreground maple leaves on the curb (echoing SOMA Commute's maple leaves)
  b += `<g filter="url(#${p}soft)">`;
  b += mapleLeaf(252, 892, 130, -22, '#d79642', '#7d4d1a');
  b += mapleLeaf(778, 890, 146, 18, '#c55739', '#6e2816');
  b += `</g>`;

  // 8. SOMA Commute edge finish: stronger top sky, grounded bottom curb, gentle radial vignette,
  //    and paper texture overlay so the icon holds its squircle shape on light & dark home screens.
  const finish = `
    <linearGradient id="top" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3574a8" stop-opacity=".34"/>
      <stop offset=".16" stop-color="#3574a8" stop-opacity=".16"/>
      <stop offset=".38" stop-color="#3574a8" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="bottom" x1="0" y1="0" x2="0" y2="1">
      <stop offset=".72" stop-color="#6f624d" stop-opacity="0"/>
      <stop offset=".88" stop-color="#6f624d" stop-opacity=".12"/>
      <stop offset="1" stop-color="#6f624d" stop-opacity=".26"/>
    </linearGradient>
    <radialGradient id="vig" cx=".5" cy=".5" r=".7071">
      <stop offset=".55" stop-color="#1c2a22" stop-opacity="0"/>
      <stop offset="1" stop-color="#1c2a22" stop-opacity=".18"/>
    </radialGradient>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${W}" width="${W}" height="${W}">
<defs>${filters(p)}${finish}</defs>
${b}
<rect width="${W}" height="${W}" fill="url(#top)"/>
<rect width="${W}" height="${W}" fill="url(#bottom)"/>
<rect width="${W}" height="${W}" fill="url(#vig)"/>
<rect width="${W}" height="${W}" filter="url(#${p}paper)" opacity=".65"/>
</svg>`;
}

async function renderToPngBuffer(svgString) {
  // Prefer system Chrome when available (instant, matches SOMA Commute's renderer);
  // fall back to Playwright's Chromium otherwise.
  const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (fs.existsSync(chromePath)) {
    const tmpDir = fs.mkdtempSync('/tmp/mr-icon-');
    try {
      const svgFile = path.join(tmpDir, 'icon.svg');
      const htmlFile = path.join(tmpDir, 'icon.html');
      const pngFile = path.join(tmpDir, 'icon.png');
      fs.writeFileSync(svgFile, svgString);
      fs.writeFileSync(
        htmlFile,
        `<!doctype html><html><body style="margin:0;background:#fbf5e4"><img src="icon.svg" width="${W}" height="${W}" style="display:block"></body></html>`
      );
      execFileSync(chromePath, [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        `--screenshot=${pngFile}`,
        `--window-size=${W},${W}`,
        `file://${htmlFile}`,
      ], { stdio: 'pipe' });
      return fs.readFileSync(pngFile);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: W } });
  await page.setContent(`<!doctype html><html><body style="margin:0;background:#fbf5e4">${svgString}</body></html>`);
  const buf = await page.screenshot({ type: 'png' });
  await browser.close();
  return buf;
}

const masterBuf = await renderToPngBuffer(buildSvg());

const targets = [
  { file: 'apple-touch-icon.png', size: 180 },
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
  { file: 'favicon.png', size: 64 },
];

for (const { file, size } of targets) {
  const dest = path.join(PUBLIC, file);
  const info = await sharp(masterBuf)
    .resize(size, size, { kernel: 'lanczos3' })
    .flatten({ background: '#fbf5e4' }) // Ensure completely opaque PNG (no alpha channel)
    .png({ compressionLevel: 9, palette: false })
    .toFile(dest);
  console.log(`${file}  ${info.width}×${info.height}  ${(info.size / 1024).toFixed(1)} KB`);
}
