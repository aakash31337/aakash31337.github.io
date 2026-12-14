/* aakash31337 - small, dependency-free behaviours */

(function () {
  'use strict';

  var root = document.documentElement;
  var STORE = 'a31-reader';
  var DEFAULTS = { font: 'serif', size: window.innerWidth >= 1500 ? 21 : 19, lh: 1.9, ls: 0, align: 'left', width: 'full', lines: true, dim: 0.22, paper: 'cream', focus: false, lang: 'en' };
  var prose = document.querySelector('.prose');
  var isPost = !!document.getElementById('post-content');

  /* ------------------------------------------------ reading progress bar */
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

  /* ------------------------------------------------------- table of contents */
  var toc = document.getElementById('toc');
  var tocList = document.getElementById('toc-list');
  var content = document.getElementById('post-content');

  if (toc && tocList && content) {
    var headings = Array.prototype.slice.call(content.querySelectorAll('h2, h3'));

    if (headings.length > 1) {
      var links = [];

      headings.forEach(function (heading, index) {
        if (!heading.id) {
          heading.id = 'section-' + (index + 1);
        }

        var item = document.createElement('li');
        item.className = 'toc__item toc__item--' + heading.tagName.charAt(1);

        var link = document.createElement('a');
        link.href = '#' + heading.id;
        link.textContent = heading.textContent;
        link.addEventListener('click', function () {
          heading.focus({ preventScroll: true });
        });

        item.appendChild(link);
        tocList.appendChild(item);
        links.push({ link: link, heading: heading });
      });

      toc.hidden = false;

      var markActive = function () {
        var current = links[0];
        links.forEach(function (entry) {
          if (entry.heading.getBoundingClientRect().top <= 120) {
            current = entry;
          }
        });
        links.forEach(function (entry) {
          entry.link.classList.toggle('is-active', entry === current);
        });
      };

      markActive();
      window.addEventListener('scroll', markActive, { passive: true });
    }
  }

  /* ----------------------------------------------- ruled-line snapping
     Every block in the prose is padded up to a whole number of notebook
     lines, so the ruled paper stays under the text after code or images. */
  var snapQueued = false;

  var snap = function () {
    snapQueued = false;
    if (!prose) { return; }

    var rule = parseFloat(getComputedStyle(prose).lineHeight);
    if (!rule) { return; }

    Array.prototype.forEach.call(prose.children, function (el) {
      el.style.marginBottom = '';
      var h = el.getBoundingClientRect().height;
      var rest = h % rule;
      if (rest > 0.5 && rule - rest > 0.5) {
        el.style.marginBottom = (rule + rule - rest).toFixed(2) + 'px';
      }
    });
  };

  var queueSnap = function () {
    if (!snapQueued) {
      snapQueued = true;
      requestAnimationFrame(snap);
    }
  };

  if (prose) {
    window.addEventListener('resize', queueSnap);
    window.addEventListener('load', queueSnap);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(queueSnap);
    }
    Array.prototype.forEach.call(prose.querySelectorAll('img'), function (img) {
      if (!img.complete) { img.addEventListener('load', queueSnap); }
    });
    queueSnap();
  }

  /* ----------------------------------------------------- focus reading
     The block nearest the reading line stays lit, the rest is dimmed. */
  var blocks = [];
  var lit = null;
  var focusQueued = false;

  var collectBlocks = function () {
    blocks = [];
    if (!prose) { return; }

    Array.prototype.forEach.call(prose.children, function (el) {
      if (el.tagName === 'UL' || el.tagName === 'OL') {
        Array.prototype.forEach.call(el.children, function (li) { blocks.push(li); });
      } else {
        blocks.push(el);
      }
    });

    blocks.forEach(function (el) { el.classList.add('fx'); });
  };

  var updateFocus = function () {
    focusQueued = false;
    if (root.getAttribute('data-focus') !== 'on' || !blocks.length) { return; }

    var line = window.innerHeight * 0.4;
    var best = null;
    var bestDist = Infinity;

    for (var i = 0; i < blocks.length; i++) {
      var r = blocks[i].getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) { continue; }
      var dist = r.top <= line && r.bottom >= line ? 0 : Math.min(Math.abs(r.top - line), Math.abs(r.bottom - line));
      if (dist < bestDist) {
        best = blocks[i];
        bestDist = dist;
        if (dist === 0) { break; }
      }
    }

    if (best !== lit) {
      if (lit) { lit.classList.remove('is-reading'); }
      if (best) { best.classList.add('is-reading'); }
      lit = best;
    }
  };

  var queueFocus = function () {
    if (!focusQueued) {
      focusQueued = true;
      requestAnimationFrame(updateFocus);
    }
  };

  collectBlocks();
  window.addEventListener('scroll', queueFocus, { passive: true });
  window.addEventListener('resize', queueFocus);

  /* ------------------------------------------------------------ reader dock */
  var panel = document.getElementById('reader-panel');
  var toggle = document.getElementById('reader-toggle');
  var focusBtn = document.getElementById('focus-toggle');
  var focusBox = document.getElementById('reader-focus');
  var focusRow = document.getElementById('reader-focus-row');
  var sizeInput = document.getElementById('reader-size');
  var sizeOut = document.getElementById('reader-size-out');
  var resetBtn = document.getElementById('reader-reset');
  var linesBox = document.getElementById('reader-lines');
  var closeBtn = document.getElementById('reader-close');
  var dimRow = document.getElementById('reader-dim-row');
  var focusHead = document.getElementById('reader-focus-head');

  var readSaved = function () {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORE) || '{}'); } catch (e) {}
    var state = {};
    Object.keys(DEFAULTS).forEach(function (key) {
      state[key] = saved[key] !== undefined ? saved[key] : DEFAULTS[key];
    });
    if (saved.paper === undefined) {
      state.paper = root.getAttribute('data-paper') || DEFAULTS.paper;
    }
    return state;
  };

  var langRow = document.getElementById('reader-lang-row');
  var langNodes = [];
  var langOn = false;
  var LANG_SKIP = /^(PRE|CODE|KBD|SAMP|SCRIPT|STYLE|SVG|MATH|TEXTAREA)$/;
  var LANG_INLINE = /^(A|STRONG|EM|B|I|SPAN|MARK|SMALL|U)$/;

  var collectLang = function () {
    var found = [];
    [prose, document.querySelector('.post-title')].forEach(function (host) {
      if (!host) { return; }
      var walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, {
        acceptNode: function (node) {
          if (!/[A-Za-z]/.test(node.nodeValue)) { return NodeFilter.FILTER_REJECT; }
          if (node.parentElement && LANG_INLINE.test(node.parentElement.tagName) && node.nodeValue.trim().split(/\s+/).length <= 3) { return NodeFilter.FILTER_REJECT; }
          for (var el = node.parentElement; el && el !== host.parentElement; el = el.parentElement) {
            if (LANG_SKIP.test(el.tagName) || el.hasAttribute('data-no-hinglish')) { return NodeFilter.FILTER_REJECT; }
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      while (walker.nextNode()) { found.push(walker.currentNode); }
    });
    return found;
  };

  var applyLang = function () {
    if (!prose || !window.Hinglish) { return; }
    var want = state.lang === 'hi';
    if (want === langOn) { return; }

    if (want) {
      langNodes = collectLang().map(function (node) {
        var orig = node.nodeValue;
        var out = orig;
        try { out = window.Hinglish.convert(orig); } catch (e) { out = orig; }
        node.nodeValue = out;
        return { node: node, orig: orig };
      });
    } else {
      langNodes.forEach(function (item) { item.node.nodeValue = item.orig; });
      langNodes = [];
    }

    langOn = want;
    prose.setAttribute('lang', want ? 'hi-Latn' : (root.getAttribute('lang') || 'en'));

    Array.prototype.forEach.call(document.querySelectorAll('#toc-list a'), function (a) {
      var target = document.getElementById((a.getAttribute('href') || '').slice(1));
      if (target) { a.textContent = target.textContent; }
    });
    queueSnap();
  };

  var sizeStep;
  var state = readSaved();

  var save = function () {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {}
  };

  var apply = function () {
    root.setAttribute('data-paper', state.paper);
    root.setAttribute('data-font', state.font);
    root.style.setProperty('--fs', state.size + 'px');
    root.style.setProperty('--lh', String(state.lh));
    root.style.setProperty('--ls', state.ls + 'em');
    root.style.setProperty('--dim', String(state.dim));
    root.setAttribute('data-align', state.align);
    root.setAttribute('data-width', state.width);
    if (state.lines) { root.removeAttribute('data-lines'); } else { root.setAttribute('data-lines', 'off'); }

    if (state.focus) {
      root.setAttribute('data-focus', 'on');
    } else {
      root.removeAttribute('data-focus');
      if (lit) { lit.classList.remove('is-reading'); lit = null; }
    }

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) { meta.setAttribute('content', getComputedStyle(root).getPropertyValue('--desk').trim()); }

    if (panel) {
      Array.prototype.forEach.call(panel.querySelectorAll('[data-set]'), function (btn) {
        btn.setAttribute('aria-pressed', String(String(state[btn.dataset.set]) === btn.dataset.value));
      });
    }
    if (sizeInput) { sizeInput.value = state.size; }
    if (sizeOut) { sizeOut.textContent = state.size + 'px'; }
    if (focusBox) { focusBox.checked = !!state.focus; }
    if (linesBox) { linesBox.checked = !!state.lines; }
    if (focusBtn) { focusBtn.setAttribute('aria-pressed', String(!!state.focus)); }

    applyLang();
    queueSnap();
    queueFocus();
  };

  var change = function (patch) {
    Object.keys(patch).forEach(function (key) { state[key] = patch[key]; });
    save();
    apply();
  };

  if (toggle && panel) {
    if (focusBtn) { focusBtn.hidden = !prose; }
    if (focusRow) { focusRow.hidden = !prose; }
    if (dimRow) { dimRow.hidden = !prose; }
    if (focusHead) { focusHead.hidden = !prose; }
    if (langRow) { langRow.hidden = !prose || !window.Hinglish; }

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
      if (!typing && prose && !event.metaKey && !event.ctrlKey && !event.altKey && (event.key === 'f' || event.key === 'F')) {
        change({ focus: !state.focus });
      }
    });

    panel.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-set]');
      if (!btn) { return; }
      var key = btn.dataset.set;
      var value = (key === 'lh' || key === 'ls' || key === 'dim') ? parseFloat(btn.dataset.value) : btn.dataset.value;
      var patch = {};
      patch[key] = value;
      change(patch);
    });

    sizeInput.addEventListener('input', function () {
      change({ size: parseInt(sizeInput.value, 10) });
    });

    sizeStep = function (d) { change({ size: Math.min(32, Math.max(14, state.size + d)) }); };
    document.getElementById('size-down').addEventListener('click', function () { sizeStep(-1); });
    document.getElementById('size-up').addEventListener('click', function () { sizeStep(1); });
    linesBox.addEventListener('change', function () { change({ lines: linesBox.checked }); });
    closeBtn.addEventListener('click', function () {
      panel.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      toggle.focus();
    });

    focusBox.addEventListener('change', function () {
      change({ focus: focusBox.checked });
    });

    resetBtn.addEventListener('click', function () {
      state = {};
      Object.keys(DEFAULTS).forEach(function (key) { state[key] = DEFAULTS[key]; });
      change({});
    });

    if (focusBtn) {
      focusBtn.addEventListener('click', function () {
        change({ focus: !state.focus });
      });
    }

    apply();
  }

  /* --------------------------------------------------------------- search */
  var input = document.getElementById('search-input');
  var results = document.getElementById('search-results');
  var status = document.getElementById('search-status');

  if (input && results && status) {
    var index = null;
    var loading = false;

    var load = function () {
      if (index || loading) {
        return Promise.resolve();
      }

      loading = true;

      return fetch(window.SEARCH_INDEX_URL)
        .then(function (response) {
          return response.json();
        })
        .then(function (data) {
          index = data;
        })
        .catch(function () {
          index = [];
        });
    };

    var card = function (entry) {
      var link = document.createElement('a');
      link.className = 'post-card';
      link.href = entry.url;

      var title = document.createElement('span');
      title.className = 'post-card__title';
      title.textContent = entry.title;
      link.appendChild(title);

      if (entry.description) {
        var desc = document.createElement('span');
        desc.className = 'post-card__desc';
        desc.textContent = entry.description;
        link.appendChild(desc);
      }

      var foot = document.createElement('span');
      foot.className = 'post-card__foot';

      var date = document.createElement('time');
      date.textContent = entry.date;
      foot.appendChild(date);

      if (entry.series) {
        var series = document.createElement('span');
        series.textContent = entry.series;
        foot.appendChild(series);
      }

      link.appendChild(foot);
      return link;
    };

    var render = function () {
      var query = input.value.trim().toLowerCase();
      results.textContent = '';

      if (!query) {
        status.hidden = true;
        return;
      }

      var words = query.split(' ').filter(Boolean);

      var matches = (index || []).filter(function (entry) {
        var haystack = [entry.title, entry.description, entry.series]
          .concat(entry.tags || [])
          .concat([entry.text || ''])
          .join(' ')
          .toLowerCase();
        return words.every(function (word) { return haystack.indexOf(word) !== -1; });
      });

      status.hidden = false;
      status.textContent = matches.length
        ? matches.length + (matches.length === 1 ? ' post' : ' posts')
        : 'No post has all of these words. Try fewer or shorter words.';

      matches.forEach(function (entry) {
        results.appendChild(card(entry));
      });
    };

    input.addEventListener('focus', function () {
      load().then(render);
    });

    input.addEventListener('input', function () {
      load().then(render);
    });
  }
})();
