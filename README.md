# ⬇️ GitHub Proxy（Vercel 反向代理 + 内置文档站）

[![License: MITNC-1.1](https://img.shields.io/badge/License-MITNC--1.1-red.svg)](./LICENSE)
[![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black.svg)](https://vercel.com)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-brightgreen.svg)](https://github.com/tanle-mtr/vercel-proxy)

基于 **Vercel Functions** 的零依赖 GitHub 反向代理，内置全新设计的 **Terminal Blueprint 文档站**（同仓库、同域名、零构建部署）。支持仓库与文件详情浏览、Release / Raw / Archive 高速下载、`api.github.com` 代理与 aria2c 多线程下载。

> 🚀 **在线站点（文档 + 代理同域）**: [https://tanle.cc.cd/](https://tanle.cc.cd/)
> 首页内置**交互式代理工作台**（粘贴 GitHub 链接自动生成代理地址 / `curl` / `aria2c` 命令）和 `Ctrl K` 全站搜索。

## ✨ 功能特性

| 功能 | 说明 |
|------|------|
| 📦 **仓库与文件详情浏览** | 浏览仓库主页、目录列表、代码详情与 Markdown 预览；右下角自动显示“下载源码”按钮，自动识别默认分支（main/master 等） |
| ⬇️ **高速下载** | Archive、Raw、Release 附件全程走代理；自动改写 `release-assets.githubusercontent.com` 等 302 跳转，不跳出代理 |
| 🔌 **API 代理** | 代理 `api.github.com` 返回纯净 JSON，本地处理 CORS `OPTIONS` 预检，支持自定义 `GITHUB_TOKEN` 提额 |
| 🛡️ **白名单与访问控制** | 精确域名白名单（单一 `HOSTS` 数据源）；内置支持 `PROXY_TOKEN` 令牌认证、`ALLOWED_IPS` IP 白名单 |
| ⚡ **SPA 前端接管** | 提前注入脚本接管 `fetch`（含 `URL`/`Request`）、`XMLHttpRequest`、`history.pushState/replaceState` 与动态链接/图片，SPA 跳转后刷新不丢路径 |
| 🎨 **Terminal Blueprint 文档站** | 深墨翡翠 / 暖纸双主题、三栏布局与滚动跟随目录、移动端抽屉、全站键盘搜索、代码一键复制、交互式链接生成工作台 |

## 🚀 快速开始

### 1. 部署到 Vercel（一键）

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/tanle-mtr/vercel-proxy)

或在 Vercel 导入本仓库（Framework Preset 选 **Other**，Build Command 留空，Output Directory 留空）。推送到 `main` 分支会自动触发生产部署。

### 2. 本地命令行部署

```bash
git clone https://github.com/tanle-mtr/vercel-proxy.git
cd vercel-proxy
npx vercel --prod
```

> 运行时与文档都**无需安装第三方依赖**，也无需在 Vercel 上执行构建命令（仓库里已包含生成好的静态文件）。

## 📖 使用指南

### 统一门户首页

访问 `https://你的域名/`：
- 使用**交互式代理工作台**：粘贴 GitHub 链接或输入 `owner/repo`，切换「浏览仓库 / 文件下载 / aria2c 多线程 / API 请求」标签生成对应地址或命令；开启认证时填入 `PROXY_TOKEN` 可自动拼参数。
- 点击右上角「搜索文档」或按 <kbd>Ctrl K</kbd> 检索全部 14 篇文档。

### 直接代理浏览与短链跳转

```text
https://你的域名/github.com/owner/repo
https://你的域名/github.com/owner/repo/blob/main/README.md
https://你的域名/go/owner/repo
```

### Raw 文件与下载

```bash
curl -L "https://你的域名/raw.githubusercontent.com/owner/repo/main/file"
curl -L "https://你的域名/github.com/owner/repo/archive/refs/heads/main.zip" -o src.zip
curl -L "https://你的域名/github.com/owner/repo/releases/download/v1.0.0/app.zip" -o app.zip
```

### aria2c 多线程加速

```bash
aria2c -x 16 -s 16 -k 1M -c "https://你的域名/github.com/owner/repo/archive/refs/heads/main.zip"
```

## 🔗 路由说明

| 路径 | 行为 |
|------|------|
| `/` | 静态门户首页（`index.html`：代理工作台 + 文档导航） |
| `/docs/*.html`、`/assets/*` | 内置静态文档页、搜索索引 JSON、CSS/JS 与 Logo |
| `/go/owner/repo` | 302 跳转到 `/github.com/owner/repo` |
| `/github.com/...`、`/api.github.com/...`、`/raw.githubusercontent.com/...` 等 13 个白名单主机前缀 | 代理对应 GitHub 域名 |
| 其他非文件路径 | 返回内置快速导航页（HTTP 200） |

> Vercel 遵循**静态文件优先**：`/`、`/docs/*`、`/assets/*` 直接由静态文件服务返回，其余非文件路径经 `vercel.json` 的 rewrite 交给 `api/proxy.js`。

## ⚙️ 环境变量（可选，均已内置生效）

默认无需环境变量即可使用。在 Vercel → Settings → Environment Variables 添加后 Redeploy 即可：

- `ALLOWED_IPS=1.2.3.4,5.6.7.8`：IP 白名单，不匹配返回 `403`。
- `PROXY_TOKEN=your-secret-token`：代理令牌认证（缺失返回 `401`）。浏览器首次访问 `...?token=your-secret-token` 自动种 HttpOnly Cookie 并跳转到干净 URL；命令行用 `-H "X-Proxy-Token: ..."`。
- `GITHUB_TOKEN=ghp_...`：客户端未自带 `Authorization` 时，对 `api/raw/codeload` 自动注入 `Bearer`，提高 GitHub API 限额。

> `ALLOWED_IPS` / `PROXY_TOKEN` 作用于经过 `api/proxy.js` 的请求；静态首页与文档页默认公开。开启 `GITHUB_TOKEN` 代理私有仓库下载时，务必同时开启 `PROXY_TOKEN` 防止他人借用。

## 🛠️ 文档站开发与维护

文档采用 **Markdown 源文件 → 零依赖 Node 脚本生成静态 HTML** 的方式管理（线上不做构建）：

```text
docs-src/
├── meta.mjs               # 站点信息、侧边栏分组、14 个页面的标题/顺序/描述/标签
├── pages/<slug>.md        # 14 篇 Markdown 正文（改内容改这里）
└── assets/                # 设计系统源码：style.css、main.js、logo.svg
scripts/
└── build-docs.mjs         # 生成器：Markdown 渲染 + 页面模板 + 搜索索引打包
```

修改文档后运行一次构建：

```bash
npm run docs:build
# 等价于：node scripts/build-docs.mjs
```

生成产物（提交到仓库）：

- `index.html`（门户首页）
- `docs/<name>.html`（14 个页面，**文件名与旧版保持一致，外部链接不破**）
- `assets/css/style.css`、`assets/js/main.js`、`assets/img/*.svg`、`assets/search-index.json`

`.vercelignore` 已将 `docs-src/`、`scripts/` 排除在 Vercel 上传包之外，因此线上只加载构建好的静态文件，部署干净且零构建耗时。

## 🧩 添加新域名

只需编辑 `api/proxy.js` 顶部的 `HOSTS` 数组（唯一数据源），路由前缀、302 重定向改写、HTML 链接改写、客户端请求钩子与重定向目标校验会自动同步（精确匹配，子域名需单独列出）。

## 📦 文档仓库合并说明

自 v1.2.0 起，独立旧文档仓库 `tanle-mtr/gh-proxy-docs` 已合并回本仓库并归档；线上文档与代理统一在 `https://tanle.cc.cd/` 提供服务，不再使用 `docs.tanle.cc.cd` 或 `gh-proxy.tanle.cc.cd`。

## 🚧 平台限制与线上自测

- 请求体上限约 4.5MB（不建议用于 `git push` 大文件）；`maxDuration` 配置为 60 秒（内部上游超时 55 秒）。
- 未认证 `api.github.com` 按函数出口 IP 共享 GitHub 60 次/小时配额，建议带自己的 `Authorization` 或配置 `GITHUB_TOKEN`。
- 仓库内置手动触发的 **Production Smoke Test** GitHub Actions 工作流（Actions → Production Smoke Test → Run workflow），可从海外节点一键验收文档页、静态资源、仓库改写、API、Archive 与 Release 下载链路。

## 📄 License

本项目采用 **MIT + No Capture License（MITNC-1.1）**（Source-Available；NC 指 No Capture 数据掠夺限制，并非 NonCommercial 禁商用）——详见 [LICENSE](./LICENSE) 与 [许可证说明](./docs/license.html)。
