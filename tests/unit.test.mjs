// Unit tests: guide content integrity, state helpers and the QR encoder.
// Run: npm run test:unit
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const guide = require('../public/js/guide.js');
const S = require('../public/js/state.js');
const qr = require('../public/js/qr.js');
const jsQR = require('jsqr');

const ICON_NAMES = ['more', 'trash', 'send'];

function allStrings(step) {
  const out = [step.title, step.summary, step.check || '', step.danger || ''];
  (step.notes || []).forEach((n) => out.push(n));
  (step.limits || []).forEach((n) => out.push(n));
  step.methods.forEach((m) => {
    out.push(m.title, m.alt || '');
    m.lines.forEach((l) => (typeof l === 'string' ? out.push(l) : out.push(l.android, l.ios)));
  });
  return out;
}

describe('guide content', () => {
  test('has a valid verification date', () => {
    assert.match(guide.verifiedOn, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(!Number.isNaN(Date.parse(guide.verifiedOn)));
  });

  test('plan ids are unique and exactly one is recommended', () => {
    const ids = guide.plans.map((p) => p.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(guide.plans.filter((p) => p.recommended).length, 1);
  });

  test('every plan is complete and only references existing steps once', () => {
    for (const plan of guide.plans) {
      assert.ok(plan.title && plan.tagline && plan.description && plan.doneMessage, plan.id);
      assert.ok(plan.minutes > 0, plan.id);
      assert.ok(plan.steps.length > 0, plan.id);
      assert.equal(new Set(plan.steps).size, plan.steps.length, `duplicate step in ${plan.id}`);
      for (const id of plan.steps) assert.ok(guide.steps[id], `${plan.id} -> missing step ${id}`);
    }
  });

  test('every step is used by at least one plan', () => {
    const used = new Set(guide.plans.flatMap((p) => p.steps));
    for (const id of Object.keys(guide.steps)) assert.ok(used.has(id), `unused step ${id}`);
  });

  test('every step has the required fields and valid instructions', () => {
    for (const [id, step] of Object.entries(guide.steps)) {
      assert.ok(step.title && step.summary && step.where, id);
      assert.ok(step.minutes > 0, id);
      assert.ok(Array.isArray(step.methods) && step.methods.length > 0, id);
      for (const method of step.methods) {
        assert.ok(method.title, `${id} method title`);
        assert.ok(method.lines.length > 0, `${id} method lines`);
        for (const line of method.lines) {
          if (typeof line === 'string') assert.ok(line.trim(), id);
          else assert.ok(line.android && line.ios, `${id}: platform line needs android and ios`);
        }
        for (const text of method.copy || []) assert.ok(text.trim(), `${id} copy text`);
        for (const link of [method.link, ...(method.links || [])].filter(Boolean)) {
          assert.ok(link.label, `${id} link label`);
          assert.ok(guide.sources[link.source], `${id} link source ${link.source}`);
        }
      }
      assert.ok(Array.isArray(step.sources) && step.sources.length > 0, `${id} needs a source`);
      for (const key of step.sources) assert.ok(guide.sources[key], `${id} -> missing source ${key}`);
    }
  });

  test('inline markup is balanced and only uses known icons', () => {
    for (const [id, step] of Object.entries(guide.steps)) {
      for (const text of allStrings(step)) {
        assert.equal((text.match(/\[\[/g) || []).length, (text.match(/\]\]/g) || []).length, `${id}: ${text}`);
        assert.equal((text.match(/`/g) || []).length % 2, 0, `${id}: ${text}`);
        assert.equal((text.match(/\*\*/g) || []).length % 2, 0, `${id}: ${text}`);
        for (const [, name] of text.matchAll(/\{(\w+)\}/g)) assert.ok(ICON_NAMES.includes(name), `${id}: unknown icon {${name}}`);
      }
    }
  });

  test('all sources are https links with a title and publisher', () => {
    for (const [key, s] of Object.entries(guide.sources)) {
      assert.ok(s.title && s.publisher, key);
      assert.match(s.url, /^https:\/\/[^\s]+$/, key);
    }
  });

  test('FAQ entries are complete and cite existing sources', () => {
    assert.ok(guide.faq.length >= 5);
    for (const item of guide.faq) {
      assert.ok(item.q.endsWith('?'), item.q);
      assert.ok(item.a.length > 20, item.q);
      for (const key of item.sources) assert.ok(guide.sources[key], `${item.q} -> ${key}`);
    }
  });

  test('the off switch uses the official labels and commands', () => {
    const step = guide.steps['disconnect-whatsapp'];
    const text = allStrings(step).join('\n');
    assert.match(text, /\[\[Disconnect from …\]\]/);
    assert.match(text, /\[\[Disconnect\]\]/);
    assert.match(text, /\[\[Messaging channels\]\]/);
    assert.deepEqual(step.methods[1].copy, ['Disconnect my WhatsApp account', 'Unlink my WhatsApp account']);
    assert.ok(step.phoneOnly);
    assert.deepEqual(guide.steps['reset-meta-ai'].methods[0].copy, ['/reset-all-ais', '/reset-ai']);
  });

  test('irreversible steps carry a warning', () => {
    assert.ok(guide.steps['reset-muse'].danger);
    assert.ok(guide.steps['reset-meta-ai'].danger);
  });

  test('the full plan saves data first and erases last', () => {
    const full = S.findPlan(guide, 'full');
    assert.equal(full.steps[0], 'download-data');
    assert.equal(full.steps[full.steps.length - 1], 'reset-muse');
    // connectors and saved logins are removed while Muse is still reachable from WhatsApp
    assert.ok(full.steps.indexOf('disconnect-connectors') < full.steps.indexOf('disconnect-whatsapp'));
    assert.ok(full.steps.indexOf('delete-logins') < full.steps.indexOf('disconnect-whatsapp'));
  });
});

describe('state helpers', () => {
  const UA = {
    android: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36',
    iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    ipadDesktop: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
    windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
  };

  test('detectPlatform recognises phones, iPads and computers', () => {
    assert.deepEqual(S.detectPlatform(UA.android, 5), { platform: 'android', mobile: true });
    assert.deepEqual(S.detectPlatform(UA.iphone, 5), { platform: 'ios', mobile: true });
    assert.deepEqual(S.detectPlatform(UA.ipadDesktop, 5), { platform: 'ios', mobile: true });
    assert.deepEqual(S.detectPlatform(UA.ipadDesktop, 0), { platform: null, mobile: false });
    assert.deepEqual(S.detectPlatform(UA.windows, 0), { platform: null, mobile: false });
    assert.deepEqual(S.detectPlatform(undefined, undefined), { platform: null, mobile: false });
  });

  function memoryStorage(initial) {
    const data = { ...initial };
    return {
      data,
      getItem: (k) => (k in data ? data[k] : null),
      setItem: (k, v) => { data[k] = String(v); },
      removeItem: (k) => { delete data[k]; }
    };
  }

  test('save and load round-trip', () => {
    const storage = memoryStorage();
    const state = { plan: 'full', platform: 'ios', done: { 'reset-muse': '2026-12-21T10:00:00.000Z' } };
    assert.equal(S.save(storage, state), true);
    assert.deepEqual(S.load(storage, guide), state);
  });

  test('load ignores corrupt or unknown data', () => {
    assert.deepEqual(S.load(memoryStorage({ [S.STORAGE_KEY]: '{not json' }), guide), S.emptyState());
    assert.deepEqual(S.load(null, guide), S.emptyState());
    const storage = memoryStorage({
      [S.STORAGE_KEY]: JSON.stringify({ plan: 'nope', platform: 'windows-phone', done: { 'delete-chat': 'x', ghost: 'y', 'reset-muse': 5 } })
    });
    assert.deepEqual(S.load(storage, guide), { plan: null, platform: null, done: { 'delete-chat': 'x' } });
  });

  test('save reports failure instead of throwing', () => {
    const broken = { setItem() { throw new Error('QuotaExceeded'); } };
    assert.equal(S.save(broken, S.emptyState()), false);
    assert.doesNotThrow(() => S.clear({ removeItem() { throw new Error('nope'); } }));
  });

  test('progress counts done steps and finds the next one', () => {
    const plan = S.findPlan(guide, 'full');
    let p = S.progress(plan, {});
    assert.deepEqual(p, { done: 0, total: 7, percent: 0, complete: false, next: 'download-data' });
    p = S.progress(plan, { 'download-data': 'x', 'training-off': 'x' });
    assert.equal(p.done, 2);
    assert.equal(p.percent, 29);
    assert.equal(p.next, 'disconnect-connectors');
    const all = Object.fromEntries(plan.steps.map((id) => [id, 'x']));
    p = S.progress(plan, all);
    assert.equal(p.complete, true);
    assert.equal(p.next, null);
    assert.equal(p.percent, 100);
  });

  test('parseLink reads plan and platform from query or hash', () => {
    assert.deepEqual(S.parseLink('?plan=full&platform=ios', '', guide), { plan: 'full', platform: 'ios' });
    assert.deepEqual(S.parseLink('', '#plan=meta-ai', guide), { plan: 'meta-ai', platform: null });
    assert.deepEqual(S.parseLink('?plan=evil&platform=symbian&x', '', guide), { plan: null, platform: null });
    assert.deepEqual(S.parseLink('?plan=%6Cimit', '', guide), { plan: 'limit', platform: null });
  });

  test('shareUrl builds a clean link', () => {
    const loc = { origin: 'https://example.github.io', pathname: '/muse-off/', href: 'https://example.github.io/muse-off/?x=1#y' };
    assert.equal(S.shareUrl(loc, 'full', 'ios'), 'https://example.github.io/muse-off/?plan=full&platform=ios');
    assert.equal(S.shareUrl(loc, null, null), 'https://example.github.io/muse-off/');
    const file = { origin: 'null', pathname: '/home/me/index.html', href: 'file:///home/me/index.html?plan=x' };
    assert.equal(S.shareUrl(file, 'quick'), 'file:///home/me/index.html?plan=quick');
  });

  test('plainText removes the guide markup', () => {
    assert.equal(S.plainText('Tap [[Disconnect]] then {more} and type `hi` **now**'), 'Tap "Disconnect" then ⋮ (more options) and type "hi" now');
  });

  test('lineFor picks the right platform', () => {
    const line = { android: 'A', ios: 'I' };
    assert.equal(S.lineFor(line, 'ios'), 'I');
    assert.equal(S.lineFor(line, 'android'), 'A');
    assert.equal(S.lineFor('same', 'ios'), 'same');
  });

  test('summary is a readable checklist', () => {
    const text = S.summary(guide, { plan: 'quick', platform: 'ios', done: { 'disconnect-whatsapp': 'x' } }, {
      detailed: true,
      url: 'https://example.com/',
      date: 'December 21, 2026'
    });
    assert.match(text, /Muse Off — Turn Muse off in WhatsApp/);
    assert.match(text, /Progress: 1 of 2 steps done/);
    assert.match(text, /\[x\] 1\. Disconnect Muse from WhatsApp/);
    assert.match(text, /\[ \] 2\. Delete the Muse chat from WhatsApp/);
    assert.match(text, /Tap "Delete chat", then tap "Delete chat" again to confirm\./);
    assert.match(text, /Guide: https:\/\/example\.com\//);
    assert.doesNotMatch(text, /\[\[|\]\]|\{more\}/);
  });
});

describe('QR encoder', () => {
  function decode(code, scale = 4, margin = 4) {
    const n = (code.size + margin * 2) * scale;
    const px = new Uint8ClampedArray(n * n * 4).fill(255);
    for (let r = 0; r < code.size; r++) {
      for (let c = 0; c < code.size; c++) {
        if (!code.modules[r][c]) continue;
        for (let y = 0; y < scale; y++) {
          for (let x = 0; x < scale; x++) {
            const i = (((r + margin) * scale + y) * n + ((c + margin) * scale + x)) * 4;
            px[i] = px[i + 1] = px[i + 2] = 0;
          }
        }
      }
    }
    const result = jsQR(px, n, n);
    return result && result.data;
  }

  const base = 'https://favoritedevx.github.io/muse-off/?plan=full&platform=ios#';
  const text = (len) => (base + 'abcdefghijklmnopqrstuvwxyz0123456789'.repeat(8)).slice(0, len);

  test('encodes every version from 1 to 10 into a readable code', () => {
    // lengths at and just past each version's byte capacity
    const lengths = [1, 14, 15, 26, 27, 42, 43, 62, 63, 84, 85, 106, 107, 122, 123, 152, 153, 180, 181, 213];
    const versions = new Set();
    for (const len of lengths) {
      const code = qr.encode(text(len));
      versions.add(code.version);
      assert.equal(code.size, code.version * 4 + 17);
      assert.equal(decode(code), text(len), `length ${len} (version ${code.version})`);
    }
    assert.deepEqual([...versions].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  test('every mask pattern produces a readable code', () => {
    for (const len of [40, 130, 200]) {
      for (let mask = 0; mask < 8; mask++) {
        const code = qr.encode(text(len), { mask });
        assert.equal(code.mask, mask);
        assert.equal(decode(code), text(len), `length ${len} mask ${mask}`);
      }
    }
  });

  test('encodes UTF-8 text', () => {
    const value = 'Café — naïve résumé ✓ 日本語';
    assert.equal(decode(qr.encode(value)), value);
  });

  test('rejects text that is too long and invalid masks', () => {
    assert.throws(() => qr.encode('x'.repeat(214)), RangeError);
    assert.throws(() => qr.encode('x', { mask: 8 }), RangeError);
    assert.throws(() => qr.encode('x', { mask: 1.5 }), RangeError);
  });

  test('toSvg returns an accessible, escaped SVG', () => {
    const svg = qr.toSvg(qr.encode('hi'), { margin: 2, title: 'A <b>"code"</b>' });
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 25 25"/);
    assert.match(svg, /<title>A &lt;b&gt;&quot;code&quot;&lt;\/b&gt;<\/title>/);
    assert.doesNotMatch(svg, /<b>/);
  });
});
