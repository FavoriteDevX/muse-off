#!/usr/bin/env node
// Renders the SVG icons to the PNG sizes browsers and phones need.
// Uses Playwright's Chromium: npm run icons
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const icons = fileURLToPath(new URL('../public/icons/', import.meta.url));

const jobs = [
  { svg: 'icon.svg', out: 'icon-192.png', size: 192 },
  { svg: 'icon.svg', out: 'icon-512.png', size: 512 },
  { svg: 'maskable.svg', out: 'maskable-512.png', size: 512 },
  { svg: 'maskable.svg', out: 'apple-touch-icon.png', size: 180 }
];

const browser = await chromium.launch();
try {
  for (const job of jobs) {
    const svg = await readFile(icons + job.svg, 'utf8');
    const page = await browser.newPage({ viewport: { width: job.size, height: job.size }, deviceScaleFactor: 1 });
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${job.size}" height="${job.size}" `)}</body></html>`
    );
    await page.screenshot({ path: icons + job.out, omitBackground: true, clip: { x: 0, y: 0, width: job.size, height: job.size } });
    await page.close();
    console.log('wrote public/icons/' + job.out);
  }
} finally {
  await browser.close();
}
