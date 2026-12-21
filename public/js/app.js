/*
 * Muse Off — user interface.
 * Renders the guide from guide.js, keeps progress in localStorage and
 * never talks to any server.
 */
(function () {
  'use strict';

  var M = window.MuseOff || {};
  var guide = M.guide;
  var S = M.state;
  var QR = M.qr;
  if (!guide || !S) return;

  var storage = safeStorage();
  var device = S.detectPlatform(navigator.userAgent, navigator.maxTouchPoints || 0);
  var state = S.load(storage, guide);
  var openStep = null;

  // A shared link (?plan=full&platform=ios) wins over what was saved before.
  var fromLink = S.parseLink(location.search, location.hash, guide);
  if (fromLink.plan) state.plan = fromLink.plan;
  if (fromLink.platform) state.platform = fromLink.platform;
  if (!state.platform) state.platform = device.platform || 'android';
  if (!state.plan) state.plan = recommendedPlan().id;

  var el = {
    platformButtons: document.querySelectorAll('.platform-switch [data-platform]'),
    plans: document.getElementById('plans'),
    planTitle: document.getElementById('plan-title'),
    planDescription: document.getElementById('plan-description'),
    progressBar: document.getElementById('progress-bar'),
    progressFill: document.getElementById('progress-fill'),
    progressText: document.getElementById('progress-text'),
    steps: document.getElementById('steps'),
    complete: document.getElementById('complete'),
    completeText: document.getElementById('complete-text'),
    otherPlans: document.getElementById('other-plans'),
    handoff: document.getElementById('handoff'),
    handoffQr: document.getElementById('handoff-qr'),
    handoffLink: document.getElementById('handoff-link'),
    handoffLocal: document.getElementById('handoff-local'),
    faq: document.getElementById('faq-list'),
    sources: document.getElementById('source-list'),
    verified: document.querySelectorAll('[data-verified]'),
    toast: document.getElementById('toast')
  };

  // ---------------------------------------------------------------- helpers

  function safeStorage() {
    try {
      var probe = '__muse_off_probe__';
      window.localStorage.setItem(probe, probe);
      window.localStorage.removeItem(probe);
      return window.localStorage;
    } catch (err) {
      var memory = {};
      return {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(memory, k) ? memory[k] : null; },
        setItem: function (k, v) { memory[k] = String(v); },
        removeItem: function (k) { delete memory[k]; }
      };
    }
  }

  function recommendedPlan() {
    for (var i = 0; i < guide.plans.length; i++) if (guide.plans[i].recommended) return guide.plans[i];
    return guide.plans[0];
  }

  function currentPlan() {
    return S.findPlan(guide, state.plan) || recommendedPlan();
  }

  function persist() {
    S.save(storage, state);
  }

  function h(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        var value = attrs[key];
        if (value === null || value === undefined || value === false) return;
        if (key === 'className') node.className = value;
        else if (key === 'text') node.textContent = value;
        else if (key.slice(0, 2) === 'on') node.addEventListener(key.slice(2), value);
        else node.setAttribute(key, value === true ? '' : value);
      });
    }
    (children || []).forEach(function (child) {
      if (child === null || child === undefined || child === false) return;
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    });
    return node;
  }

  var ICONS = {
    more: 'M12 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    trash: 'M9 3h6l1 2h4v2H4V5h4l1-2zm-3 6h12l-1 12H7L6 9zm4 2v8h2v-8h-2zm4 0v8h2v-8h-2z',
    send: 'M3 20.5 21 12 3 3.5 3 10l12 2-12 2z',
    check: 'M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6L20.1 8.4 18.7 7z',
    chevron: 'M8.6 5.6 7.2 7l5 5-5 5 1.4 1.4 6.4-6.4z',
    copy: 'M8 3h10a2 2 0 0 1 2 2v12h-2V5H8V3zM5 7h9a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zm0 2v11h9V9H5z',
    external: 'M14 3h7v7h-2V6.4l-9.3 9.3-1.4-1.4L17.6 5H14V3zM5 5h6v2H5v12h12v-6h2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
    phone: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 3v13h10V5H7zm5 14.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2z'
  };
  var ICON_LABELS = { more: 'More options (⋮)', trash: 'Delete', send: 'Send' };

  function icon(name, label) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'icon icon-' + name);
    if (label) {
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', label);
    } else {
      svg.setAttribute('aria-hidden', 'true');
    }
    svg.setAttribute('focusable', 'false');
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', ICONS[name]);
    svg.appendChild(path);
    return svg;
  }

  /** Turns the guide's inline markup into safe DOM nodes (no innerHTML). */
  function rich(text) {
    var frag = document.createDocumentFragment();
    var pattern = /\[\[(.+?)\]\]|\*\*(.+?)\*\*|`(.+?)`|\{(more|trash|send)\}/g;
    var last = 0;
    var match;
    while ((match = pattern.exec(text))) {
      if (match.index > last) frag.appendChild(document.createTextNode(text.slice(last, match.index)));
      if (match[1]) frag.appendChild(h('span', { className: 'ui-label', text: match[1] }));
      else if (match[2]) frag.appendChild(h('strong', { text: match[2] }));
      else if (match[3]) frag.appendChild(h('code', { text: match[3] }));
      else if (match[4]) frag.appendChild(h('span', { className: 'ui-icon' }, [icon(match[4], ICON_LABELS[match[4]])]));
      last = pattern.lastIndex;
    }
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    return frag;
  }

  function richEl(tag, text, attrs) {
    var node = h(tag, attrs);
    node.appendChild(rich(text));
    return node;
  }

  var toastTimer = null;
  function toast(message) {
    el.toast.textContent = message;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.remove('show');
    }, 2600);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    var area = h('textarea', { readonly: true, 'aria-hidden': 'true', className: 'offscreen' });
    area.value = text;
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (err) {
      ok = false;
    }
    document.body.removeChild(area);
    return ok;
  }

  function copyWithToast(text, what) {
    copyText(text).then(function (ok) {
      toast(ok ? 'Copied: ' + what : 'Could not copy. Select the text and copy it manually.');
    });
  }

  function formatDate(iso) {
    var parts = iso.split('-').map(Number);
    var date = new Date(parts[0], parts[1] - 1, parts[2]);
    try {
      return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    } catch (err) {
      return iso;
    }
  }

  function isLocalAddress() {
    return location.protocol === 'file:' || /^(localhost|127\.|0\.0\.0\.0|\[?::1\]?$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);
  }

  function pageUrl() {
    return S.shareUrl(location, state.plan, state.platform);
  }

  // ------------------------------------------------------------- rendering

  function renderPlatform() {
    Array.prototype.forEach.call(el.platformButtons, function (btn) {
      var active = btn.getAttribute('data-platform') === state.platform;
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
      btn.tabIndex = active ? 0 : -1;
    });
  }

  function renderPlans() {
    el.plans.textContent = '';
    guide.plans.forEach(function (plan) {
      var selected = plan.id === state.plan;
      var p = S.progress(plan, state.done);
      var badge = p.complete ? h('span', { className: 'badge badge-done', text: 'Done' })
        : plan.recommended ? h('span', { className: 'badge', text: 'Recommended' }) : null;
      var card = h('button', {
        type: 'button',
        className: 'plan' + (selected ? ' is-selected' : ''),
        role: 'radio',
        'aria-checked': selected ? 'true' : 'false',
        tabindex: selected ? '0' : '-1',
        'data-plan': plan.id,
        onclick: function () { selectPlan(plan.id, true); },
        onkeydown: onRadioKey
      }, [
        h('span', { className: 'plan-head' }, [h('span', { className: 'plan-title', text: plan.title }), badge]),
        h('span', { className: 'plan-tagline', text: plan.tagline }),
        h('span', { className: 'plan-meta', text: plan.steps.length + ' steps · about ' + plan.minutes + ' min' + (p.done && !p.complete ? ' · ' + p.done + ' done' : '') })
      ]);
      el.plans.appendChild(card);
    });
  }

  function onRadioKey(event) {
    var keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
    if (keys.indexOf(event.key) === -1) return;
    event.preventDefault();
    var group = event.currentTarget.parentNode;
    var items = Array.prototype.slice.call(group.querySelectorAll('[role="radio"]'));
    var index = items.indexOf(event.currentTarget);
    var delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
    var next = items[(index + delta + items.length) % items.length];
    next.click();
    var focusTarget = group.querySelector('[aria-checked="true"]') || next;
    focusTarget.focus();
  }

  function renderProgress() {
    var plan = currentPlan();
    var p = S.progress(plan, state.done);
    el.planTitle.textContent = plan.title;
    el.planDescription.textContent = plan.description;
    el.progressText.textContent = p.done + ' of ' + p.total + ' steps done';
    el.progressBar.setAttribute('aria-valuenow', String(p.percent));
    el.progressBar.setAttribute('aria-valuetext', p.done + ' of ' + p.total + ' steps done');
    el.progressFill.style.width = p.percent + '%';

    el.complete.hidden = !p.complete;
    if (p.complete) {
      el.completeText.textContent = plan.doneMessage || 'You finished this plan.';
      el.otherPlans.textContent = '';
      guide.plans.forEach(function (other) {
        if (other.id === plan.id || S.progress(other, state.done).complete) return;
        el.otherPlans.appendChild(h('button', {
          type: 'button',
          className: 'btn btn-secondary',
          onclick: function () { selectPlan(other.id, true); },
          text: other.title
        }));
      });
    }
  }

  function renderSteps() {
    var plan = currentPlan();
    el.steps.textContent = '';
    plan.steps.forEach(function (id, index) {
      el.steps.appendChild(renderStep(id, index));
    });
  }

  function renderStep(id, index) {
    var step = guide.steps[id];
    var done = Boolean(state.done[id]);
    var expanded = openStep === id;
    var bodyId = 'step-body-' + id;

    var meta = [step.where, 'about ' + step.minutes + ' min'];
    if (step.optional) meta.push('optional');

    var toggle = h('button', {
      type: 'button',
      className: 'step-toggle',
      'aria-expanded': expanded ? 'true' : 'false',
      'aria-controls': bodyId,
      onclick: function () { toggleStep(id); }
    }, [
      h('span', { className: 'step-num', 'aria-hidden': 'true' }, [done ? icon('check') : String(index + 1)]),
      h('span', { className: 'step-heading' }, [
        h('span', { className: 'step-title' }, [
          done ? h('span', { className: 'visually-hidden', text: 'Done: ' }) : null,
          'Step ' + (index + 1) + '. ',
          rich(step.title)
        ]),
        h('span', { className: 'step-meta', text: meta.join(' · ') })
      ]),
      icon('chevron')
    ]);

    var body = h('div', { className: 'step-body', id: bodyId, hidden: !expanded });
    body.appendChild(richEl('p', step.summary, { className: 'step-summary' }));

    if (step.danger) {
      body.appendChild(h('p', { className: 'callout callout-danger' }, [h('strong', { text: 'Warning: ' }), rich(step.danger)]));
    }
    if (step.phoneOnly && !device.mobile) {
      body.appendChild(h('p', { className: 'callout callout-info' }, [
        icon('phone'),
        h('span', { text: 'Do this step on your phone. It does not work on WhatsApp Web or the computer app.' })
      ]));
    }

    step.methods.forEach(function (method, i) {
      var section = renderMethod(step, method);
      if (i === 0) {
        body.appendChild(section);
      } else {
        var details = h('details', { className: 'method-alt' }, [
          h('summary', { text: 'Another way: ' + method.title.replace(/^\w/, function (c) { return c.toLowerCase(); }) })
        ]);
        details.appendChild(section);
        body.appendChild(details);
      }
    });

    if (step.check) {
      body.appendChild(h('p', { className: 'check' }, [h('strong', { text: 'How to check: ' }), rich(step.check)]));
    }

    if (step.notes && step.notes.length) {
      body.appendChild(h('h4', { className: 'subhead', text: 'Good to know' }));
      body.appendChild(h('ul', { className: 'notes' }, step.notes.map(function (n) { return richEl('li', n); })));
    }
    if (step.limits && step.limits.length) {
      body.appendChild(h('h4', { className: 'subhead', text: 'What this does not do' }));
      body.appendChild(h('ul', { className: 'notes notes-limits' }, step.limits.map(function (n) { return richEl('li', n); })));
    }

    if (step.sources && step.sources.length) {
      var src = h('p', { className: 'step-source' }, [h('span', { text: step.sources.length > 1 ? 'Sources: ' : 'Source: ' })]);
      step.sources.forEach(function (key, i) {
        var s = guide.sources[key];
        if (i) src.appendChild(document.createTextNode(' · '));
        src.appendChild(h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', text: s.title }));
        src.appendChild(document.createTextNode(' (' + s.publisher + (s.independent ? ', independent' : '') + ')'));
      });
      body.appendChild(src);
    }

    body.appendChild(h('div', { className: 'step-actions' }, [
      h('button', {
        type: 'button',
        className: done ? 'btn btn-secondary' : 'btn btn-primary',
        'data-action': 'toggle-done',
        onclick: function () { setDone(id, !done); }
      }, [done ? 'Mark as not done' : (step.repeatable ? 'I did this for my important chats' : 'Done, next step')])
    ]));

    return h('li', {
      className: 'step' + (done ? ' is-done' : '') + (expanded ? ' is-open' : '') + (step.danger ? ' is-danger' : ''),
      id: 'step-' + id,
      'data-step': id
    }, [toggle, body]);
  }

  function renderMethod(step, method) {
    var section = h('div', { className: 'method' });
    if (step.methods.length > 1) section.appendChild(h('h4', { className: 'method-title', text: method.title }));
    var list = h('ol', { className: 'instructions' });
    method.lines.forEach(function (line) {
      list.appendChild(richEl('li', S.lineFor(line, state.platform)));
    });
    section.appendChild(list);
    if (method.alt) section.appendChild(richEl('p', method.alt, { className: 'method-note' }));

    if (method.copy && method.copy.length) {
      var copies = h('div', { className: 'copy-row' });
      method.copy.forEach(function (text, i) {
        copies.appendChild(h('button', {
          type: 'button',
          className: 'copy-chip' + (i === 0 ? ' is-main' : ''),
          'data-copy': text,
          'aria-label': 'Copy the message: ' + text,
          onclick: function () { copyWithToast(text, text); }
        }, [icon('copy'), h('code', { text: text })]));
      });
      section.appendChild(copies);
      if (method.prefill && device.mobile) {
        section.appendChild(h('p', { className: 'prefill' }, [
          h('a', {
            className: 'btn btn-secondary',
            href: 'whatsapp://send?text=' + encodeURIComponent(method.copy[0])
          }, ['Open WhatsApp with this message']),
          h('span', { className: 'hint', text: 'Pick your Muse chat in the list, then tap Send. If it is not in the list, copy the message instead.' })
        ]));
      }
    }

    var links = (method.links || []).slice();
    if (method.link) links.unshift(method.link);
    if (links.length) {
      var row = h('div', { className: 'link-row' });
      links.forEach(function (link) {
        var s = guide.sources[link.source];
        row.appendChild(h('a', {
          className: 'btn ' + (link === method.link ? 'btn-primary' : 'btn-secondary'),
          href: s.url,
          target: '_blank',
          rel: 'noopener noreferrer'
        }, [link.label, icon('external')]));
      });
      section.appendChild(row);
    }
    return section;
  }

  function renderFaq() {
    el.faq.textContent = '';
    guide.faq.forEach(function (item) {
      var answer = h('div', { className: 'faq-answer' }, [richEl('p', item.a)]);
      if (item.sources && item.sources.length) {
        var src = h('p', { className: 'step-source' }, [h('span', { text: 'Source: ' })]);
        item.sources.forEach(function (key, i) {
          var s = guide.sources[key];
          if (i) src.appendChild(document.createTextNode(' · '));
          src.appendChild(h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', text: s.publisher }));
        });
        answer.appendChild(src);
      }
      el.faq.appendChild(h('details', { className: 'faq-item' }, [h('summary', { text: item.q }), answer]));
    });
  }

  function renderSources() {
    el.sources.textContent = '';
    Object.keys(guide.sources).forEach(function (key) {
      var s = guide.sources[key];
      if (s.form) return;
      el.sources.appendChild(h('li', null, [
        h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', text: s.title }),
        h('span', { className: 'muted', text: ' — ' + s.publisher + (s.independent ? ' (independent)' : '') })
      ]));
    });
    Array.prototype.forEach.call(el.verified, function (node) {
      node.textContent = formatDate(guide.verifiedOn);
      if (node.tagName === 'TIME') node.setAttribute('datetime', guide.verifiedOn);
    });
  }

  function renderHandoff() {
    if (device.mobile) {
      el.handoff.hidden = true;
      return;
    }
    el.handoff.hidden = false;
    var url = pageUrl();
    el.handoffLink.textContent = url;
    el.handoffLink.href = url;
    el.handoffLocal.hidden = !isLocalAddress();
    if (QR) {
      try {
        var code = QR.encode(url);
        var svg = QR.toSvg(code, { margin: 2, title: 'QR code to open this guide on your phone' });
        var doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
        el.handoffQr.textContent = '';
        el.handoffQr.appendChild(document.importNode(doc.documentElement, true));
      } catch (err) {
        el.handoffQr.textContent = '';
      }
    }
  }

  function renderAll() {
    renderPlatform();
    renderPlans();
    renderProgress();
    renderSteps();
    renderHandoff();
  }

  // --------------------------------------------------------------- actions

  function selectPlan(id, scroll) {
    if (!S.findPlan(guide, id)) return;
    state.plan = id;
    var p = S.progress(currentPlan(), state.done);
    openStep = p.next;
    persist();
    renderAll();
    updateUrl();
    if (scroll) scrollToEl(document.getElementById('checklist'));
  }

  function setPlatform(platform) {
    if (S.PLATFORMS.indexOf(platform) === -1) return;
    state.platform = platform;
    persist();
    renderAll();
    updateUrl();
  }

  function toggleStep(id) {
    openStep = openStep === id ? null : id;
    renderSteps();
    var node = document.getElementById('step-' + id);
    if (node) node.querySelector('.step-toggle').focus();
  }

  function setDone(id, done) {
    if (done) state.done[id] = new Date().toISOString();
    else delete state.done[id];
    persist();
    var plan = currentPlan();
    var p = S.progress(plan, state.done);
    openStep = done ? p.next : id;
    renderPlans();
    renderProgress();
    renderSteps();
    if (done && p.complete) {
      scrollToEl(el.complete);
      el.complete.focus();
      toast('All steps done!');
    } else if (openStep) {
      var node = document.getElementById('step-' + openStep);
      if (node) {
        scrollToEl(node);
        node.querySelector('.step-toggle').focus({ preventScroll: true });
      }
    }
  }

  function scrollToEl(node) {
    if (!node) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  function updateUrl() {
    if (!window.history || !history.replaceState || location.protocol === 'file:') return;
    try {
      history.replaceState(null, '', S.shareUrl(location, state.plan, state.platform));
    } catch (err) {
      /* ignore */
    }
  }

  function shareGuide() {
    var url = pageUrl();
    var data = {
      title: 'Muse Off',
      text: 'How to turn off Muse, the AI agent in WhatsApp, step by step:',
      url: url
    };
    if (navigator.share) {
      navigator.share(data).catch(function () { /* cancelled */ });
    } else {
      copyWithToast(url, 'link to this guide');
    }
  }

  function copyChecklist() {
    var text = S.summary(guide, state, {
      detailed: true,
      url: pageUrl(),
      date: formatDate(new Date().toISOString().slice(0, 10))
    });
    copyWithToast(text, 'checklist');
  }

  function resetProgress() {
    if (!window.confirm('Clear your progress on this device? This does not change anything in WhatsApp or Muse.')) return;
    S.clear(storage);
    state.done = {};
    openStep = S.progress(currentPlan(), state.done).next;
    persist();
    renderAll();
    toast('Progress cleared.');
  }

  function printGuide() {
    window.print();
  }

  // ------------------------------------------------------------------ wiring

  Array.prototype.forEach.call(el.platformButtons, function (btn) {
    btn.addEventListener('click', function () { setPlatform(btn.getAttribute('data-platform')); });
    btn.addEventListener('keydown', onRadioKey);
  });

  document.addEventListener('click', function (event) {
    var target = event.target.closest ? event.target.closest('[data-command]') : null;
    if (!target) return;
    var command = target.getAttribute('data-command');
    if (command === 'share') shareGuide();
    else if (command === 'copy-checklist') copyChecklist();
    else if (command === 'reset') resetProgress();
    else if (command === 'print') printGuide();
    else if (command === 'copy-link') copyWithToast(pageUrl(), 'link to this guide');
    else if (command === 'start') {
      var p = S.progress(currentPlan(), state.done);
      openStep = p.next || currentPlan().steps[0];
      renderSteps();
      scrollToEl(document.getElementById('checklist'));
    }
  });

  // Printing shows every step and every alternative method.
  var closedForPrint = [];
  window.addEventListener('beforeprint', function () {
    document.documentElement.classList.add('printing');
    closedForPrint = Array.prototype.filter.call(document.querySelectorAll('.steps details:not([open])'), function (d) {
      d.open = true;
      return true;
    });
  });
  window.addEventListener('afterprint', function () {
    document.documentElement.classList.remove('printing');
    closedForPrint.forEach(function (d) { d.open = false; });
    closedForPrint = [];
  });

  // Keep several open tabs in sync.
  window.addEventListener('storage', function (event) {
    if (event.key !== S.STORAGE_KEY) return;
    var fresh = S.load(storage, guide);
    state.done = fresh.done;
    renderPlans();
    renderProgress();
    renderSteps();
  });

  openStep = S.progress(currentPlan(), state.done).next;
  renderSources();
  renderFaq();
  renderAll();
  persist();
  document.documentElement.classList.add('js-ready');

  // Offline support. Service workers only run on https:// or localhost.
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline mode unavailable */ });
    });
  }
})();
