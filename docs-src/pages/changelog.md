记录项目的重要版本变更与架构调整。

## v1.2.1 — 2026-12-29（文档站全新重做）

### 🎨 全新视觉与交互设计

- 采用全新 **Terminal Blueprint（终端蓝图）** 设计系统：深墨 + 翡翠信号色暗色主题与暖工程纸亮色主题，支持一键切换并记忆偏好（`localStorage` 持久化 + 头部内联脚本防闪烁）。
- 文档页采用统一三栏布局：编号分组侧边栏（移动端自动变为滑出式抽屉）、正文排版、右侧「本页目录」滚动跟随高亮。
- 全新**交互式代理工作台**：支持浏览 / 下载 / aria2c / API 四种模式，粘贴完整 GitHub 链接或输入 `owner/repo` 简写即可实时生成代理 URL、`curl` 或 `aria2c` 命令，可填 `PROXY_TOKEN` 自动生成认证参数。
- 新增**全站搜索**：支持 `Ctrl K` / `⌘ K` 快捷键（文档页也支持 `/` 呼出）打开搜索弹窗，内置本地 JSON 索引、关键词高亮和方向键 + Enter 键盘导航。
- 新增面包屑、代码块语言标签与一键复制（含非安全上下文降级方案）、Callout 提示框、上一篇 / 下一篇翻页、「在 GitHub 编辑此页」直达链接。

### 🧱 可维护的内容构建流程

- 文档内容迁移到 `docs-src/pages/*.md` Markdown 源文件，导航与元数据集中在 `docs-src/meta.mjs`。
- 新增零依赖构建脚本 `scripts/build-docs.mjs`（`npm run docs:build`），一键生成全部静态 HTML、CSS、JS 与 `search-index.json`。
- **全部 14 个文档 URL（`/docs/<name>.html`）保持不变**，已有外部收藏链接与部署不受影响；Vercel 部署依然无需任何 Build Command。
- 新增 `.vercelignore` 排除文档源与构建脚本目录，减小生产部署包体积。

## v1.2.0 — 2026-12-29（核心代理修复与仓库合并）

### 🐛 核心代理修复

- 修复 `Content-Type` 大小写读取错误导致整个 HTML 处理分支成为死代码的问题（旧版 `respHeaders['Content-Type']` 永远取不到小写键）。
- 修复右下角“下载源码”按钮 URL 缺少 `/github.com` 前缀的问题；自动识别仓库默认分支（如 `main` / `master`）。
- 白名单新增 `release-assets.githubusercontent.com`（修复 Release 附件 302 跳出代理直连外域）与 `gist.githubusercontent.com`。
- 域名白名单收敛为单一 `HOSTS` 数组，路由、重定向、HTML 改写与客户端脚本自动同步；重定向域名校验改为精确匹配。
- 重定向 `Location` 支持相对路径解析（基于上游 URL），非 HTML 响应保留 `Content-Length` 与 `Range` 支持。
- 新增 `OPTIONS` CORS 预检本地处理；多 `Set-Cookie` 独立下发并剥离 `Domain`；移除 `X-Frame-Options`；`maxDuration` 配置为 60 秒。

### ✨ SPA 体验与安全控制

- 客户端接管脚本提前注入 `<head>` 最前部：支持 `fetch`（含 `Request`/`URL`）、`XMLHttpRequest`、`history.pushState/replaceState`、链接点击与动态图片，SPA 切换后刷新不丢页面。
- 禁止代理页注册 GitHub Service Worker，避免作用域污染。
- 真正内置 `ALLOWED_IPS`、`PROXY_TOKEN`（支持 HttpOnly Cookie 自动登录）、`GITHUB_TOKEN` 三个环境变量。
- `/go/owner/repo` 改为 302 跳转代理页。

### 📦 文档仓库合并与许可证

- 独立旧文档仓库 `tanle-mtr/gh-proxy-docs` 合并回 `tanle-mtr/vercel-proxy` 并归档停止维护，线上文档与代理统一在 `tanle.cc.cd` 同域提供服务。
- 修复 6 个文档页共 487 处 UTF-8 中文截断乱码，统一许可证说明为 MITNC-1.1，`package.json` 补充 license 字段。

## v1.1.0 — 2026-08-07

- 扩展资源域名支持：补充 `github.githubassets.com`、`user-images.githubusercontent.com`、`private-user-images.githubusercontent.com`。
- 改进协议相对 URL（`//github.com/...`）与部分动态请求的重写处理。
- 文档新增部署指南页面并更新配置列表。

## 许可证变更 — 2026-12-28

- 仓库许可证从 MIT 切换为 **MITNC-1.1**（MIT + No Capture License，Source-Available 许可证，NC 指禁止数据掠夺而非 NonCommercial）。

## v1.0.0 — 2026-07-30

- 首次发布：基于 Vercel Functions 的 GitHub 反向代理。
- 支持仓库页面、Release、Archive、Raw 与 GitHub REST API 代理，零第三方依赖，CommonJS 单函数实现。
