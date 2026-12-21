/*
 * Muse Off — state, platform detection and helpers (no DOM access).
 * Kept separate from app.js so it can be unit tested in Node.
 */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'muse-off:v1';
  var PLATFORMS = ['android', 'ios'];

  function emptyState() {
    return { plan: null, platform: null, done: {} };
  }

  function normalize(raw, guide) {
    var state = emptyState();
    if (!raw || typeof raw !== 'object') return state;
    if (typeof raw.plan === 'string' && (!guide || findPlan(guide, raw.plan))) state.plan = raw.plan;
    if (PLATFORMS.indexOf(raw.platform) !== -1) state.platform = raw.platform;
    if (raw.done && typeof raw.done === 'object') {
      Object.keys(raw.done).forEach(function (id) {
        var when = raw.done[id];
        if ((!guide || guide.steps[id]) && typeof when === 'string' && when) state.done[id] = when;
      });
    }
    return state;
  }

  function load(storage, guide) {
    try {
      var text = storage && storage.getItem(STORAGE_KEY);
      return normalize(text ? JSON.parse(text) : null, guide);
    } catch (err) {
      return emptyState();
    }
  }

  function save(storage, state) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      return false; // private mode or storage full: the app still works, progress just isn't kept
    }
  }

  function clear(storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch (err) {
      /* ignore */
    }
  }

  /**
   * Detects the device from the user agent.
   * iPadOS reports itself as a Mac, so touch support is used to tell them apart.
   */
  function detectPlatform(userAgent, maxTouchPoints) {
    var ua = String(userAgent || '');
    if (/android/i.test(ua)) return { platform: 'android', mobile: true };
    if (/iphone|ipad|ipod/i.test(ua)) return { platform: 'ios', mobile: true };
    if (/macintosh/i.test(ua) && maxTouchPoints > 1) return { platform: 'ios', mobile: true };
    return { platform: null, mobile: false };
  }

  function findPlan(guide, id) {
    for (var i = 0; i < guide.plans.length; i++) if (guide.plans[i].id === id) return guide.plans[i];
    return null;
  }

  function progress(plan, done) {
    var total = plan.steps.length;
    var count = 0;
    var next = null;
    plan.steps.forEach(function (id) {
      if (done[id]) count++;
      else if (next === null) next = id;
    });
    return {
      done: count,
      total: total,
      percent: total ? Math.round((count / total) * 100) : 0,
      complete: total > 0 && count === total,
      next: next
    };
  }

  /** Reads ?plan=...&platform=... (or the same in the #hash) from a shared link. */
  function parseLink(search, hash, guide) {
    var out = { plan: null, platform: null };
    [search, hash].forEach(function (part) {
      if (!part) return;
      var query = String(part).replace(/^[?#]/, '');
      query.split('&').forEach(function (pair) {
        var idx = pair.indexOf('=');
        if (idx < 1) return;
        var key = decodeURIComponent(pair.slice(0, idx));
        var value = decodeURIComponent(pair.slice(idx + 1).replace(/\+/g, ' '));
        if (key === 'plan' && (!guide || findPlan(guide, value))) out.plan = value;
        if (key === 'platform' && PLATFORMS.indexOf(value) !== -1) out.platform = value;
      });
    });
    return out;
  }

  /** Builds a link to this page with the plan (and platform) preselected. */
  function shareUrl(location, plan, platform) {
    var base = String(location.origin || '') + String(location.pathname || '/');
    if (!location.origin || location.origin === 'null') base = String(location.href || '').split(/[?#]/)[0];
    var params = [];
    if (plan) params.push('plan=' + encodeURIComponent(plan));
    if (platform) params.push('platform=' + encodeURIComponent(platform));
    return base + (params.length ? '?' + params.join('&') : '');
  }

  /** Removes the inline markup used in guide.js, for plain text output. */
  function plainText(text) {
    return String(text)
      .replace(/\[\[(.+?)\]\]/g, '"$1"')
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/`(.+?)`/g, '"$1"')
      .replace(/\{more\}/g, '⋮ (more options)')
      .replace(/\{trash\}/g, 'the trash icon')
      .replace(/\{send\}/g, 'Send');
  }

  function lineFor(line, platform) {
    if (typeof line === 'string') return line;
    return line[platform] || line.android || line.ios || '';
  }

  /** A plain-text checklist that can be shared by message or email. */
  function summary(guide, state, options) {
    options = options || {};
    var plan = findPlan(guide, state.plan) || guide.plans[0];
    var platform = state.platform || 'android';
    var p = progress(plan, state.done);
    var out = [];
    out.push('Muse Off — ' + plan.title);
    out.push('Progress: ' + p.done + ' of ' + p.total + ' steps done' + (p.complete ? ' ✓' : ''));
    if (options.date) out.push('Date: ' + options.date);
    out.push('');
    plan.steps.forEach(function (id, index) {
      var step = guide.steps[id];
      out.push((state.done[id] ? '[x] ' : '[ ] ') + (index + 1) + '. ' + plainText(step.title));
      if (options.detailed && !state.done[id]) {
        var method = step.methods[0];
        method.lines.forEach(function (line) {
          out.push('     - ' + plainText(lineFor(line, platform)));
        });
      }
    });
    if (options.url) {
      out.push('');
      out.push('Guide: ' + options.url);
    }
    return out.join('\n');
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    PLATFORMS: PLATFORMS,
    emptyState: emptyState,
    normalize: normalize,
    load: load,
    save: save,
    clear: clear,
    detectPlatform: detectPlatform,
    findPlan: findPlan,
    progress: progress,
    parseLink: parseLink,
    shareUrl: shareUrl,
    plainText: plainText,
    lineFor: lineFor,
    summary: summary
  };

  root.MuseOff = root.MuseOff || {};
  root.MuseOff.state = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
