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
const PUBLIC = path.join(ROOT, 'public');
const W = 1200;
const H = 630;

function toDataUri(filename) {
    const buf = fs.readFileSync(path.join(RENDERED, filename));
    return `data:image/webp;base64,${buf.toString('base64')}`;
}

const skyUri = toDataUri('sky.webp');
const streetUri = toDataUri('street.webp');

const VARIANTS = [
    {
        file: 'og-image.png',
        title: 'SOMA<br />Recycling',
        subtitle: 'Maplewood &amp; South Orange',
        year: '2027',
    },
];

function buildHtml({ title, subtitle, year }) {
    return `<!doctype html>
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
    height: 82%;
    object-fit: cover;
    object-position: center top;
  }
  .sky-fade {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 82%;
    background: linear-gradient(
      to bottom,
      rgba(248, 243, 232, 0.03) 0%,
      rgba(248, 243, 232, 0.08) 55%,
      rgba(248, 243, 232, 0.94) 100%
    );
  }
  .street-wrap {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 295px;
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
    align-items: flex-start;
    text-align: left;
    padding: 54px 76px 0;
  }
  h1 {
    margin: 0;
    font-family: "Fraunces", Georgia, serif;
    font-weight: 420;
    font-variation-settings: "SOFT" 100, "WONK" 0;
    font-size: 108px;
    line-height: 0.98;
    letter-spacing: -0.025em;
    color: #2f3a33;
  }
  .subtitle {
    margin: 16px 0 0;
    font-size: 34px;
    font-style: italic;
    line-height: 1.25;
    color: #44534a;
  }
  .year {
    position: absolute;
    top: 62px;
    right: 76px;
    z-index: 2;
    font-family: "Fraunces", Georgia, serif;
    font-weight: 400;
    font-variation-settings: "SOFT" 100, "WONK" 0;
    font-size: 58px;
    line-height: 1;
    letter-spacing: -0.02em;
    color: #3f4e45;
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
      <h1>${title}</h1>
      <p class="subtitle">${subtitle}</p>
    </div>
    <div class="year">${year}</div>
    <div class="frame"></div>
  </div>
</body>
</html>`;
}

const cachedShell = '/Users/franktisellano/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const launchOpts = fs.existsSync(cachedShell) ? { executablePath: cachedShell } : {};
const browser = await chromium.launch(launchOpts);

try {
    for (const variant of VARIANTS) {
        const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
        await page.setContent(buildHtml(variant), { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        const loadedFonts = await page.evaluate(() =>
            [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family)
        );
        console.log(`${variant.file} fonts:`, [...new Set(loadedFonts)].join(', ') || 'NONE');
        const rawPng = await page.screenshot({ type: 'png' });
        const info = await sharp(rawPng)
            .flatten({ background: '#f8f3e8' })
            .png({ compressionLevel: 9, palette: false })
            .toFile(path.join(PUBLIC, variant.file));
        console.log(`${variant.file}  ${info.width}×${info.height}  ${(info.size / 1024).toFixed(1)} KB`);
        await page.close();
    }
} finally {
    await browser.close();
}
