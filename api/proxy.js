// api/proxy.js - Vercel GitHub 反向代理（页面浏览 / 文件详情 / Release / Raw / API）
// 零依赖 CommonJS 单函数，HOSTS 是所有白名单逻辑的唯一数据源。

const HOSTS = [
  'github.com',
  'api.github.com',
  'raw.githubusercontent.com',
  'codeload.github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'camo.githubusercontent.com',
  'avatars.githubusercontent.com',
  'gist.github.com',
  'gist.githubusercontent.com',
  'github.githubassets.com',
  'user-images.githubusercontent.com',
  'private-user-images.githubusercontent.com'
];

const HOST_SET = new Set(HOSTS);
// 按长度降序排列，确保子域名前缀优先匹配
const PREFIXES = HOSTS.map(h => '/' + h).sort((a, b) => b.length - a.length);

// github.com 下不属于用户仓库的常见一级路径（避免给非仓库页注入下载按钮）
const NON_REPO_TOP = new Set([
  'features', 'topics', 'collections', 'trending', 'settings', 'login', 'logout',
  'signup', 'marketplace', 'orgs', 'organizations', 'users', 'notifications',
  'issues', 'pulls', 'search', 'explore', 'about', 'pricing', 'enterprise',
  'codespaces', 'new', 'import', 'account', 'dashboard', 'sessions', 'contact'
]);

const TOKEN_COOKIE = 'proxy_token';

