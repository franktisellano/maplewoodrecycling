// Renders the 1200x630 Open Graph social share image (public/og-image.png)
// using the site's pre-rendered watercolor artwork and Fraunces / Lora typography.
//
// Run: npm run og

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { chromium } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const RENDERED = path.join(ROOT, 'src', 'art', 'rendered');
const OUT = path.join(ROOT, 'public', 'og-image.png');
const W = 1200;
const H = 630;

function toDataUri(filename) {
    const buf = fs.readFileSync(path.join(RENDERED, filename));
    return `data:image/webp;base64,${buf.toString('base64')}`;
}

const skyUri = toDataUri('sky.webp');
const streetUri = toDataUri('street.webp');
const markUri = toDataUri('mark.webp');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght,SOFT@9..144,300..500,0..100&family=Lora:ital,wght@0,400;0,500;1,400&display=swap" />
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: ${W}px;
    height: ${H}px;
    overflow: hidden;
    background-color: #f8f3e8;
    font-family: "Lora", Georgia, serif;
    color: #2f3a33;
    -webkit-font-smoothing: antialiased;
  }
  .canvas {
    position: relative;
    width: ${W}px;
    height: ${H}px;
    background-color: #f8f3e8;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.45 0 0 0 0 0.38 0 0 0 0 0.28 0 0 0 0.09 0'/%3E%3C/filter%3E%3Crect width='240' height='240' filter='url(%23n)'/%3E%3C/svg%3E");
  }
  .sky {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 78%;
    object-fit: cover;
    object-position: center top;
  }
  .sky-fade {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 78%;
    background: linear-gradient(
      to bottom,
      rgba(248, 243, 232, 0.05) 0%,
      rgba(248, 243, 232, 0.08) 55%,
      rgba(248, 243, 232, 0.92) 100%
    );
  }
  .street-wrap {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 300px;
    overflow: hidden;
  }
  .street {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center bottom;
    -webkit-mask-image: linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.85) 20%, #000 38%);
    mask-image: linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.85) 20%, #000 38%);
  }
  .content {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 66px 80px 0;
  }
  .eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 16px;
    font-size: 21px;
    font-style: italic;
    color: #4f5d55;
    letter-spacing: 0.005em;
  }
  .eyebrow img {
    width: 32px;
    height: 32px;
    display: block;
  }
  h1 {
    margin: 0;
    font-family: "Fraunces", Georgia, serif;
    font-weight: 400;
    font-variation-settings: "SOFT" 100, "WONK" 0;
    font-size: 68px;
    line-height: 1.06;
    letter-spacing: -0.018em;
    color: #2f3a33;
  }
  .subtitle {
    margin: 14px 0 0;
    font-size: 24px;
    line-height: 1.4;
    color: #47564d;
  }
  .pills {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    margin-top: 24px;
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 9px 18px 10px 15px;
    border-radius: 999px;
    font-size: 19px;
    line-height: 1.2;
    backdrop-filter: blur(4px);
  }
  .pill-dot {
    width: 11px;
    height: 11px;
    border-radius: 50% 45% 55% 48%;
    flex: none;
  }
  .pill strong {
    font-family: "Fraunces", Georgia, serif;
    font-weight: 450;
    font-variation-settings: "SOFT" 100;
  }
  .pill span.detail {
    font-style: italic;
    font-size: 17px;
    opacity: 0.88;
  }
  .pill-fibers {
    background: rgba(243, 224, 198, 0.78);
    border: 1px solid rgba(154, 111, 69, 0.30);
    color: #7c5631;
  }
  .pill-fibers .pill-dot {
    background: radial-gradient(circle at 40% 40%, rgba(222, 186, 140, 0.8), rgba(176, 130, 82, 0.95));
  }
  .pill-commingled {
    background: rgba(215, 229, 239, 0.82);
    border: 1px solid rgba(79, 117, 145, 0.30);
    color: #3d5f78;
  }
  .pill-commingled .pill-dot {
    background: radial-gradient(circle at 40% 40%, rgba(170, 196, 214, 0.8), rgba(95, 135, 165, 0.95));
  }
  .domain {
    position: absolute;
    bottom: 18px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 3;
    padding: 4px 14px;
    border-radius: 999px;
    background: rgba(248, 243, 232, 0.82);
    border: 1px solid rgba(93, 122, 95, 0.22);
    font-size: 15px;
    color: #44604a;
    letter-spacing: 0.015em;
  }
  .frame {
    position: absolute;
    inset: 0;
    z-index: 4;
    pointer-events: none;
    box-shadow: inset 0 0 0 1px rgba(47, 58, 51, 0.08);
  }
</style>
</head>
<body>
  <div class="canvas">
    <img class="sky" src="${skyUri}" alt="" />
    <div class="sky-fade"></div>
    <div class="street-wrap">
      <img class="street" src="${streetUri}" alt="" />
    </div>
    <div class="content">
      <div class="eyebrow">
        <img src="${markUri}" alt="" />
        <span>Maplewood, NJ &middot; 2027</span>
      </div>
      <h1>Maplewood Recycling</h1>
      <p class="subtitle">2027 pickup schedule, guidelines &amp; calendar reminders</p>
      <div class="pills">
        <div class="pill pill-fibers">
          <span class="pill-dot"></span>
          <strong>Fibers</strong>
          <span class="detail">Paper &amp; cardboard</span>
        </div>
        <div class="pill pill-commingled">
          <span class="pill-dot"></span>
          <strong>Commingled</strong>
          <span class="detail">Glass, metal &amp; plastic</span>
        </div>
      </div>
    </div>
    <div class="frame"></div>
  </div>
</body>
</html>`;

const cachedShell = '/Users/franktisellano/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const launchOpts = fs.existsSync(cachedShell) ? { executablePath: cachedShell } : {};
const browser = await chromium.launch(launchOpts);

try {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const loadedFonts = await page.evaluate(() =>
        [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family)
    );
    console.log('Loaded fonts:', [...new Set(loadedFonts)].join(', ') || 'NONE');
    const rawPng = await page.screenshot({ type: 'png' });
    const info = await sharp(rawPng)
        .flatten({ background: '#f8f3e8' })
        .png({ compressionLevel: 9, palette: false })
        .toFile(OUT);
    console.log(`og-image.png  ${info.width}×${info.height}  ${(info.size / 1024).toFixed(1)} KB`);
} finally {
    await browser.close();
}
