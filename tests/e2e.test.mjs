// End-to-end tests in a real browser (Chromium via Playwright):
// phones, laptop, persistence, sharing links, copy, offline, print.
// Run: npm run test:e2e
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startServer } from '../scripts/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const jsQR = require('jsqr');

let server;
let browser;
let baseUrl;

const ANDROID = { ...devices['Pixel 7'] };
const IPHONE = { ...devices['iPhone 14'] };
const LAPTOP = { viewport: { width: 1366, height: 860 } };

before(async () => {
  server = await startServer({ port: 0, host: '127.0.0.1' });
  // "localhost" is a secure context, so the service worker and clipboard work.
  baseUrl = `http://localhost:${server.address().port}/`;
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
});

/** Opens the app in a fresh browser profile and collects console problems. */
async function open(contextOptions, path = '') {
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  const problems = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') problems.push(msg.text());
  });
  page.on('pageerror', (err) => problems.push(err.message));
  await page.goto(baseUrl + path);
  await page.waitForSelector('html.js-ready');
  return { context, page, problems };
}

const stepItems = (page) => page.locator('#steps > li');
const openStepBody = (page) => page.locator('#steps .step.is-open .step-body');

describe('on an Android phone', () => {
  test('loads cleanly with the recommended plan and Android instructions', async () => {
    const { context, page, problems } = await open(ANDROID);
    assert.equal(await page.title(), 'Muse Off — Turn off Muse AI in WhatsApp');
    assert.equal(await page.getAttribute('.platform-switch [data-platform="android"]', 'aria-checked'), 'true');
    assert.equal(await page.getAttribute('[data-plan="quick"]', 'aria-checked'), 'true');
    assert.equal(await stepItems(page).count(), 2);
    assert.match(await openStepBody(page).innerText(), /Disconnect from …/);
    assert.equal(await page.isHidden('#handoff'), true, 'no QR hand-off on a phone');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 0, `horizontal overflow of ${overflow}px`);
    assert.deepEqual(problems, []);
    await context.close();
  });

  test('offers a WhatsApp link with the disconnect message pre-filled', async () => {
    const { context, page } = await open(ANDROID);
    const href = await page.locator('a[href^="whatsapp://send"]').first().getAttribute('href');
    assert.equal(href, 'whatsapp://send?text=Disconnect%20my%20WhatsApp%20account');
    await context.close();
  });

  test('walks through the plan, saves progress and shows the finish card', async () => {
    const { context, page } = await open(ANDROID);
    await page.getByRole('button', { name: 'Done, next step' }).click();
    assert.equal(await page.textContent('#progress-text'), '1 of 2 steps done');
    assert.equal(await page.getAttribute('#step-delete-chat .step-toggle', 'aria-expanded'), 'true');
    assert.equal(await page.locator('#step-delete-chat .step-body svg.icon-trash[aria-label="Delete"]').count(), 1);
    assert.match(await page.locator('#step-delete-chat .step-body').innerText(), /then tap Delete chat\./);

    await page.reload();
    await page.waitForSelector('html.js-ready');
    assert.equal(await page.textContent('#progress-text'), '1 of 2 steps done', 'progress survives a reload');
    assert.equal(await page.locator('#step-disconnect-whatsapp.is-done').count(), 1);

    await page.getByRole('button', { name: 'Done, next step' }).click();
    assert.equal(await page.isVisible('#complete'), true);
    assert.match(await page.textContent('#complete-text'), /disconnected from your WhatsApp/);
    assert.equal(await page.getAttribute('#progress-bar', 'aria-valuenow'), '100');

    // Undo works too.
    await page.locator('#step-delete-chat .step-toggle').click();
    await page.getByRole('button', { name: 'Mark as not done' }).click();
    assert.equal(await page.textContent('#progress-text'), '1 of 2 steps done');
    assert.equal(await page.isHidden('#complete'), true);
    await context.close();
  });

  test('switching plans updates the steps and the address', async () => {
    const { context, page } = await open(ANDROID);
    await page.locator('[data-plan="full"]').click();
    assert.equal(await stepItems(page).count(), 7);
    assert.equal(await page.textContent('#plan-title'), 'Turn off and erase everything');
    assert.match(page.url(), /\?plan=full&platform=android$/);
    assert.equal(await page.locator('#steps .is-danger').count(), 1, 'the reset step is marked as dangerous');
    await context.close();
  });

  test('plans can be chosen with the arrow keys', async () => {
    const { context, page } = await open(ANDROID);
    await page.locator('[data-plan="quick"]').focus();
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.getAttribute('[data-plan="full"]', 'aria-checked'), 'true');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-plan')), 'full');
    await context.close();
  });

  test('"Start now" opens the first step', async () => {
    const { context, page } = await open(ANDROID);
    await page.locator('#step-disconnect-whatsapp .step-toggle').click(); // close it
    assert.equal(await page.locator('#steps .is-open').count(), 0);
    await page.getByRole('button', { name: 'Start now' }).click();
    assert.equal(await page.getAttribute('#step-disconnect-whatsapp .step-toggle', 'aria-expanded'), 'true');
    await context.close();
  });

  test('reset clears progress after confirmation', async () => {
    const { context, page } = await open(ANDROID);
    await page.getByRole('button', { name: 'Done, next step' }).click();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Reset progress' }).click();
    assert.equal(await page.textContent('#progress-text'), '0 of 2 steps done');
    await context.close();
  });
});

