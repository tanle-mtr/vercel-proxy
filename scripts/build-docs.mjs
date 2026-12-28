#!/usr/bin/env node
/**
 * 零依赖静态文档构建器
 * 用法：node scripts/build-docs.mjs  （或 npm run docs:build）
 *
 * 输入：docs-src/meta.mjs、docs-src/pages/<slug>.md、docs-src/assets/*
 * 输出：index.html、docs/<file>.html、assets/css/style.css、assets/js/main.js、
 *       assets/img/logo.svg、favicon.svg、assets/search-index.json
 * 部署：无需在 Vercel 上运行此脚本，生成的静态文件直接随仓库提交并由 Vercel 静态优先提供。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const SRC = path.join(ROOT, 'docs-src');

const { SITE, PAGES, GROUPS } = await import(pathToFileURL(path.join(SRC, 'meta.mjs')).href);

// ---------- 工具 ----------
function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7l10-5z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  check: '<circle cx="12" cy="12" r="10"/><path d="m8 12 3 3 6-6"/>',
  warn: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  stop: '<polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/><path d="M12 8v4"/><path d="M12 16h.01"/>'
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.info}</svg>`;
}

// ---------- Markdown 内联渲染 ----------
function renderInline(text) {
  let s = escHtml(text);
  const codeStore = [];
  // 先提取行内代码，避免内部符号被当成 markdown 处理
  s = s.replace(/`([^`]+)`/g, (_, c) => {
    codeStore.push(`<code>${c}</code>`);
    return `\u0000C${codeStore.length - 1}\u0000`;
  });
  // 链接
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    const ext = /^https?:\/\//i.test(href) ? ' target="_blank" rel="noopener"' : '';
    return `<a href="${href}"${ext}>${label}</a>`;
  });
  // 粗体与斜体
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  s = s.replace(/\u0000C(\d+)\u0000/g, (_, i) => codeStore[Number(i)]);
  return s;
}

function stripTags(html) {
  return html.replace(/<[^>]+>/g, '');
}

function decodeEntities(s) {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

// 按 div 配平移除整块元素（如工作台卡片），避免 UI 标签文字混入搜索摘要
function removeDivBlocksByClass(html, className) {
  let out = '';
  let i = 0;
  const marker = '<div class="' + className + '"';
  while (i < html.length) {
    const pos = html.indexOf(marker, i);
    if (pos === -1) { out += html.slice(i); break; }
    out += html.slice(i, pos);
    let depth = 0;
    let j = pos;
    while (j < html.length) {
      if (html.startsWith('<div', j)) { depth++; j += 4; continue; }
      if (html.startsWith('</div>', j)) { depth--; j += 6; if (depth === 0) break; continue; }
      j++;
    }
    i = j;
  }
  return out;
}

function cleanTextForSearch(htmlSection) {
  let t = removeDivBlocksByClass(htmlSection, 'wb');
  t = removeDivBlocksByClass(t, 'code-head');
  t = t.replace(/<a class="hash"[\s\S]*?<\/a>/g, '');
  t = t.replace(/<\/h[23]>/g, '\n').replace(/<\/p>/g, '\n').replace(/<\/li>/g, '\n').replace(/<\/tr>/g, '\n').replace(/<\/t[hd]>/g, ' | ');
  t = stripTags(t);
  t = decodeEntities(t);
  return t.replace(/\s+/g, ' ').trim();
}

// ---------- Markdown 块级渲染 ----------
function renderMarkdown(md, wbRenderer) {
  const toc = [];
  let secIdx = 0;

  const LIST_RE = /^(\s*)([-*]|\d+\.)\s+(.+)$/;
  const BLOCK_START = /^(#{2,4}\s|```|\||>|\s*([-*]|\d+\.)\s|\s*---+\s*$|\{\{WORKBENCH\}\})/;

  function codeBlockHtml(lang, codeLines) {
    return `<div class="code-block"><div class="code-head"><span class="code-lang">${escHtml(lang || 'text')}</span><button type="button" class="copy-code">复制</button></div><pre><code>${escHtml(codeLines.join('\n'))}</code></pre></div>`;
  }

  function renderLines(lines, isTop) {
    const out = [];
    let i = 0;

    function parseListLevel(arr, posRef, indentLevel) {
      const first = arr[posRef.p].match(LIST_RE);
      const listType = first[2] === '-' || first[2] === '*' ? 'ul' : 'ol';
      const items = [];
      while (posRef.p < arr.length) {
        const m = arr[posRef.p].match(LIST_RE);
        if (!m) break;
        const ci = Math.floor(m[1].length / 2);
        if (ci < indentLevel) break;
        if (ci > indentLevel) {
          if (items.length) {
            const sub = parseListLevel(arr, posRef, ci);
            items[items.length - 1] = items[items.length - 1].replace(/<\/li>$/, sub + '</li>');
          } else {
            break;
          }
          continue;
        }
        const curType = m[2] === '-' || m[2] === '*' ? 'ul' : 'ol';
        if (curType !== listType) break;
        items.push(`<li>${renderInline(m[3])}</li>`);
        posRef.p++;
      }
      return `<${listType}>\n${items.join('\n')}\n</${listType}>`;
    }

    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }

      const hm = line.match(/^(#{2,4})\s+(.+)$/);
      if (hm) {
        let titleRaw = hm[2].trim();
        let customId = null;
        const cm = titleRaw.match(/\{#([A-Za-z0-9_-]+)\}$/);
        if (cm) { customId = cm[1]; titleRaw = titleRaw.replace(/\s*\{#[A-Za-z0-9_-]+\}$/, ''); }
        const level = hm[1].length;
        const id = customId || `sec-${++secIdx}`;
        if (isTop && (level === 2 || level === 3)) {
          toc.push({ id, level, text: stripTags(renderInline(titleRaw)) });
        }
        out.push(`<h${level} id="${id}">${renderInline(titleRaw)}<a class="hash" href="#${id}" aria-label="链接到此节">#</a></h${level}>`);
        i++;
        continue;
      }

      if (line.trim().startsWith('```')) {
        const lang = line.trim().slice(3).trim();
        const buf = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith('```')) { buf.push(lines[i]); i++; }
        i++;
        out.push(codeBlockHtml(lang, buf));
        continue;
      }

      if (line.trim() === '{{WORKBENCH}}') {
        out.push('{{WORKBENCH}}');
        i++;
        continue;
      }

      if (line.trim().startsWith('|')) {
        const rows = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) { rows.push(lines[i]); i++; }
        const sepOk = rows.length >= 2 && rows[1].includes('-') && /^\s*\|?[\s:|-]+\|?\s*$/.test(rows[1]);
        if (sepOk) {
          const cells = r => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
          const head = cells(rows[0]);
          const bodyRows = rows.slice(2).map(r => {
            const cs = cells(r);
            while (cs.length < head.length) cs.push('');
            return '<tr>' + cs.slice(0, head.length).map(c => `<td>${renderInline(c)}</td>`).join('') + '</tr>';
          }).join('\n');
          out.push('<div class="table-wrap"><table><thead><tr>' +
            head.map(h => `<th>${renderInline(h)}</th>`).join('') +
            '</tr></thead><tbody>\n' + bodyRows + '\n</tbody></table></div>');
          continue;
        }
      }

      if (/^>/.test(line.trim())) {
        const q = [];
        while (i < lines.length && /^>/.test(lines[i].trim())) {
          q.push(lines[i].replace(/^\s*>\s?/, ''));
          i++;
        }
        const first = q[0] || '';
        const am = first.match(/^\[!(NOTE|TIP|WARNING|IMPORTANT|CAUTION)\]\s*(.*)$/i);
        if (am) {
          const kind = am[1].toUpperCase();
          const map = {
            NOTE: ['note', '说明', icon('info')],
            TIP: ['tip', '提示', icon('check')],
            WARNING: ['warning', '注意', icon('warn')],
            IMPORTANT: ['warning', '重要', icon('warn')],
            CAUTION: ['danger', '警告', icon('stop')]
          };
          const [cls, defTitle, ico] = map[kind];
          const title = am[2].trim() || defTitle;
          const rest = q.slice(1);
          out.push(`<div class="alert alert-${cls}"><div class="alert-title">${ico}<span>${renderInline(title)}</span></div><div class="alert-body">${renderLines(rest, false)}</div></div>`);
        } else {
          out.push(`<blockquote>${renderLines(q, false)}</blockquote>`);
        }
        continue;
      }

      if (LIST_RE.test(line)) {
        const posRef = { p: i };
        const ind = Math.floor(line.match(/^(\s*)/)[1].length / 2);
        out.push(parseListLevel(lines, posRef, ind));
        i = posRef.p;
        continue;
      }

      if (/^\s*---+\s*$/.test(line)) { out.push('<hr>'); i++; continue; }

      const para = [line.trim()];
      i++;
      while (i < lines.length && lines[i].trim() && !BLOCK_START.test(lines[i])) {
        para.push(lines[i].trim());
        i++;
      }
      out.push(`<p>${renderInline(para.join(' '))}</p>`);
    }
    return out.join('\n');
  }

  const html = renderLines(md.replace(/\r\n/g, '\n').split('\n'), true)
    .replace(/\{\{WORKBENCH\}\}/g, () => (wbRenderer ? wbRenderer() : ''));
  return { html, toc };
}

// ---------- 组件模板 ----------
function renderWorkbench(defaultMode = 'browse') {
  const modes = [
    ['browse', '浏览仓库 / 文件'],
    ['download', '文件 / Release 下载'],
    ['aria2', 'aria2c 多线程'],
    ['api', 'API 请求']
  ];
  const initial = {
    browse: 'https://github.com/tanle-mtr/vercel-proxy',
    download: 'https://github.com/cli/cli/releases/download/v2.108.0/gh_2.108.0_checksums.txt',
    aria2: 'https://github.com/cli/cli/archive/refs/heads/trunk.zip',
    api: 'https://api.github.com/repos/tanle-mtr/vercel-proxy'
  };
  const tabs = modes.map(([m, label]) =>
    `<button type="button" class="wb-tab${m === defaultMode ? ' active' : ''}" data-mode="${m}">${label}</button>`).join('');
  return `<div class="wb" data-mode="${defaultMode}">
  <div class="wb-top">
    <div class="wb-brand-label"><span class="led"></span>PROXY WORKBENCH · 代理工作台</div>
    <div class="wb-base-group">
      <span>域名</span>
      <input type="text" class="wb-base" placeholder="留空使用当前站点域名" aria-label="代理基础域名">
    </div>
  </div>
  <div class="wb-tabs" role="tablist">${tabs}</div>
  <div class="wb-body">
    <div class="wb-grid">
      <div>
        <label class="wb-label">粘贴 GitHub 链接或输入 owner/repo</label>
        <input type="text" class="wb-input wb-src-input" data-autofilled="1" value="${escHtml(initial[defaultMode])}" spellcheck="false">
      </div>
      <div>
        <label class="wb-label">输出</label>
        <input type="text" class="wb-input" value="${defaultMode === 'browse' ? '浏览器 URL' : defaultMode === 'aria2' ? 'aria2c 命令' : defaultMode === 'api' ? 'curl API 命令' : 'curl 命令'}" readonly tabindex="-1" aria-label="输出类型">
      </div>
    </div>
    <div class="wb-token-wrap">
      <label class="wb-label">PROXY_TOKEN（仅部署者开启了令牌认证时填写）</label>
      <input type="password" class="wb-input wb-token-input" placeholder="可选：输入后自动生成带认证参数的命令" autocomplete="off">
    </div>
    <div class="wb-out">
      <div class="wb-out-head">
        <span class="wb-out-kind">输出</span>
        <button type="button" class="copy-code wb-copy-btn">复制</button>
      </div>
      <pre class="wb-pre"><code></code></pre>
    </div>
    <div class="wb-foot">
      <span class="wb-hint"></span>
      <div class="wb-actions">
        <a class="btn btn-primary btn-sm wb-open-btn" href="#" target="_blank" rel="noopener">在新窗口打开 ↗</a>
      </div>
    </div>
  </div>
</div>`;
}

function renderHeader(rootPrefix, activeKey, isDocs) {
  const navItems = [
    ['quick-start.html', '快速开始', 'quick-start'],
    ['usage.html', '使用指南', 'usage'],
    ['download.html', '下载加速', 'download'],
    ['security.html', '安全配置', 'security'],
    ['faq.html', '常见问题', 'faq'],
    ['changelog.html', '更新日志', 'changelog']
  ];
  const links = navItems.map(([file, label, key]) => {
    const active = key === activeKey ? ' class="active"' : '';
    return `<a href="${rootPrefix}docs/${file}"${active}>${label}</a>`;
  }).join('');

  return `<header class="site-header">
  <div class="header-inner">
    ${isDocs ? `<button type="button" class="icon-btn menu-btn" id="menuBtn" aria-label="打开文档目录">${icon('menu')}</button>` : `<button type="button" class="icon-btn menu-btn" id="menuBtn" aria-label="打开导航菜单">${icon('menu')}</button>`}
    <a class="brand" href="${rootPrefix}index.html">
      <img src="${rootPrefix}assets/img/logo.svg" alt="GitHub Proxy Logo" width="28" height="28">
      <span>${SITE.name}</span>
      <span class="brand-ver">v${SITE.version}</span>
    </a>
    <nav class="top-nav" aria-label="顶部导航">${links}</nav>
    <div class="header-actions">
      <button type="button" class="search-trigger" data-open-search aria-label="搜索文档">
        ${icon('search')}<span class="st-label">搜索文档</span><kbd>Ctrl K</kbd>
      </button>
      <button type="button" class="icon-btn" data-theme-toggle aria-label="切换深浅色主题">
        <span class="theme-icon-moon">${icon('moon')}</span><span class="theme-icon-sun">${icon('sun')}</span>
      </button>
      <a class="icon-btn" href="${SITE.repoUrl}" target="_blank" rel="noopener" aria-label="GitHub 仓库">${icon('github')}</a>
    </div>
  </div>
</header>`;
}

function renderSidebar(activeFile, rootPrefix) {
  const groupsHtml = GROUPS.map(g => {
    const items = PAGES.filter(p => p.group === g.id);
    const links = items.map(p => {
      const cls = p.file === activeFile ? 'side-link active' : 'side-link';
      return `<a class="${cls}" href="${rootPrefix}docs/${p.file}"${p.file === activeFile ? ' aria-current="page"' : ''}>${p.short}</a>`;
    }).join('\n          ');
    return `<div class="side-group">
          <div class="side-label"><span class="side-idx">${g.index}</span>${g.label}</div>
          ${links}
        </div>`;
  }).join('\n        ');
  return `<aside class="docs-sidebar" aria-label="文档目录">${groupsHtml}</aside>`;
}

function renderToc(toc) {
  const links = toc.map(t =>
    `<a class="toc-link${t.level === 3 ? ' toc-h3' : ''}" href="#${t.id}">${escHtml(t.text)}</a>`).join('\n');
  return `<aside class="toc-rail" aria-label="本页目录">
  <div class="toc-title">On this page · 本页目录</div>
  ${links || '<span class="toc-link">本页概览</span>'}
</aside>`;
}

function renderSearchModal() {
  return `<div class="search-overlay" id="searchOverlay" hidden>
  <div class="search-modal" role="dialog" aria-modal="true" aria-label="搜索文档">
    <div class="search-input-row">
      ${icon('search')}
      <input type="text" class="search-input" id="searchInput" placeholder="搜索文档、命令、环境变量… 支持空格分词" autocomplete="off">
      <button type="button" class="search-close" data-close-search aria-label="关闭搜索"><kbd>ESC</kbd></button>
    </div>
    <div class="search-results" id="searchResults"></div>
    <div class="search-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> 选择</span><span><kbd>Enter</kbd> 跳转</span><span><kbd>Esc</kbd> 关闭</span><span><kbd>Ctrl K</kbd> 呼出</span></div>
  </div>
</div>`;
}

function renderFooter(rootPrefix) {
  return `<footer class="site-footer">
  <div class="footer-inner">
    <div class="footer-grid">
      <div class="footer-col">
        <a class="brand" href="${rootPrefix}index.html" style="font-size:15px">
          <img src="${rootPrefix}assets/img/logo.svg" alt="" width="24" height="24" style="width:24px;height:24px"><span>${SITE.name}</span>
        </a>
        <p class="footer-brand-text">零依赖 Vercel GitHub 反向代理与同仓静态文档站。面向开发者的下载与浏览加速工具。</p>
      </div>
      <div class="footer-col">
        <h4>快速上手</h4>
        <a href="${rootPrefix}docs/quick-start.html">快速开始</a>
        <a href="${rootPrefix}docs/deployment.html">部署指南</a>
        <a href="${rootPrefix}docs/usage.html">使用指南</a>
        <a href="${rootPrefix}docs/custom-domain.html">自定义域名</a>
      </div>
      <div class="footer-col">
        <h4>进阶与运维</h4>
        <a href="${rootPrefix}docs/aria2c.html">aria2c 多线程</a>
        <a href="${rootPrefix}docs/configuration.html">配置说明</a>
        <a href="${rootPrefix}docs/security.html">安全与访问控制</a>
        <a href="${rootPrefix}docs/troubleshooting.html">故障排查</a>
      </div>
      <div class="footer-col">
        <h4>项目资源</h4>
        <a href="${SITE.repoUrl}" target="_blank" rel="noopener">GitHub 仓库 ↗</a>
        <a href="${SITE.repoUrl}/issues" target="_blank" rel="noopener">问题反馈 Issues ↗</a>
        <a href="${rootPrefix}docs/changelog.html">更新日志</a>
        <a href="${rootPrefix}docs/license.html">许可证 MITNC-1.1</a>
      </div>
    </div>
    <div class="footer-bottom">
      <span>Copyright © 2026 tanle-mtr · 基于 <strong>MITNC-1.1</strong>（Source-Available, No Capture）发布。</span>
      <span class="mono">ZERO DEPENDENCIES · VERCEL FUNCTIONS · STATIC DOCS</span>
    </div>
  </div>
</footer>`;
}

function pageShell({ title, descHtml, bodyClass, rootPrefix, contentHtml, headExtra = '' }) {
  return `<!DOCTYPE html>
<html lang="zh-CN" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escHtml(title)}</title>
  <meta name="description" content="${escHtml(descHtml || SITE.description)}">
  <link rel="icon" href="${rootPrefix}assets/img/favicon.svg" type="image/svg+xml">
  <script>
    try { var t = localStorage.getItem('gh-proxy-theme-v2'); document.documentElement.setAttribute('data-theme', (t === 'light' || t === 'dark') ? t : 'dark'); } catch (e) {}
  </script>
  <link rel="stylesheet" href="${rootPrefix}assets/css/style.css">
  ${headExtra}
</head>
<body class="${bodyClass}" data-root="${rootPrefix}">
${contentHtml}
${renderSearchModal()}
<script src="${rootPrefix}assets/js/main.js" defer></script>
</body>
</html>
`;
}

// ---------- 生成文档页与搜索索引 ----------
const searchIndex = [];

function buildDocPages() {
  fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });

  PAGES.forEach((p, i) => {
    const mdPath = path.join(SRC, 'pages', `${p.slug}.md`);
    const md = fs.readFileSync(mdPath, 'utf-8');
    const { html, toc } = renderMarkdown(md, () => renderWorkbench('browse'));

    // 搜索索引按标题切分块：取每个 h2/h3 段落文本
    const h1Plain = p.title;
    const plainChunks = [];
    // 简易切分：按 h2 标记
    const sections = html.split(/(?=<h2 id=)/);
    for (const sec of sections) {
      const hm = sec.match(/^<h2 id="([^"]+)">([\s\S]*?)<a class="hash"/);
      if (hm) {
        const secTitle = decodeEntities(stripTags(hm[2])).trim();
        const text = cleanTextForSearch(sec);
        const anchorId = hm[1];
        plainChunks.push({ url: `docs/${p.file}#${anchorId}`, title: secTitle, sec: secTitle, pageTitle: p.title, text, hot: !!p.hot });
      } else {
        const text = cleanTextForSearch(sec);
        if (text.length > 20) plainChunks.push({ url: `docs/${p.file}`, title: h1Plain, sec: h1Plain, pageTitle: p.title, text, hot: !!p.hot });
      }
    }
    searchIndex.push(...plainChunks);

    const prev = i > 0 ? PAGES[i - 1] : null;
    const next = i < PAGES.length - 1 ? PAGES[i + 1] : null;

    const tags = (p.tags || []).map((t, idx) => `<span class="tag${idx === 0 ? ' tag-accent' : ''}">${escHtml(t)}</span>`).join('');
    const editUrl = `${SITE.repoUrl}/edit/main/docs-src/pages/${p.slug}.md`;

    const mainHtml = `<article class="doc-main">
      <div class="breadcrumb">
        <a href="../index.html">首页</a><span class="sep">/</span><span>文档</span><span class="sep">/</span><span class="current">${escHtml(p.short)}</span>
      </div>
      <header class="doc-header">
        <h1 class="doc-title">${escHtml(p.title)}</h1>
        <p class="doc-desc">${escHtml(p.desc)}</p>
        <div class="doc-meta-row">
          <div class="doc-tags">${tags}<span class="tag">v${SITE.version}</span></div>
          <a class="edit-link" href="${editUrl}" target="_blank" rel="noopener">在 GitHub 编辑此页 ↗</a>
        </div>
      </header>
      <div class="md-body">
${html}
      </div>
      <nav class="prev-next" aria-label="上一篇与下一篇">
        ${prev ? `<a class="pn-card" href="${prev.file}"><div class="pn-label">← PREVIOUS</div><div class="pn-title">${escHtml(prev.title)}</div></a>` : '<a class="pn-card pn-empty" aria-hidden="true"></a>'}
        ${next ? `<a class="pn-card pn-next" href="${next.file}"><div class="pn-label">NEXT →</div><div class="pn-title">${escHtml(next.title)}</div></a>` : '<a class="pn-card pn-empty" aria-hidden="true"></a>'}
      </nav>
    </article>`;

    const bodyContent = `${renderHeader('../', p.slug, true)}
<div class="sidebar-backdrop" id="sidebarBackdrop"></div>
<div class="docs-shell">
  ${renderSidebar(p.file, '../')}
  ${mainHtml}
  ${renderToc(toc)}
</div>
${renderFooter('../')}`;

    const outHtml = pageShell({
      title: `${p.title} · ${SITE.name} 文档`,
      descHtml: p.desc,
      bodyClass: 'body-docs',
      rootPrefix: '../',
      contentHtml: bodyContent
    });
    fs.writeFileSync(path.join(ROOT, 'docs', p.file), outHtml, 'utf-8');
  });
}

// ---------- 生成首页门户 ----------
function buildLanding() {
  const featCards = [
    ['layers', '仓库与文件详情浏览', '目录列表、代码文件详情、Markdown 渲染预览都能通过代理加载；SPA 切换保持 /github.com/ 前缀，刷新不丢页。'],
    ['download', 'Release 跳转留在代理内', '自动改写 release-assets.githubusercontent.com 等 302 重定向到代理路径，避免链接跳回 GitHub 原始域名而减速。'],
    ['zap', 'aria2c 16 线程友好', '保留 Content-Length、Accept-Ranges 与 Content-Range，配合 aria2c -x16 与断点续传拉取大型源码包或附件。'],
    ['code', 'REST API 即插即用', '转发 /api.github.com 至上游并返回纯净 JSON，本地处理 OPTIONS 预检，支持客户端 Authorization 透传。'],
    ['shield', '内置令牌与 IP 白名单', 'PROXY_TOKEN 支持浏览器 Cookie 自动登录与 X-Proxy-Token 头；ALLOWED_IPS 精确控制来源 IP，防止开放代理被刷。'],
    ['globe', '零构建、同仓一体', '纯静态 HTML/CSS/JS 文档与代理函数同仓库部署。改文档只需编辑 Markdown 并运行一次构建脚本。']
  ];
  const featsHtml = featCards.map(([ic, t, d]) => `<div class="feat-card">
    <div class="feat-icon">${icon(ic)}</div>
    <h3>${t}</h3>
    <p>${d}</p>
  </div>`).join('\n');

  const quickPicks = ['quick-start', 'download', 'security', 'faq', 'deployment', 'usage', 'aria2c', 'troubleshooting']
    .map(slug => ({ slug, p: PAGES.find(x => x.slug === slug) }));
  const qdocsHtml = quickPicks.map(({ slug, p }, i) => `<a class="qdoc" href="docs/${p.file}">
    <span class="qdoc-num">${String(i + 1).padStart(2, '0')} / ${escHtml(slug.toUpperCase())}</span>
    <span class="qdoc-title">${escHtml(p.short)}<span class="arr">→</span></span>
    <span class="qdoc-desc">${escHtml(p.desc)}</span>
  </a>`).join('\n');

  const routeRows = [
    ['<code>/</code>', '统一门户首页', '交互工作台 + 全部文档入口（静态 index.html）'],
    ['<code>/github.com/owner/repo</code>', '仓库与文件浏览', '支持目录列表、代码详情、README 预览与源码下载按钮'],
    ['<code>/go/owner/repo</code>', '短链跳转', '302 跳转到标准代理前缀地址'],
    ['<code>/api.github.com/...</code>', 'REST API', '纯净 JSON 返回，支持 CORS 与自定义 Token'],
    ['<code>/raw.githubusercontent.com/...</code>', 'Raw 文件直链', '单文件原样字节下载'],
    ['<code>/codeload.github.com/...</code>', '压缩包源码', 'Archive zip / tar.gz 下载'],
    ['<code>/release-assets.githubusercontent.com/...</code>', 'Release 对象存储', 'Release 附件实际跳转域名，已纳入白名单'],
    ['<code>/objects.githubusercontent.com/...</code>', 'GitHub 对象存储', '大文件对象与历史存储节点'],
    ['<code>/avatars / camo / user-images / githubassets / gist …</code>', '静态与图片资源', '头像、图片缓存、CSS/JS、Gist 及 Gist Raw（共 13 个白名单主机）']
  ];
  const routeTable = `<div class="table-wrap"><table>
    <thead><tr><th>路径前缀</th><th>场景</th><th>说明</th></tr></thead>
    <tbody>${routeRows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody>
  </table></div>`;

  const homeContent = `${renderHeader('', 'home', false)}
<section class="hero-section">
  <div class="hero-inner">
    <div class="hero-eyebrow"><span class="dot"></span>GITHUB REVERSE PROXY · ZERO DEPENDENCY · v${SITE.version}</div>
    <h1 class="hero-title">让 GitHub 下载与阅读，<br>不再卡在<span class="hl">最后一跳</span></h1>
    <p class="hero-sub">部署在 Vercel Functions 上的轻量反向代理。Release、Raw、Archive 自动跟随加速跳转，仓库目录与代码文件详情直接浏览，REST API 开箱即用。</p>
    <div class="hero-cta">
      <a class="btn btn-primary" href="docs/quick-start.html">5 分钟快速开始 →</a>
      <a class="btn btn-vercel" href="https://vercel.com/new/clone?repository-url=${SITE.repoUrl}" target="_blank" rel="noopener">▲ Deploy to Vercel</a>
      <a class="btn" href="docs/usage.html">查看 URL 格式</a>
    </div>
    <div class="hero-stats">
      <span><b>13</b>白名单出口域名</span>
      <span><b>0</b>第三方运行时依赖</span>
      <span><b>60s</b>函数 maxDuration 配置</span>
      <span><b>16</b>线程多线程下载支持</span>
    </div>
    <div class="workbench-wrap">
      <span class="bp-tick bp-tl">+</span><span class="bp-tick bp-tr">+</span>
      <span class="bp-tick bp-bl">+</span><span class="bp-tick bp-br">+</span>
      ${renderWorkbench('browse')}
    </div>
  </div>
</section>

<main class="landing-main">
  <section class="landing-sec">
    <div class="sec-eyebrow">// CAPABILITIES</div>
    <h2 class="sec-title">为受限网络下的开发者工作流而生</h2>
    <p class="sec-sub">专注把文件浏览与下载做扎实，零第三方库、零构建步骤，Fork 即用。</p>
    <div class="feat-grid">${featsHtml}</div>
  </section>

  <section class="landing-sec">
    <div class="sec-eyebrow">// DOCUMENTATION</div>
    <h2 class="sec-title">常用文档直达</h2>
    <p class="sec-sub">右上角搜索框（快捷键 <kbd>Ctrl K</kbd>）可全文检索全部 14 篇指南。</p>
    <div class="qdoc-grid">${qdocsHtml}</div>
  </section>

  <section class="landing-sec">
    <div class="sec-eyebrow">// ROUTES</div>
    <h2 class="sec-title">代理 URL 结构一览</h2>
    <p class="sec-sub">统一格式：<code>https://你的域名/目标域名/原始路径</code>。Vercel 静态文件优先，文档页与接口互不冲突。</p>
    ${routeTable}
  </section>

  <section class="cta-band">
    <div>
      <h3>拥有自己的专属加速节点，只需一次点击</h3>
      <p>导入仓库后自动配置 Vercel Functions，静态文档与代理共用同一域名，无需环境变量即可启动。</p>
    </div>
    <div class="hero-cta" style="margin:0">
      <a class="btn btn-vercel" href="https://vercel.com/new/clone?repository-url=${SITE.repoUrl}" target="_blank" rel="noopener">▲ Deploy to Vercel</a>
      <a class="btn" href="${SITE.repoUrl}" target="_blank" rel="noopener">GitHub 源码 ↗</a>
    </div>
  </section>
</main>
${renderFooter('')}`;

  fs.writeFileSync(path.join(ROOT, 'index.html'), pageShell({
    title: `${SITE.name} · GitHub 下载与浏览加速代理`,
    descHtml: SITE.description,
    bodyClass: 'body-landing',
    rootPrefix: '',
    contentHtml: homeContent
  }), 'utf-8');
}

// ---------- 复制静态资源 & favicon ----------
function copyAssets() {
  fs.mkdirSync(path.join(ROOT, 'assets', 'css'), { recursive: true });
  fs.mkdirSync(path.join(ROOT, 'assets', 'js'), { recursive: true });
  fs.mkdirSync(path.join(ROOT, 'assets', 'img'), { recursive: true });
  fs.copyFileSync(path.join(SRC, 'assets', 'style.css'), path.join(ROOT, 'assets', 'css', 'style.css'));
  fs.copyFileSync(path.join(SRC, 'assets', 'main.js'), path.join(ROOT, 'assets', 'js', 'main.js'));
  const logo = fs.readFileSync(path.join(SRC, 'assets', 'logo.svg'), 'utf-8');
  fs.writeFileSync(path.join(ROOT, 'assets', 'img', 'logo.svg'), logo, 'utf-8');
  fs.writeFileSync(path.join(ROOT, 'assets', 'img', 'favicon.svg'), logo, 'utf-8');
}

buildDocPages();
buildLanding();
copyAssets();
fs.writeFileSync(path.join(ROOT, 'assets', 'search-index.json'), JSON.stringify(searchIndex), 'utf-8');

console.log(`Built ${PAGES.length} docs pages + index.html`);
console.log(`Generated search index: ${searchIndex.length} chunks`);
console.log('Copied CSS, JS and SVG logo/favicon.');
