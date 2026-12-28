# ⬇️ GitHub Proxy（Vercel 反向代理 + 内置文档站）

[![License: MITNC-1.1](https://img.shields.io/badge/License-MITNC--1.1-red.svg)](./LICENSE)
[![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black.svg)](https://vercel.com)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-brightgreen.svg)](https://github.com/tanle-mtr/vercel-proxy)

基于 **Vercel Functions** 的零依赖 GitHub 反向代理，内置完整中文文档站（同仓库、同域名部署）。支持仓库与文件详情浏览、Release / Raw / Archive 高速下载、`api.github.com` 代理与 aria2c 多线程下载。

> 🚀 **在线站点（文档 + 代理同域）**: [https://tanle.cc.cd/](https://tanle.cc.cd/)
> 打开首页可直接在输入框中输入 `owner/repo` 或粘贴 GitHub 链接打开仓库，下方为完整文档。

## ✨ 功能特性

| 功能 | 说明 |
|------|------|
| 📦 **仓库与文件详情浏览** | 浏览仓库主页、目录列表、代码详情与 Markdown 预览；右下角自动显示“下载源码”按钮，自动识别默认分支（main/master 等） |
| ⬇️ **高速下载** | Archive、Raw、Release 附件全程走代理；自动改写 `release-assets.githubusercontent.com` 等 302 跳转，不跳出代理 |
| 🔌 **API 代理** | 代理 `api.github.com` 返回纯净 JSON，本地处理 CORS `OPTIONS` 预检，支持自定义 `GITHUB_TOKEN` 提额 |
| 🛡️ **白名单与访问控制** | 精确域名白名单（单一 `HOSTS` 数据源）；内置支持 `PROXY_TOKEN` 令牌认证、`ALLOWED_IPS` IP 白名单 |
| ⚡ **SPA 前端接管** | 提前注入脚本接管 `fetch`（含 `URL`/`Request`）、`XMLHttpRequest`、`history.pushState/replaceState` 与动态链接/图片，SPA 跳转后刷新不丢路径 |
| 🖼️ **图片与资源代理** | 支持头像、用户图片、Camo 缩略图、`github.githubassets.com` 静态资源与 Gist |

## 🚀 快速开始

### 1. 部署到 Vercel（一键）

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/tanle-mtr/vercel-proxy)

或在 Vercel 导入本仓库（Framework Preset 选 **Other**，Build Command 留空，Output Directory 留空）。推送到 `main` 分支会自动触发生产部署。

### 2. 本地命令行部署

```bash
git clone https://github.com/tanle-mtr/vercel-proxy.git
cd vercel-proxy
vercel --prod
```

> 无需 `npm install`，项目零第三方依赖。

## 📖 使用指南

### 统一首页

访问 `https://你的域名/`：
- 顶部输入框输入 `owner/repo`（或直接粘贴 `https://github.com/owner/repo` 链接）→ 点击「打开仓库」
- 页面下方是文档导航与使用方式说明

### 直接代理浏览与短链跳转

```
https://你的域名/github.com/owner/repo
https://你的域名/github.com/owner/repo/blob/main/README.md
https://你的域名/github.com/owner/repo/tree/main/src
```

快捷短链（302 跳转到标准前缀代理页）：

```
https://你的域名/go/owner/repo
```

### Raw 文件直链

```
https://你的域名/raw.githubusercontent.com/owner/repo/branch/file
```

### Release / Archive 下载

```bash
curl -L "https://你的域名/github.com/owner/repo/archive/refs/heads/main.zip" -o src.zip
curl -L "https://你的域名/github.com/owner/repo/releases/download/v1.0.0/app.zip" -o app.zip
```

### aria2c 多线程加速

```bash
aria2c -x 16 -s 16 -c "https://你的域名/github.com/owner/repo/archive/refs/heads/main.zip"
```

### API 代理

```bash
curl "https://你的域名/api.github.com/repos/owner/repo"
```

## 🔗 路由说明

| 路径 | 行为 |
|------|------|
| `/` | 静态统一首页（`index.html`：快速输入框 + 文档导航） |
| `/docs/*.html`、`/assets/*` | 内置静态文档站与样式资源 |
| `/go/owner/repo` | 302 跳转到 `/github.com/owner/repo` |
| `/github.com/...` | 代理 `github.com`（页面、Release 跳转、Archive） |
| `/api.github.com/...` | 代理 GitHub REST API |
| `/raw.githubusercontent.com/...` | 代理 Raw 文件 |
| `/codeload.github.com/...` | 代理代码压缩包下载 |
| `/objects.githubusercontent.com/...` | 代理对象存储 |
| `/release-assets.githubusercontent.com/...` | 代理 Release 附件实际存储跳转 |
| `/avatars.githubusercontent.com/...` | 代理头像 |
| `/camo.githubusercontent.com/...` | 代理 Camo 图片缓存 |
| `/gist.github.com/...`、`/gist.githubusercontent.com/...` | 代理 Gist 页面与 Raw |
| `/github.githubassets.com/...` | 代理 GitHub 静态资源（CSS/JS/字体） |
| `/user-images.githubusercontent.com/...`、`/private-user-images.githubusercontent.com/...` | 代理用户图片 |
| 其他非文件路径 | 返回内置快速导航页（HTTP 200） |

> 说明：Vercel 路由遵循“静态文件优先”。`/`、`/docs/*`、`/assets/*` 由 Vercel 直接返回静态文件，其余非文件路径经 `vercel.json` 的 rewrite 交给 `api/proxy.js`。

## ⚙️ 环境变量（可选，均已内置生效）

当前默认无需任何环境变量即可使用。如需访问控制或提高 GitHub API 限额，在 Vercel → Settings → Environment Variables 添加后重新部署：

```bash
# IP 白名单（逗号分隔；不在列表中的客户端返回 403）
ALLOWED_IPS=1.2.3.4,5.6.7.8

# 代理令牌认证（未带令牌返回 401）
PROXY_TOKEN=your-secret-token
# 浏览器首次访问 ...?token=your-secret-token 会自动写入 HttpOnly Cookie 并跳转到无 token 的干净链接
# 命令行推荐用请求头：curl -H "X-Proxy-Token: your-secret-token" ...
# aria2c：aria2c --header="X-Proxy-Token: your-secret-token" -x 16 -s 16 "https://..."

# GitHub Token（提高 API 速率限制；客户端未自带 Authorization 时对 api/raw/codeload 自动注入）
GITHUB_TOKEN=ghp_xxxxxxxxxxxx
```

> 注意：`ALLOWED_IPS` / `PROXY_TOKEN` 保护的是进入 `api/proxy.js` 的代理与动态请求；静态文档页（`/`、`/docs/`、`/assets/`）默认公开。整站访问限制可在 Vercel 项目开启 Deployment Protection。私有仓库的网页登录浏览仍需 GitHub 会话 Cookie。

## 🧩 添加新域名

只需编辑 `api/proxy.js` 顶部的 `HOSTS` 数组（唯一数据源），路由前缀、302 重定向改写、HTML 链接改写、客户端请求钩子与重定向目标校验会自动同步：

```javascript
const HOSTS = [
  'github.com',
  'api.github.com',
  // ... 现有域名
  'your-domain.example' // 添加新域名（精确匹配，子域名需单独列出）
];
```

## 📁 项目结构

```
├── api/
│   └── proxy.js        # 核心代理逻辑（路由、重定向改写、HTML 处理、客户端 SPA 接管脚本、访问控制）
├── assets/             # 文档站静态资源（CSS / JS / favicon）
├── docs/               # 14 个内置文档页面（已统一模板）
├── index.html          # 统一首页（文档入口 + 快速代理输入框）
├── vercel.json         # Vercel 路由与函数 maxDuration 配置
├── package.json        # 零依赖声明（license: SEE LICENSE IN LICENSE）
└── LICENSE             # MITNC-1.1 许可证全文
```

## 📦 文档仓库合并说明（v1.2.0）

自 v1.2.0 起，原先独立的文档仓库 [`tanle-mtr/gh-proxy-docs`](https://github.com/tanle-mtr/gh-proxy-docs) 已合并回本仓库并停止维护（归档保留），`tanle.cc.cd` 根路径同时提供文档站与代理服务，无需再维护 `docs.tanle.cc.cd` 或 `gh-proxy.tanle.cc.cd` 域名。

## 🚧 平台限制

| 项目 | 说明 |
|------|------|
| 函数调用与带宽 | 受 Vercel 当前套餐额度限制，请注意用量 |
| 函数超时 | `vercel.json` 已配置 `maxDuration: 60`（受套餐上限约束），内部上游请求超时 55 秒 |
| 请求体大小 | Vercel Serverless 请求体上限约 4.5 MB（大文件上传如 `git push` 不建议走代理） |
| 登录态交互 | 依赖 GitHub 个人登录态的写入操作、Copilot 等受限；浏览文件与下载体验最佳 |

## 📄 License

本项目采用 **MIT + No Capture License（MITNC-1.1）** 许可证（Source-Available，非 OSI 开源许可证；NC 指 No Capture 数据掠夺限制，并非 NonCommercial 禁商用）——详见 [LICENSE](./LICENSE) 与 [docs/license.html](./docs/license.html)。