function isAllowedHost(host) {
  return HOST_SET.has(String(host || '').toLowerCase());
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasPrefix(pathname) {
  for (let i = 0; i < PREFIXES.length; i++) {
    const p = PREFIXES[i];
    if (pathname === p || pathname.startsWith(p + '/')) return true;
  }
  return false;
}

function getNavPage() {
  return `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>GitHub 下载代理</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#0d1117;color:#c9d1d9;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px}
.container{max-width:860px;width:100%;text-align:center}
h1{color:#fff;font-size:2.2rem;margin-bottom:.5rem}
h1 span{color:#58a6ff}
.sub{color:#8b949e;margin-bottom:1.6rem;font-size:1rem}
.search{display:flex;gap:8px;max-width:620px;margin:0 auto 2rem}
.search input{flex:1;padding:12px 14px;border-radius:8px;border:1px solid #30363d;background:#161b22;color:#f0f6fc;font-size:.95rem;outline:none}
.search input:focus{border-color:#58a6ff}
.search button{padding:12px 20px;border:none;border-radius:8px;background:#238636;color:#fff;font-weight:600;cursor:pointer;font-size:.95rem}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px;margin-bottom:1.5rem;text-align:left}
.card{background:#161b22;border:1px solid #30363d;border-radius:10px;padding:18px}
.card h3{color:#58a6ff;margin-bottom:6px;font-size:1rem}
.card p{color:#8b949e;font-size:.84rem;line-height:1.5}
.card code{background:#0d1117;padding:2px 6px;border-radius:4px;color:#79c0ff;font-size:.8rem;display:inline-block;margin-top:6px;word-break:break-all}
.tips{margin-top:1rem;padding:14px 18px;background:#161b22;border:1px solid #30363d;border-radius:8px;text-align:left;font-size:.84rem;color:#8b949e;line-height:1.8}
.tips a,.footer a{color:#58a6ff;text-decoration:none}
.footer{margin-top:1.6rem;font-size:.8rem;color:#8b949e}
</style></head>
<body><div class="container">
<h1><span>⬇️</span> GitHub 下载代理</h1>
<p class="sub">基于 Vercel Functions 的 GitHub 加速 · 仓库浏览 / 文件详情 / Release / Raw / API</p>
<form class="search" id="openForm">
  <input id="repoInput" type="text" placeholder="输入 owner/repo 或粘贴 GitHub 链接，例如 cli/cli" required>
  <button type="submit">Open</button>
</form>
<div class="grid">
  <div class="card"><h3>📦 仓库主页与文件</h3><p>浏览仓库、目录和文件详情</p><code>/github.com/owner/repo</code></div>
  <div class="card"><h3>⬇️ Release 下载</h3><p>自动跟随 release-assets 跳转加速</p><code>/github.com/owner/repo/releases</code></div>
  <div class="card"><h3>📄 Raw 文件</h3><p>单文件直链下载</p><code>/raw.githubusercontent.com/owner/repo/branch/file</code></div>
  <div class="card"><h3>📦 Archive 下载</h3><p>下载整个仓库 zip/tar.gz</p><code>/github.com/owner/repo/archive/refs/heads/main.zip</code></div>
</div>
<div class="tips">
  多线程下载示例：<code>aria2c -x 16 -s 16 -c "https://你的域名/github.com/owner/repo/archive/refs/heads/main.zip"</code><br>
  API 代理：<code>/api.github.com/repos/owner/repo</code>
</div>
<p class="footer"><a href="/">📖 查看完整文档与使用指南 →</a></p>
</div>
<script>
document.getElementById('openForm').addEventListener('submit', function (e) {
  e.preventDefault();
  var v = document.getElementById('repoInput').value.trim();
  if (!v) return;
  var m = v.match(/^(?:https?:\\/\\/)?(?:github\\.com\\/)?([^\\/\\s]+\\/[^\\/\\s]+)(?:\\/(.*))?$/i);
  if (!m) { alert('请输入 owner/repo 格式或有效的 GitHub 链接'); return; }
  location.href = '/github.com/' + m[1].replace(/\\.git$/, '') + (m[2] ? '/' + m[2] : '');
});
</script>
</body></html>`;
}

// 将 HTML 中白名单域名的绝对/协议相对 URL 改为代理路径，并处理根相对属性
function rewriteHtml(html, targetHost) {
  if (!html) return html;
  for (const host of HOSTS) {
    const eh = escapeRegExp(host);
    // 兼容普通 URL 和 JSON 中转义的 https:\/\/host
    html = html.replace(new RegExp('https?:(?:\\\\/\\\\/|\\/\\/)' + eh, 'g'), '/' + host);
    // 协议相对 //host/...（排除紧跟在 : 或 / 后的情况）
    html = html.replace(new RegExp('(?<![:/])//' + eh + '(?=/)', 'g'), '/' + host + '/');
  }

  const basePrefix = '/' + targetHost;
  const rewriteRoot = (val) => {
    if (!val || !val.startsWith('/') || val.startsWith('//')) return val;
    if (hasPrefix(val)) return val;
    return basePrefix + val;
  };

  // href/src/action/data-url/data-href 根相对路径
  html = html.replace(/((?:href|src|action|data-url|data-href)\s*=\s*)(["'])(\/[^"']*)\2/g,
    (m, attr, q, val) => attr + q + rewriteRoot(val) + q);

  // srcset 属性（README 响应式图片等）
  html = html.replace(/(srcset\s*=\s*)(["'])([^"']*)\2/g, (m, attr, q, val) => {
    const out = val.split(',').map(part => {
      const t = part.trim();
      if (!t) return t;
      const sp = t.indexOf(' ');
      const url = sp === -1 ? t : t.slice(0, sp);
      const desc = sp === -1 ? '' : t.slice(sp);
      return rewriteRoot(url) + desc;
    }).join(', ');
    return attr + q + out + q;
  });

  return html;
}

// 提取仓库 owner/repo（排除 GitHub 非仓库一级路径）
function extractRepoInfo(path) {
  const match = path.match(/^\/([^/?#]+)\/([^/?#]+)/);
  if (!match) return null;
  if (NON_REPO_TOP.has(match[1].toLowerCase())) return null;
  let owner = match[1], repo = match[2];
  try { owner = decodeURIComponent(owner); repo = decodeURIComponent(repo); } catch {}
  if (repo.endsWith('.git')) repo = repo.slice(0, -4);
  return { owner, repo };
}

function extractBranch(html, path) {
  const pMatch = path.match(/\/tree\/([^/?#]+)/);
  if (pMatch) return decodeURIComponent(pMatch[1]);
  const d1 = html.match(/data-default-branch="([^"]+)"/);
  if (d1) return d1[1];
  const d2 = html.match(/"defaultBranch"\s*:\s*"([^"]+)"/);
  if (d2) return d2[1];
  const bMatch = path.match(/\/blob\/([^/?#]+)/);
  if (bMatch) return decodeURIComponent(bMatch[1]);
  return 'main';
}

// 注入右下角下载按钮（必须在 rewriteHtml 之后执行）
function injectDownloadBtn(html, targetHost, remainingPath) {
  if (targetHost !== 'github.com' || !/<\/body\s*>/i.test(html)) return html;
  const info = extractRepoInfo(remainingPath);
  if (!info) return html;
  const branch = extractBranch(html, remainingPath);
  const safeBranchPath = branch.split('/').map(encodeURIComponent).join('/');
  const downloadUrl = `/github.com/${encodeURIComponent(info.owner)}/${encodeURIComponent(info.repo)}/archive/refs/heads/${safeBranchPath}.zip`;

  const btnStyle = [
    'position:fixed', 'bottom:20px', 'right:20px', 'z-index:99999',
    'background:#1f6feb', 'color:#fff', 'padding:11px 18px', 'border-radius:8px',
    'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
    'font-size:14px', 'font-weight:600', 'text-decoration:none',
    'box-shadow:0 6px 20px rgba(0,0,0,0.28)', 'border:none', 'cursor:pointer',
    'display:inline-flex', 'align-items:center', 'gap:6px'
  ].join('!important;') + '!important;';

  const btnHtml = `<a id="gh-proxy-dl-btn" href="${downloadUrl}" style="${btnStyle}" target="_blank" rel="noopener">⬇️ 下载源码 (${branch}.zip)</a>`;
  return html.replace(/<\/body\s*>/i, btnHtml + '</body>');
}

// 客户端脚本：在 GitHub 脚本执行前注入，接管 fetch / XHR / history / 链接点击 / 动态图片
function getClientFixScript() {
  const hostMap = {};
  for (const h of HOSTS) hostMap[h] = '/' + h;
  const code = `
(function(){
  if (window.__ghProxyReady) return;
  window.__ghProxyReady = true;
  var ORIGIN = location.origin;
  var PREF = ${JSON.stringify(PREFIXES)};
  var HMAP = ${JSON.stringify(hostMap)};

  function hasPref(pn) {
    for (var i = 0; i < PREF.length; i++) {
      var pr = PREF[i];
      if (pn === pr || pn.indexOf(pr + '/') === 0) return true;
    }
    return false;
  }
  function curPref() {
    var p = location.pathname;
    for (var i = 0; i < PREF.length; i++) {
      var pr = PREF[i];
      if (p === pr || p.indexOf(pr + '/') === 0) return pr;
    }
    return '/github.com';
  }
  function isOwnStatic(pn) {
    return pn.indexOf('/docs/') === 0 || pn.indexOf('/assets/') === 0 || pn === '/index.html';
  }
  function p(u) {
    if (u === null || u === undefined) return u;
    u = String(u);
    if (!u || /^(data|blob|javascript|mailto|tel):/i.test(u)) return u;
    if (/^https?:\\/\\//i.test(u)) {
      var url;
      try { url = new URL(u); } catch (e) { return u; }
      var h = url.hostname.toLowerCase();
      if (HMAP[h]) return HMAP[h] + url.pathname + url.search + url.hash;
      if (url.origin === ORIGIN) {
        var pn = url.pathname;
        if (hasPref(pn) || isOwnStatic(pn)) return pn + url.search + url.hash;
        return curPref() + pn + url.search + url.hash;
      }
      return u;
    }
    if (u.indexOf('//') === 0) {
      try {
        var u2 = new URL(u, ORIGIN);
        var h2 = u2.hostname.toLowerCase();
        if (HMAP[h2]) return HMAP[h2] + u2.pathname + u2.search + u2.hash;
      } catch (e) {}
      return u;
    }
    if (u.charAt(0) === '/') {
      if (hasPref(u) || isOwnStatic(u)) return u;
      return curPref() + u;
    }
    return u;
  }

  // 阻止 GitHub 注册 Service Worker（避免作用域污染与缓存错乱）
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.register) {
      navigator.serviceWorker.register = function () {
        return Promise.reject(new Error('Service Worker disabled by proxy'));
      };
    }
  } catch (e) {}

  var _fetch = window.fetch;
  window.fetch = function(input, init) {
    try {
      if (typeof input === 'string' || (typeof URL !== 'undefined' && input instanceof URL)) {
        input = p(input);
      } else if (typeof Request !== 'undefined' && input instanceof Request) {
        var nu = p(input.url);
        if (nu !== input.url) input = new Request(nu, input);
      }
    } catch (e) {}
    return _fetch.call(this, input, init);
  };

  var _xopen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function() {
    try { if (arguments.length > 1) arguments[1] = p(arguments[1]); } catch (e) {}
    return _xopen.apply(this, arguments);
  };

  ['pushState', 'replaceState'].forEach(function(k) {
    var orig = history[k];
    history[k] = function(state, title, url) {
      try { if (url !== undefined && url !== null) url = p(url); } catch (e) {}
      return orig.call(this, state, title, url);
    };
  });

  var _winOpen = window.open;
  window.open = function() {
    try { if (arguments[0]) arguments[0] = p(arguments[0]); } catch (e) {}
    return _winOpen.apply(this, arguments);
  };

  document.addEventListener('click', function(ev) {
    try {
      var t = ev.target;
      while (t && t.tagName !== 'A') t = t.parentNode;
      if (!t) return;
      var raw = t.getAttribute('href');
      if (!raw) return;
      var nu = p(raw);
      if (nu && nu !== raw) t.setAttribute('href', nu);
    } catch (e) {}
  }, true);

  document.addEventListener('submit', function(ev) {
    try {
      var f = ev.target;
      if (f && f.getAttribute) {
        var a = f.getAttribute('action');
        if (a) f.setAttribute('action', p(a));
      }
    } catch (e) {}
  }, true);

  function fixNode(n) {
    if (!n || n.nodeType !== 1) return;
    var list = [];
    if (n.tagName === 'IMG' || n.tagName === 'SOURCE' || n.tagName === 'A') list.push(n);
    if (n.querySelectorAll) {
      var inner = n.querySelectorAll('img[src],source[src],source[srcset],a[href]');
      for (var i = 0; i < inner.length; i++) list.push(inner[i]);
    }
    for (var j = 0; j < list.length; j++) {
      var el = list[j];
      try {
        var src = el.getAttribute('src');
        if (src) { var ns = p(src); if (ns !== src) el.setAttribute('src', ns); }
        var href = el.tagName === 'A' ? el.getAttribute('href') : null;
        if (href) { var nh = p(href); if (nh !== href) el.setAttribute('href', nh); }
        var ss = el.getAttribute('srcset');
        if (ss) {
          var out = ss.split(',').map(function(part) {
            var t = part.trim(); if (!t) return t;
            var sp = t.indexOf(' ');
            return sp === -1 ? p(t) : p(t.slice(0, sp)) + t.slice(sp);
          }).join(', ');
          if (out !== ss) el.setAttribute('srcset', out);
        }
      } catch (e) {}
    }
  }
  try {
    var mo = new MutationObserver(function(muts) {
      for (var i = 0; i < muts.length; i++) {
        var added = muts[i].addedNodes;
        for (var j = 0; j < added.length; j++) fixNode(added[j]);
      }
    });
    var startObs = function() { mo.observe(document.documentElement, { childList: true, subtree: true }); };
    if (document.documentElement) startObs();
    else document.addEventListener('DOMContentLoaded', startObs);
  } catch (e) {}
})();
`;
  return '<script>' + code.replace(/<\/script/gi, '<\\/script') + '</script>';
}

// ---------- 访问控制与环境变量 ----------

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (xff) return String(xff).split(',')[0].trim();
  if (req.headers['x-real-ip']) return String(req.headers['x-real-ip']).trim();
  return (req.socket && req.socket.remoteAddress) || '';
}

// 返回 null 表示放行，否则返回 { status, headers, body }
function checkAccess(req, urlObj, searchParams) {
  const allowedIps = (process.env.ALLOWED_IPS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (allowedIps.length) {
    const ip = getClientIp(req);
    if (!allowedIps.includes(ip)) {
      return { status: 403, body: JSON.stringify({ error: 'Forbidden: IP not in ALLOWED_IPS' }) };
    }
  }

  const proxyToken = process.env.PROXY_TOKEN || '';
  if (proxyToken) {
    const auth = req.headers['authorization'] || '';
    const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    const cookies = parseCookies(req.headers.cookie);
    const queryToken = searchParams.get('token');
    const candidates = [
      req.headers['x-proxy-token'],
      queryToken,
      cookies[TOKEN_COOKIE],
      bearer
    ].filter(Boolean).map(String);

    const ok = candidates.includes(proxyToken);
    if (!ok) {
      return { status: 401, body: JSON.stringify({ error: 'Unauthorized: proxy token required (?token=... or X-Proxy-Token header)' }) };
    }

    // 浏览器带 ?token= 访问时下发 HttpOnly Cookie 并跳转到干净 URL，避免 token 留在地址栏与 Referer
    if (queryToken === proxyToken && String(req.headers.accept || '').includes('text/html')) {
      const cleanParams = new URLSearchParams(searchParams);
      cleanParams.delete('token');
      const qs = cleanParams.toString();
      const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
      return {
        status: 302,
        headers: {
          Location: urlObj.pathname + (qs ? '?' + qs : ''),
          'Set-Cookie': `${TOKEN_COOKIE}=${encodeURIComponent(proxyToken)}; Path=/; Max-Age=86400; HttpOnly; SameSite=Lax${secure}`
        },
        body: ''
      };
    }
  }
  return null;
}

function corsHeaders(extra) {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Expose-Headers': '*',
    ...extra
  };
}

module.exports = async (req, res) => {
  try {
    const rawUrl = req.url || '/';

    // CORS 预检直接本地响应，避免转发到 GitHub 导致预检失败
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,HEAD,OPTIONS',
        'Access-Control-Allow-Headers': req.headers['access-control-request-headers'] || '*',
        'Access-Control-Max-Age': '86400'
      });
      return res.end();
    }

    const qIdx = rawUrl.indexOf('?');
    const rawPathOnly = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl;
    const rawQueryStr = qIdx >= 0 ? rawUrl.slice(qIdx + 1) : '';
    const urlObj = new URL(rawPathOnly || '/', 'http://proxy.local');
    const rawSearchParams = new URLSearchParams(rawQueryStr);

    // 访问控制
    const denied = checkAccess(req, urlObj, rawSearchParams);
    if (denied) {
      res.writeHead(denied.status, corsHeaders({
        'Content-Type': denied.status === 302 ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8',
        ...(denied.headers || {})
      }));
      return res.end(denied.body);
    }

    // 无 token 参数时原样保留查询串（避免重编码破坏签名类参数）
    let cleanQuery = rawQueryStr ? '?' + rawQueryStr : '';
    if (rawSearchParams.has('token')) {
      rawSearchParams.delete('token');
      const qs = rawSearchParams.toString();
      cleanQuery = qs ? '?' + qs : '';
    }

    const pathOnly = rawPathOnly || '/';

    // 根路径（正常情况 / 由静态 index.html 提供，这里是兜底）
    if (pathOnly === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(getNavPage());
    }

    // /go/ 快捷方式 → 302 跳转到标准前缀路径（比 iframe 更稳定，不受 X-Frame-Options 影响）
    if (pathOnly === '/go' || pathOnly.startsWith('/go/')) {
      const rest = pathOnly.slice(3).replace(/^\/+/, '');
      let loc;
      if (rest.startsWith('http://') || rest.startsWith('https://')) {
        try {
          const u = new URL(rest);
          loc = isAllowedHost(u.hostname) ? '/' + u.hostname + u.pathname + u.search : rest;
        } catch { loc = '/'; }
      } else if (hasPrefix('/' + rest)) {
        loc = '/' + rest;
      } else {
        loc = '/github.com/' + rest;
      }
      res.writeHead(302, { Location: loc + cleanQuery, 'Cache-Control': 'no-store' });
      return res.end();
    }

    // 匹配白名单前缀
    let matchedPrefix = null;
    for (const p of PREFIXES) {
      if (pathOnly === p || pathOnly.startsWith(p + '/')) {
        matchedPrefix = p;
        break;
      }
    }

    if (!matchedPrefix) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(getNavPage());
    }

    const targetHost = matchedPrefix.slice(1);
    let remainingPath = pathOnly.slice(matchedPrefix.length);
    if (!remainingPath) remainingPath = '/';
    const upstreamUrl = 'https://' + targetHost + remainingPath + cleanQuery;

    // ---------- 请求头处理 ----------
    const headers = {};
    const hopByHop = new Set([
      'host', 'connection', 'content-length', 'transfer-encoding', 'upgrade',
      'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer',
      'cf-connecting-ip', 'cf-ipcountry', 'cf-ray', 'cf-visitor', 'x-real-ip',
      'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto', 'forwarded',
      'x-proxy-token'
    ]);
    for (const [key, value] of Object.entries(req.headers)) {
      const low = key.toLowerCase();
      if (hopByHop.has(low) || low.startsWith('x-vercel-')) continue;
      if (value === undefined) continue;
      if (low === 'cookie') {
        // 过滤掉代理自身的认证 Cookie，避免泄露给 GitHub
        const ck = String(value).split(';').map(s => s.trim())
          .filter(s => s && !s.startsWith(TOKEN_COOKIE + '=')).join('; ');
        if (ck) headers.cookie = ck;
        continue;
      }
      headers[low] = value;
    }

    // 统一以目标站身份访问，避免 GitHub Origin/CSRF 校验失败（全部使用小写键避免重复头）
    headers.origin = 'https://' + targetHost;
    headers.referer = 'https://' + targetHost + '/';
    // 不做上游压缩：保证 content-length / Range 精确，非 HTML 直接字节级透传
    headers['accept-encoding'] = 'identity';
    if (!headers['user-agent']) {
      headers['user-agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
    }

    // GITHUB_TOKEN 仅在 GitHub API / Raw / Archive 下载且客户端未自带 Authorization 时注入
    if (process.env.GITHUB_TOKEN && !headers.authorization) {
      if (['api.github.com', 'raw.githubusercontent.com', 'codeload.github.com'].includes(targetHost)) {
        headers.authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
      }
    }

    const fetchOpts = {
      method: req.method,
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(55000)
    };

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const chunks = [];
      for await (const chunk of req) chunks.push(Buffer.from(chunk));
      if (chunks.length) fetchOpts.body = Buffer.concat(chunks);
    }

    const upstreamRes = await fetch(upstreamUrl, fetchOpts);
    const status = upstreamRes.status;

    // ---------- 重定向处理 ----------
    if ([301, 302, 303, 307, 308].includes(status)) {
      const loc = upstreamRes.headers.get('location');
      const h = { 'Cache-Control': 'no-store' };
      const setCookies = upstreamRes.headers.getSetCookie ? upstreamRes.headers.getSetCookie() : [];
      if (setCookies.length) {
        h['Set-Cookie'] = setCookies.map(c => c.replace(/;\s*Domain=[^;]+/gi, ''));
      }
      if (loc) {
        try {
          const locUrl = new URL(loc, upstreamUrl);
          if (locUrl.protocol === 'http:' || locUrl.protocol === 'https:') {
            if (isAllowedHost(locUrl.hostname)) {
              h.Location = '/' + locUrl.hostname + locUrl.pathname + locUrl.search;
            } else {
              h.Location = locUrl.href;
            }
          } else {
            h.Location = loc;
          }
        } catch {
          h.Location = loc;
        }
      }
      res.writeHead(status, h);
      return res.end();
    }

    // ---------- 普通响应头 ----------
    const respHeaders = {};
    upstreamRes.headers.forEach((val, key) => {
      const low = key.toLowerCase();
      if ([
        'content-encoding', 'transfer-encoding',
        'content-security-policy', 'content-security-policy-report-only',
        'clear-site-data', 'x-frame-options', 'strict-transport-security',
        'access-control-allow-origin', 'access-control-allow-credentials',
        'set-cookie'
      ].includes(low)) return;
      respHeaders[low] = val;
    });
    Object.assign(respHeaders, corsHeaders());
    const setCookies = upstreamRes.headers.getSetCookie ? upstreamRes.headers.getSetCookie() : [];
    if (setCookies.length) {
      respHeaders['set-cookie'] = setCookies.map(c => c.replace(/;\s*Domain=[^;]+/gi, ''));
    }

    const contentType = (upstreamRes.headers.get('content-type') || '').toLowerCase();
    const isHtml = contentType.includes('text/html')
      || contentType.includes('application/xhtml+xml')
      || contentType.includes('text/fragment+html');

    // ---------- HTML 处理：链接改写 + 下载按钮 + 客户端接管脚本 ----------
    if (isHtml && req.method !== 'HEAD' && status !== 204 && status !== 304) {
      let html = await upstreamRes.text();
      html = rewriteHtml(html, targetHost);
      html = injectDownloadBtn(html, targetHost, remainingPath);

      const fixScript = getClientFixScript();
      if (/<head\b[^>]*>/i.test(html)) {
        html = html.replace(/<head\b[^>]*>/i, m => m + fixScript);
      }

      delete respHeaders['content-length'];
      respHeaders['content-type'] = 'text/html; charset=utf-8';
      res.writeHead(status, respHeaders);
      return res.end(html);
    }

    // ---------- 非 HTML：流式透传（保留 Content-Length / Content-Range / Accept-Ranges 供断点续传与多线程） ----------
    res.writeHead(status, respHeaders);
    if (req.method === 'HEAD' || !upstreamRes.body || status === 204 || status === 304) {
      return res.end();
    }

    for await (const chunk of upstreamRes.body) {
      if (res.destroyed || res.writableEnded) break;
      if (!res.write(Buffer.from(chunk))) {
        await new Promise(resolve => {
          const done = () => {
            res.off('drain', done);
            res.off('close', done);
            resolve();
          };
          res.once('drain', done);
          res.once('close', done);
        });
      }
    }
    if (!res.writableEnded) res.end();

  } catch (err) {
    console.error('Proxy Error:', err && err.message);
    const isTimeout = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
    if (!res.headersSent) {
      res.writeHead(isTimeout ? 504 : 502, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(isTimeout ? 'Upstream timeout' : 'Bad Gateway: ' + ((err && err.message) || 'unknown error'));
    } else if (!res.writableEnded) {
      res.end();
    }
  }
};
