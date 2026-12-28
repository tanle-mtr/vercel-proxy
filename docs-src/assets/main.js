/* GitHub Proxy 文档站交互脚本（零依赖原生 JS） */
(function () {
  'use strict';

  var root = document.documentElement;
  var THEME_KEY = 'gh-proxy-theme-v2';
  var KNOWN_HOSTS = [
    'github.com', 'api.github.com', 'raw.githubusercontent.com', 'codeload.github.com',
    'objects.githubusercontent.com', 'release-assets.githubusercontent.com',
    'camo.githubusercontent.com', 'avatars.githubusercontent.com', 'gist.github.com',
    'gist.githubusercontent.com', 'github.githubassets.com',
    'user-images.githubusercontent.com', 'private-user-images.githubusercontent.com'
  ];

  // ---------- 主题 ----------
  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
  }
  try {
    var saved = localStorage.getItem(THEME_KEY);
    root.setAttribute('data-theme', (saved === 'light' || saved === 'dark') ? saved : 'dark');
  } catch (e) {
    root.setAttribute('data-theme', 'dark');
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-theme-toggle]')) {
      applyTheme(root.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
    }
  });

  // ---------- 移动端菜单 / 侧边抽屉 ----------
  var menuBtn = document.getElementById('menuBtn');
  var backdrop = document.getElementById('sidebarBackdrop');
  function closeMobileMenus() {
    document.body.classList.remove('sidebar-open');
    var nav = document.querySelector('.top-nav');
    if (nav) nav.classList.remove('mobile-open');
  }
  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      if (document.querySelector('.docs-sidebar')) {
        document.body.classList.toggle('sidebar-open');
      } else {
        var nav = document.querySelector('.top-nav');
        if (nav) nav.classList.toggle('mobile-open');
      }
    });
  }
  if (backdrop) backdrop.addEventListener('click', closeMobileMenus);
  document.querySelectorAll('.side-link').forEach(function (a) {
    a.addEventListener('click', closeMobileMenus);
  });

  // ---------- 复制文本（Clipboard API 失败时自动降级 execCommand） ----------
  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      ok ? resolve() : reject(new Error('copy failed'));
    });
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  document.querySelectorAll('.code-block .copy-code').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var block = btn.closest('.code-block');
      var code = block ? block.querySelector('pre code') : null;
      if (!code) return;
      copyText(code.innerText).then(function () {
        btn.textContent = '已复制 ✓';
        btn.classList.add('copied');
        setTimeout(function () {
          btn.textContent = '复制';
          btn.classList.remove('copied');
        }, 1700);
      }).catch(function () { btn.textContent = '失败'; });
    });
  });

  // ---------- 右侧 TOC 滚动高亮 ----------
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc-link'));
  if (tocLinks.length && 'IntersectionObserver' in window) {
    var linkMap = {};
    tocLinks.forEach(function (l) {
      var id = (l.getAttribute('href') || '').slice(1);
      if (id) linkMap[id] = l;
    });
    var headings = Array.prototype.slice.call(document.querySelectorAll('.md-body h2[id], .md-body h3[id]'));
    function updateTocActive() {
      var currentId = null;
      for (var i = 0; i < headings.length; i++) {
        if (headings[i].getBoundingClientRect().top <= 120) currentId = headings[i].id;
      }
      tocLinks.forEach(function (l) { l.classList.remove('active'); });
      if (currentId && linkMap[currentId]) linkMap[currentId].classList.add('active');
    }
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(function () { updateTocActive(); ticking = false; });
      }
    }, { passive: true });
    updateTocActive();
  }

  // ---------- 全站搜索 ----------
  var overlay = document.getElementById('searchOverlay');
  var searchInput = document.getElementById('searchInput');
  var searchResults = document.getElementById('searchResults');
  var searchIndex = null;
  var searchLoading = false;
  var activeIdx = 0;
  var currentUrls = [];

  function siteRoot() {
    return document.body.getAttribute('data-root') || './';
  }

  function resolveResultUrl(u) {
    if (/^https?:\/\//i.test(u) || u.charAt(0) === '/') return u;
    return siteRoot() + u;
  }

  function loadIndex() {
    if (searchIndex || searchLoading) return;
    searchLoading = true;
    fetch(siteRoot() + 'assets/search-index.json')
      .then(function (r) { return r.json(); })
      .then(function (data) { searchIndex = data; searchLoading = false; renderSearch(); })
      .catch(function () { searchLoading = false; });
  }

  function openSearch() {
    if (!overlay) return;
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    loadIndex();
    renderSearch();
    setTimeout(function () { if (searchInput) searchInput.focus(); }, 20);
  }
  function closeSearch() {
    if (!overlay) return;
    overlay.hidden = true;
    document.body.style.overflow = '';
  }

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function highlight(text, terms) {
    var safe = escHtml(text);
    var list = (Array.isArray(terms) ? terms : [terms]).filter(Boolean).map(escHtml).map(function (t) {
      return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    });
    if (!list.length) return safe;
    try { return safe.replace(new RegExp('(' + list.join('|') + ')', 'ig'), '<mark>$1</mark>'); }
    catch (e) { return safe; }
  }

  function setActive(idx) {
    if (!currentUrls.length) return;
    activeIdx = (idx + currentUrls.length) % currentUrls.length;
    searchResults.querySelectorAll('.sr-item').forEach(function (el, i) {
      el.classList.toggle('active', i === activeIdx);
      if (i === activeIdx) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function bindResultEvents() {
    searchResults.querySelectorAll('.sr-item').forEach(function (el, i) {
      el.addEventListener('mouseenter', function () { setActive(i); });
      el.addEventListener('click', function () { closeSearch(); });
    });
  }

  function renderSearch() {
    if (!searchResults || !searchInput) return;
    var q = searchInput.value.trim().toLowerCase();
    currentUrls = [];
    activeIdx = 0;

    if (!q) {
      var hot = (searchIndex || []).filter(function (it) { return it.hot; }).slice(0, 8);
      if (!hot.length) {
        var seen = {};
        (searchIndex || []).forEach(function (it) {
          if (!seen[it.url] && Object.keys(seen).length < 8) { seen[it.url] = 1; hot.push(it); }
        });
      }
      currentUrls = hot.map(function (it) { return resolveResultUrl(it.url); });
      searchResults.innerHTML = hot.map(function (it, i) {
        return '<a class="sr-item' + (i === 0 ? ' active' : '') + '" href="' + escHtml(currentUrls[i]) + '" data-idx="' + i + '">' +
          '<div class="sr-top"><span class="sr-title">' + escHtml(it.sec || it.title) + '</span><span class="sr-path">' + escHtml(it.pageTitle || '') + '</span></div>' +
          '<div class="sr-snip">' + escHtml(it.text.slice(0, 110)) + '</div></a>';
      }).join('');
      bindResultEvents();
      return;
    }

    var terms = q.split(/\s+/).filter(Boolean);
    var scored = [];
    (searchIndex || []).forEach(function (it) {
      var titleL = (it.title + ' ' + (it.sec || '') + ' ' + (it.pageTitle || '')).toLowerCase();
      var textL = it.text.toLowerCase();
      var score = 0;
      terms.forEach(function (t) {
        if (titleL.indexOf(t) !== -1) score += titleL.indexOf(t) === 0 ? 14 : 9;
        if (textL.indexOf(t) !== -1) score += 2;
      });
      if (score > 0 && terms.every(function (t) { return titleL.indexOf(t) !== -1 || textL.indexOf(t) !== -1; })) {
        scored.push({ it: it, score: score });
      }
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    var top = scored.slice(0, 12);

    if (!top.length) {
      searchResults.innerHTML = '<div class="search-empty">没有找到与「<span class="mono">' + escHtml(q) + '</span>」匹配的内容</div>';
      return;
    }

    searchResults.innerHTML = top.map(function (s, i) {
      var it = s.it;
      var url = resolveResultUrl(it.url);
      currentUrls.push(url);
      var text = it.text;
      var pos = text.toLowerCase().indexOf(terms[0]);
      var start = pos > 32 ? pos - 32 : 0;
      var snip = (start > 0 ? '…' : '') + text.slice(start, start + 150) + '…';
      return '<a class="sr-item' + (i === 0 ? ' active' : '') + '" href="' + escHtml(url) + '" data-idx="' + i + '">' +
        '<div class="sr-top"><span class="sr-title">' + highlight(it.sec || it.title, terms) + '</span>' +
        '<span class="sr-path">' + escHtml(it.pageTitle || '') + '</span></div>' +
        '<div class="sr-snip">' + highlight(snip, terms) + '</div></a>';
    }).join('');
    bindResultEvents();
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-open-search]')) openSearch();
    if (e.target.closest('[data-close-search]') || e.target === overlay) closeSearch();
  });
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (overlay && !overlay.hidden) closeSearch(); else openSearch();
      return;
    }
    if (overlay && !overlay.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); closeSearch(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(activeIdx + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(activeIdx - 1); }
      else if (e.key === 'Enter' && currentUrls[activeIdx]) {
        e.preventDefault();
        var target = currentUrls[activeIdx];
        closeSearch();
        window.location.href = target;
      }
      return;
    }
    if (e.key === '/' && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) {
      e.preventDefault();
      openSearch();
    }
  });
  if (searchInput) searchInput.addEventListener('input', renderSearch);

  // ---------- 交互式代理工作台 ----------
  var WB_EXAMPLES = {
    browse: 'https://github.com/tanle-mtr/vercel-proxy',
    download: 'https://github.com/cli/cli/releases/download/v2.108.0/gh_2.108.0_checksums.txt',
    aria2: 'https://github.com/cli/cli/archive/refs/heads/trunk.zip',
    api: 'https://api.github.com/repos/tanle-mtr/vercel-proxy'
  };

  function parseUpstreamInput(raw) {
    var v = String(raw || '').trim().replace(/^["']|["']$/g, '');
    if (!v) return { host: 'github.com', path: '/', raw: '' };
    if (/^https?:\/\//i.test(v)) {
      try {
        var u = new URL(v);
        var h = u.hostname.toLowerCase().replace(/^www\.github\.com$/, 'github.com');
        if (KNOWN_HOSTS.indexOf(h) !== -1) return { host: h, path: u.pathname + u.search, raw: v };
        return { host: 'github.com', path: '/' + h + u.pathname + u.search, raw: v };
      } catch (e) {}
    }
    v = v.replace(/^\/+/, '');
    if (v.indexOf('github.com/') === 0) v = v.slice('github.com/'.length);
    return { host: 'github.com', path: '/' + v, raw: v };
  }

  function appendTokenQuery(url, token) {
    if (!token) return url;
    return url + (url.indexOf('?') === -1 ? '?' : '&') + 'token=' + encodeURIComponent(token);
  }

  function initWorkbench(box) {
    var tabs = box.querySelectorAll('.wb-tab');
    var input = box.querySelector('.wb-src-input');
    var tokenInput = box.querySelector('.wb-token-input');
    var baseInput = box.querySelector('.wb-base');
    var pre = box.querySelector('.wb-pre code');
    var outKind = box.querySelector('.wb-out-kind');
    var hint = box.querySelector('.wb-hint');
    var openBtn = box.querySelector('.wb-open-btn');
    var copyBtn = box.querySelector('.wb-copy-btn');
    var mode = box.getAttribute('data-mode') || 'browse';
    var currentOut = '';

    function render() {
      var base = ((baseInput && baseInput.value) || window.location.origin).trim().replace(/\/+$/, '');
      if (!base) base = window.location.origin;
      var token = tokenInput ? tokenInput.value.trim() : '';
      var info = parseUpstreamInput(input.value);
      var proxyUrl = base + '/' + info.host + (info.path || '/');
      var out = '';
      var kind = '';
      var hintText = '';
      var canOpen = true;

      if (mode === 'browse') {
        var browseUrl = appendTokenQuery(proxyUrl, token);
        out = browseUrl;
        kind = '浏览器直接访问地址（仓库 / 目录 / 代码与 Markdown 详情）';
        hintText = 'SPA 点击目录和文件会保持在代理路径内，刷新不丢页面';
        currentOut = browseUrl;
      } else if (mode === 'download') {
        var seg = info.path.split('/').filter(Boolean).pop() || 'download.bin';
        var fname = seg.split('?')[0];
        try { fname = decodeURIComponent(fname); } catch (e) {}
        if (info.path.indexOf('/releases') !== -1 && fname === 'latest') fname = 'release-file';
        var h1 = token ? ' -H "X-Proxy-Token: ' + token + '"' : '';
        out = 'curl -L' + h1 + ' "' + proxyUrl + '" -o "' + fname + '"';
        kind = 'curl 下载命令（自动跟随 302 代理跳转）';
        hintText = info.path.indexOf('/releases/download/') !== -1
          ? 'Release 附件下载：release-assets 跳转已自动留在代理内'
          : '若为 Release 列表页，请粘贴具体附件链接以下载二进制文件';
        currentOut = out;
      } else if (mode === 'aria2') {
        var h2 = token ? ' --header="X-Proxy-Token: ' + token + '"' : '';
        out = 'aria2c -x 16 -s 16 -k 1M -c --file-allocation=none' + h2 + ' "' + proxyUrl + '"';
        kind = 'aria2c 16 线程断点续传命令';
        hintText = '代理保留 Content-Length 与 Range，支持多线程分段下载';
        currentOut = out;
      } else if (mode === 'api') {
        var apiPath;
        if (info.host === 'api.github.com') {
          apiPath = info.path || '/';
        } else {
          var m = info.path.match(/^\/([^/]+)\/([^/?#]+)(.*)?$/);
          if (info.path.indexOf('/repos/') === 0) apiPath = info.path;
          else if (m && m[3] && m[3].indexOf('/') !== 0) apiPath = info.path;
          else if (m && (m[3] || info.path.split('/').filter(Boolean).length === 2)) apiPath = '/repos/' + m[1] + '/' + m[2].replace(/\.git$/, '');
          else apiPath = info.path;
        }
        var apiUrl = base + '/api.github.com' + apiPath;
        var h3 = token ? ' -H "X-Proxy-Token: ' + token + '"' : '';
        out = 'curl' + h3 + ' "' + apiUrl + '"';
        kind = 'GitHub REST API 代理请求（返回纯净 JSON）';
        hintText = '未认证 API 按代理出口 IP 共享 60 次/小时限额，可传 Authorization 头';
        currentOut = out;
        canOpen = false;
      }

      if (copyBtn) copyBtn.textContent = mode === 'browse' ? '复制地址' : '复制命令';
      if (pre) pre.textContent = out;
      if (outKind) outKind.textContent = kind;
      if (hint) { hint.textContent = hintText; hint.classList.add('ok'); }
      if (openBtn) {
        var openUrl = mode === 'browse' ? appendTokenQuery(proxyUrl, token) : proxyUrl;
        openBtn.setAttribute('href', openUrl);
        openBtn.style.display = canOpen ? 'inline-flex' : 'none';
      }
    }

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        mode = tab.getAttribute('data-mode');
        box.setAttribute('data-mode', mode);
        tabs.forEach(function (t) { t.classList.toggle('active', t === tab); });
        if (input && (!input.value.trim() || input.getAttribute('data-autofilled') === '1')) {
          input.value = WB_EXAMPLES[mode] || WB_EXAMPLES.browse;
          input.setAttribute('data-autofilled', '1');
        }
        render();
      });
    });

    [input, tokenInput, baseInput].forEach(function (el) {
      if (!el) return;
      el.addEventListener('input', function () {
        if (el === input) input.removeAttribute('data-autofilled');
        render();
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        copyText(currentOut).then(function () {
          copyBtn.textContent = '已复制 ✓';
          setTimeout(function () { render(); }, 1600);
        });
      });
    }
    render();
  }

  document.querySelectorAll('.wb[data-mode]').forEach(initWorkbench);
})();
