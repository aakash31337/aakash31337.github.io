/* aakash31337 - small, dependency-free behaviours */

(function () {
  'use strict';

  var root = document.documentElement;
  var STORE = 'a31-atlas';
  var DEFAULTS = {
    font: 'serif',
    size: window.innerWidth >= 1900 ? 23 : window.innerWidth >= 1500 ? 21 : 19,
    lh: 1.75,
    paper: 'parchment',
    dim: 'medium',
    focus: false
  };
  var prose = document.querySelector('.prose');

  var bar = document.getElementById('progress-bar');
  if (bar) {
    var paint = function () {
      var max = root.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? window.scrollY / max : 0;
      bar.style.width = (Math.min(1, Math.max(0, ratio)) * 100).toFixed(2) + '%';
    };
    paint();
    window.addEventListener('scroll', paint, { passive: true });
    window.addEventListener('resize', paint);
  }

  var toc = document.getElementById('toc');
  var tocList = document.getElementById('toc-list');
  var content = document.getElementById('post-content');

  if (toc && tocList && content) {
    var headings = Array.prototype.slice.call(content.querySelectorAll('h2, h3'));
    if (headings.length > 1) {
      var links = [];
      headings.forEach(function (heading, index) {
        if (!heading.id) { heading.id = 'section-' + (index + 1); }
        var item = document.createElement('li');
        item.className = 'toc__item toc__item--' + heading.tagName.charAt(1);
        var link = document.createElement('a');
        link.href = '#' + heading.id;
        link.textContent = heading.textContent;
        item.appendChild(link);
        tocList.appendChild(item);
        links.push({ link: link, heading: heading });
      });
      toc.hidden = false;
      var markActive = function () {
        var current = links[0];
        links.forEach(function (entry) {
          if (entry.heading.getBoundingClientRect().top <= 120) { current = entry; }
        });
        links.forEach(function (entry) {
          entry.link.classList.toggle('is-active', entry === current);
        });
      };
      markActive();
      window.addEventListener('scroll', markActive, { passive: true });
    }
  }

  /* focus reading: a lit window follows the block nearest the reading line */
  var lampTop = document.querySelector('.lamp__top');
  var lampBot = document.querySelector('.lamp__bot');
  var blocks = [];
  var lampQueued = false;

  if (prose) {
    Array.prototype.forEach.call(prose.children, function (el) {
      if (el.tagName === 'UL' || el.tagName === 'OL') {
        Array.prototype.forEach.call(el.children, function (li) { blocks.push(li); });
      } else {
        blocks.push(el);
      }
    });
  }

  var clearLamp = function () {
    if (lampTop) { lampTop.style.height = '0'; }
    if (lampBot) { lampBot.style.height = '0'; }
  };

  var updateLamp = function () {
    lampQueued = false;
    if (root.getAttribute('data-focus') !== 'on' || !blocks.length || !lampTop) {
      clearLamp();
      return;
    }

    var vh = window.innerHeight;
    var line = vh * 0.42;
    var best = null;
    var bestDist = Infinity;

    for (var i = 0; i < blocks.length; i++) {
      var r = blocks[i].getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) { continue; }
      var dist = r.top <= line && r.bottom >= line ? 0 : Math.min(Math.abs(r.top - line), Math.abs(r.bottom - line));
      if (dist < bestDist) {
        best = r;
        bestDist = dist;
        if (dist === 0) { break; }
      }
    }

    if (!best) { clearLamp(); return; }

    var pad = 12;
    lampTop.style.height = Math.max(0, best.top - pad) + 'px';
    lampBot.style.height = Math.max(0, vh - (best.bottom + pad)) + 'px';
  };

  var queueLamp = function () {
    if (!lampQueued) {
      lampQueued = true;
      requestAnimationFrame(updateLamp);
    }
  };

  window.addEventListener('scroll', queueLamp, { passive: true });
  window.addEventListener('resize', queueLamp);

  /* reader dock */
  var panel = document.getElementById('reader-panel');
  var toggle = document.getElementById('reader-toggle');
  var focusBtn = document.getElementById('focus-toggle');
  var focusBox = document.getElementById('reader-focus');
  var focusGroup = document.getElementById('reader-focus-group');
  var sizeInput = document.getElementById('reader-size');
  var sizeOut = document.getElementById('reader-size-out');
  var resetBtn = document.getElementById('reader-reset');

  var readSaved = function () {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORE) || '{}'); } catch (e) {}
    var result = {};
    Object.keys(DEFAULTS).forEach(function (key) {
      result[key] = saved[key] !== undefined ? saved[key] : DEFAULTS[key];
    });
    if (saved.paper === undefined) {
      result.paper = root.getAttribute('data-paper') || DEFAULTS.paper;
    }
    return result;
  };

  var state = readSaved();

  var save = function () {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {}
  };

  var apply = function () {
    root.setAttribute('data-paper', state.paper);
    root.setAttribute('data-font', state.font);
    root.setAttribute('data-dim', state.dim);
    root.style.setProperty('--fs', state.size + 'px');
    root.style.setProperty('--lh', String(state.lh));

    if (state.focus) { root.setAttribute('data-focus', 'on'); } else { root.removeAttribute('data-focus'); }

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) { meta.setAttribute('content', getComputedStyle(root).getPropertyValue('--page').trim()); }

    if (panel) {
      Array.prototype.forEach.call(panel.querySelectorAll('[data-set]'), function (btn) {
        btn.setAttribute('aria-pressed', String(String(state[btn.dataset.set]) === btn.dataset.value));
      });
    }
    if (sizeInput) { sizeInput.value = state.size; }
    if (sizeOut) { sizeOut.textContent = state.size + 'px'; }
    if (focusBox) { focusBox.checked = !!state.focus; }
    if (focusBtn) { focusBtn.setAttribute('aria-pressed', String(!!state.focus)); }

    queueLamp();
  };

  var change = function (patch) {
    Object.keys(patch).forEach(function (key) { state[key] = patch[key]; });
    save();
    apply();
  };

  if (toggle && panel) {
    if (focusBtn) { focusBtn.hidden = !prose; }
    if (focusGroup) { focusGroup.hidden = !prose; }

    toggle.addEventListener('click', function () {
      var open = panel.hidden;
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !panel.hidden) {
        panel.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }

      var tag = (event.target.tagName || '').toLowerCase();
      var typing = tag === 'input' || tag === 'textarea' || event.target.isContentEditable;
      if (typing || event.metaKey || event.ctrlKey || event.altKey) { return; }

      if (prose && (event.key === 'f' || event.key === 'F')) {
        change({ focus: !state.focus });
      } else if (event.key === '/') {
        var field = document.getElementById('search-input');
        if (field) {
          event.preventDefault();
          field.focus();
        } else {
          var searchLink = document.querySelector('.legend__link[href$="/search/"]');
          if (searchLink) { event.preventDefault(); window.location.href = searchLink.href; }
        }
      }
    });

    panel.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-set]');
      if (!btn) { return; }
      var key = btn.dataset.set;
      var patch = {};
      patch[key] = key === 'lh' ? parseFloat(btn.dataset.value) : btn.dataset.value;
      change(patch);
    });

    sizeInput.addEventListener('input', function () { change({ size: parseInt(sizeInput.value, 10) }); });
    focusBox.addEventListener('change', function () { change({ focus: focusBox.checked }); });

    resetBtn.addEventListener('click', function () {
      state = {};
      Object.keys(DEFAULTS).forEach(function (key) { state[key] = DEFAULTS[key]; });
      change({});
    });

    if (focusBtn) {
      focusBtn.addEventListener('click', function () { change({ focus: !state.focus }); });
    }

    apply();
  }

  /* search helpers */
  var input = document.getElementById('search-input');
  var results = document.getElementById('search-results');
  var status = document.getElementById('search-status');
  var index = null;

  var el = function (tag, className, text) {
    var node = document.createElement(tag);
    if (className) { node.className = className; }
    if (text !== undefined) { node.textContent = text; }
    return node;
  };

  var splitWords = function (text) {
    return text.toLowerCase().split(' ').map(function (w) { return w.replace(/[^a-z0-9]/gi, ''); }).filter(Boolean);
  };

  var marked = function (parent, text, words) {
    if (!words.length) { parent.textContent = text; return; }
    var re = new RegExp('(' + words.join('|') + ')', 'ig');
    text.split(re).forEach(function (part, i) {
      if (i % 2 === 1) { parent.appendChild(el('mark', '', part)); } else if (part) { parent.appendChild(document.createTextNode(part)); }
    });
  };

  var entry = function (item, words) {
    var link = el('a', 'entry');
    link.href = item.url;
    link.appendChild(el('span', 'entry__pin entry__pin--dot'));

    var head = el('span', 'entry__head');
    var title = el('span', 'entry__title');
    marked(title, item.title, words);
    head.appendChild(title);
    head.appendChild(el('span', 'entry__leader'));
    head.appendChild(el('span', 'entry__meta', item.date + ' / ' + item.minutes + ' min'));
    link.appendChild(head);

    var line = item.description || '';
    if (item.series) { line = item.series + (line ? '. ' : '') + line; }
    if (line) {
      var desc = el('span', 'entry__desc');
      marked(desc, line, words);
      link.appendChild(desc);
    }
    return link;
  };

  var score = function (item, words) {
    var fields = [
      [(item.title || '').toLowerCase(), 6],
      [(item.tags || []).join(' ').toLowerCase(), 4],
      [(item.series || '').toLowerCase(), 3],
      [(item.description || '').toLowerCase(), 2],
      [(item.text || '').toLowerCase(), 1]
    ];
    var total = 0;
    for (var w = 0; w < words.length; w++) {
      var hit = 0;
      for (var f = 0; f < fields.length; f++) {
        if (fields[f][0].indexOf(words[w]) !== -1) { hit += fields[f][1]; }
      }
      if (!hit) { return 0; }
      total += hit;
    }
    return total;
  };

  var render = function () {
    results.textContent = '';
    if (!index) { return; }

    var raw = input.value.trim();
    var words = splitWords(raw);

    if (!words.length) {
      status.textContent = index.length + (index.length === 1 ? ' note' : ' notes') + ' to search. Press / from any page to jump here.';
      return;
    }

    var matches = index
      .map(function (item, position) { return { item: item, score: score(item, words), position: position }; })
      .filter(function (m) { return m.score > 0; })
      .sort(function (a, b) { return b.score - a.score || a.position - b.position; });

    status.textContent = matches.length
      ? matches.length + (matches.length === 1 ? ' note matches "' : ' notes match "') + raw + '"'
      : 'No note contains all of "' + raw + '". Try fewer or shorter words.';

    matches.slice(0, 50).forEach(function (m) { results.appendChild(entry(m.item, words)); });
  };

  if (input && results && status) {
    input.addEventListener('input', render);

    fetch(window.SEARCH_INDEX_URL)
      .then(function (response) { return response.json(); })
      .then(function (data) { index = data; })
      .catch(function () { index = null; status.textContent = 'The search index could not be loaded. Reload the page to try again.'; })
      .then(function () {
        var q = new URLSearchParams(window.location.search).get('q');
        if (q) { input.value = q; }
        render();
        if (!q) { input.focus(); }
      });
  }
})();