describe('on an iPhone', () => {
  test('detects iOS and shows iPhone-specific instructions', async () => {
    const { context, page, problems } = await open(IPHONE);
    assert.equal(await page.getAttribute('.platform-switch [data-platform="ios"]', 'aria-checked'), 'true');
    await page.locator('#step-delete-chat .step-toggle').click();
    assert.match(await page.locator('#step-delete-chat .step-body').innerText(), /Delete chat again to confirm/);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 0, `horizontal overflow of ${overflow}px`);
    assert.deepEqual(problems, []);
    await context.close();
  });

  test('the platform switch changes the instructions', async () => {
    const { context, page } = await open(IPHONE);
    await page.locator('#step-delete-chat .step-toggle').click();
    await page.locator('.platform-switch [data-platform="android"]').click();
    assert.equal(await page.getAttribute('.platform-switch [data-platform="android"]', 'aria-checked'), 'true');
    assert.doesNotMatch(await page.locator('#step-delete-chat .step-body').innerText(), /again to confirm/);
    await context.close();
  });
});

describe('on a laptop', () => {
  test('shows two columns and a QR code that opens the same plan on a phone', async () => {
    const { context, page, problems } = await open(LAPTOP, '?plan=full&platform=ios');
    assert.equal(await page.isVisible('#handoff'), true);
    assert.equal(await page.isVisible('#handoff-local'), true, 'warns that a localhost link only works on this computer');

    const side = await page.locator('.col-side').boundingBox();
    const main = await page.locator('.col-main').boundingBox();
    assert.ok(main.x > side.x + side.width - 1, 'main column sits to the right of the side column');

    // Rasterise the QR code in the page and decode it with an independent reader.
    const pixels = await page.evaluate(async () => {
      const svg = document.querySelector('#handoff-qr svg').outerHTML;
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 400;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, 400, 400);
      return Array.from(ctx.getImageData(0, 0, 400, 400).data);
    });
    const decoded = jsQR(new Uint8ClampedArray(pixels), 400, 400);
    assert.ok(decoded, 'QR code could not be read');
    assert.equal(decoded.data, baseUrl + '?plan=full&platform=ios');
    assert.equal(await page.textContent('#handoff-link'), decoded.data);

    // Phone-only steps carry a warning on a computer.
    assert.match(await page.locator('#step-download-data .step-body').innerText(), /Download your Muse data/);
    await page.locator('#step-disconnect-whatsapp .step-toggle').click();
    assert.match(await page.locator('#step-disconnect-whatsapp .step-body').innerText(), /Do this step on your phone/);
    assert.equal(await page.locator('a[href^="whatsapp://"]').count(), 0, 'no WhatsApp app link on a computer');
    assert.deepEqual(problems, []);
    await context.close();
  });

  test('a shared link preselects the plan and platform', async () => {
    const { context, page } = await open(LAPTOP, '?plan=meta-ai&platform=ios');
    assert.equal(await page.getAttribute('[data-plan="meta-ai"]', 'aria-checked'), 'true');
    assert.equal(await page.getAttribute('.platform-switch [data-platform="ios"]', 'aria-checked'), 'true');
    assert.equal(await page.textContent('#plan-title'), 'Limit Meta AI (the other assistant)');
    assert.equal(await stepItems(page).count(), 3);
    await context.close();
  });

  test('copy buttons put the exact command on the clipboard', async () => {
    const { context, page } = await open({ ...LAPTOP, permissions: ['clipboard-read', 'clipboard-write'] }, '?plan=meta-ai');
    await page.locator('#step-reset-meta-ai .step-toggle').click();
    await page.locator('#step-reset-meta-ai [data-copy="/reset-all-ais"]').click();
    await page.waitForSelector('#toast.show');
    assert.equal(await page.textContent('#toast'), 'Copied: /reset-all-ais');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '/reset-all-ais');

    await page.getByRole('button', { name: 'Copy checklist' }).click();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(text, /^Muse Off — Limit Meta AI/);
    assert.match(text, /\[ \] 2\. Delete Meta AI's copy of your chats/);
    await context.close();
  });

  test('every external link opens safely in a new tab', async () => {
    const { context, page } = await open(LAPTOP, '?plan=full');
    const unsafe = await page.$$eval('a[href^="http"]', (links) =>
      links
        .filter((a) => new URL(a.href).origin !== location.origin)
        .filter((a) => a.target !== '_blank' || !/noopener/.test(a.rel))
        .map((a) => a.href)
    );
    assert.deepEqual(unsafe, []);
    await context.close();
  });

  test('every button and link has an accessible name and ids are unique', async () => {
    const { context, page } = await open(LAPTOP, '?plan=full');
    await page.locator('#step-disconnect-whatsapp .step-toggle').click();
    await page.locator('#step-disconnect-whatsapp .method-alt summary').first().click();
    const report = await page.evaluate(() => {
      const unnamed = [...document.querySelectorAll('button, a[href]')]
        .filter((el) => el.offsetParent !== null)
        .filter((el) => !(el.getAttribute('aria-label') || el.textContent.trim()))
        .map((el) => el.outerHTML.slice(0, 80));
      const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
      const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
      return { unnamed, dupes };
    });
    assert.deepEqual(report, { unnamed: [], dupes: [] });
    await context.close();
  });

  test('print view expands every step', async () => {
    const { context, page } = await open(LAPTOP, '?plan=full');
    await page.emulateMedia({ media: 'print' });
    const hiddenBodies = await page.$$eval('.step-body', (bodies) => bodies.filter((b) => b.offsetParent === null).length);
    assert.equal(hiddenBodies, 0);
    assert.equal(await page.isHidden('.topbar'), true);
    await context.close();
  });

  test('works offline after the first visit', async () => {
    const { context, page } = await open(LAPTOP);
    await page.evaluate(() => navigator.serviceWorker.ready);
    // Wait until the service worker controls the page and the cache is filled.
    await page.reload();
    await page.waitForSelector('html.js-ready');
    assert.ok(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)));
    await context.setOffline(true);
    await page.reload();
    await page.waitForSelector('html.js-ready');
    assert.equal(await stepItems(page).count(), 2);
    assert.equal(await page.isVisible('#steps'), true);
    await context.setOffline(false);
    await context.close();
  });

  test('the manifest makes the app installable', async () => {
    const { context, page } = await open(LAPTOP);
    const manifest = await page.evaluate(async () => (await fetch('manifest.webmanifest')).json());
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.start_url, './');
    const sizes = manifest.icons.map((i) => i.sizes);
    assert.ok(sizes.includes('192x192') && sizes.includes('512x512'));
    assert.ok(manifest.icons.some((i) => i.purpose === 'maskable'));
    for (const icon of manifest.icons) {
      const status = await page.evaluate(async (src) => (await fetch(src)).status, icon.src);
      assert.equal(status, 200, icon.src);
    }
    await context.close();
  });
});

describe('dark mode and small screens', () => {
  test('renders without overflow on a 320px-wide phone in dark mode', async () => {
    const { context, page, problems } = await open({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, colorScheme: 'dark', userAgent: ANDROID.userAgent }, '?plan=full');
    await page.locator('#step-disconnect-whatsapp .step-toggle').click();
    await page.locator('#step-disconnect-whatsapp .method-alt summary').first().click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 0, `horizontal overflow of ${overflow}px`);
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    assert.equal(bg, 'rgb(11, 22, 23)');
    assert.deepEqual(problems, []);
    await context.close();
  });

  test('tap targets are at least 44px tall', async () => {
    const { context, page } = await open(ANDROID, '?plan=full');
    const small = await page.$$eval('button, .btn, summary', (els) =>
      els
        .filter((el) => el.offsetParent !== null)
        .map((el) => ({ text: el.textContent.trim().slice(0, 40), h: el.getBoundingClientRect().height }))
        .filter((r) => r.h < 44)
    );
    assert.deepEqual(small, []);
    await context.close();
  });
});
