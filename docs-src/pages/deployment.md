本项目是**零构建（Zero Build）**架构：仓库里既有运行时代码 `api/proxy.js`，也有已经生成好的静态 HTML/CSS/JS。Vercel 无需安装依赖或执行打包命令即可直接发布。

## 三种部署方式

### 方式一：Vercel 网页导入

1. 打开 [Vercel New Project](https://vercel.com/new)，选择 **Import Git Repository**。
2. 导入 `tanle-mtr/vercel-proxy`（或你在 GitHub 上 Fork 的副本）。
3. **Framework Preset** 选择 `Other`，**Build Command** 与 **Output Directory** 保持留空。
4. 点击 **Deploy**。

### 方式二：Vercel CLI

```bash
# 全局安装（如已安装可跳过）
npm i -g vercel

# 在项目根目录执行，首次会完成登录与项目关联
vercel --prod
```

> [!NOTE] 关于 `vercel dev` 本地预览
> `vercel dev` 启动时会请求 `api.vercel.com` 校验账号与团队。如果你所在网络对 `api.vercel.com` 有 TCP 连接限制，CLI 可能卡在 `Loading teams…`；此外本地代理测试直接用 Node HTTP 挂载 `api/proxy.js` 即可（参考[故障排查](troubleshooting.html)）。

### 方式三：Fork 后跟随上游更新

推荐通过 **Fork** 部署，而不是每次手动复制文件：

1. 在 GitHub 页面右上角点击 **Fork**，得到 `你的用户名/vercel-proxy`。
2. 在 Vercel 导入这个 Fork 仓库。
3. 之后上游发布新版本时，在你的 Fork 页面点击 **Sync fork**，Vercel 检测到 `main` 分支新提交会自动触发生产部署。

## 静态文件优先的路由顺序

本项目的 `vercel.json` 配置非常简洁：

```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/api/proxy" }
  ],
  "functions": {
    "api/proxy.js": {
      "maxDuration": 60,
      "memory": 1024
    }
  }
}
```

理解它的关键在于 **Vercel 先查静态文件，再执行 rewrite**：

- 访问 `/` → 命中根目录的静态 `index.html`，返回**统一门户首页**，不会进入函数。
- 访问 `/docs/quick-start.html`、`/assets/css/style.css` → 命中 `docs/`、`assets/` 下的静态文件，直接返回。
- 访问 `/github.com/owner/repo` 或其他非静态文件路径 → 命中 `/(.*)` rewrite，转发到 `/api/proxy`；函数内读取到的 `req.url` 仍然是**原始完整路径**（包含路径与查询串），无需额外路由参数。
- `maxDuration: 60` 指定函数最长执行 60 秒（实际生效上限受 Vercel 套餐限制），代码内部另设了 **55 秒上游请求超时**，超时返回 `504`。

## 文档源码修改与重新生成

文档 HTML 是构建产物，日常维护请改源文件而不是直接改 HTML：

```bash
# 1. 编辑 docs-src/pages/*.md 或 docs-src/meta.mjs
# 2. 运行零依赖构建脚本，重新生成 index.html 与 docs/*.html
npm run docs:build
# 等价于：node scripts/build-docs.mjs

# 3. 提交并推送到 main
git add -A && git commit -m "docs: 更新文档" && git push
```

> [!TIP] 仓库根目录的 `.vercelignore`
> 仓库配置了 `.vercelignore`，会把 `docs-src/`、`scripts/`、`.workbuddy/` 等文档构建源文件排除在上传包之外，让 Vercel 部署包更小、上传更快，线上只保留运行需要的文件。

## 部署后的环境变量（可选）

不需要任何环境变量即可正常运行。后续如需保护节点或提高 GitHub API 限额，到 **Vercel Dashboard → 你的项目 → Settings → Environment Variables** 添加：

- `PROXY_TOKEN`：开启令牌访问控制（详见[安全配置](security.html#token-auth)）
- `ALLOWED_IPS`：限制允许使用代理的客户端 IP（详见[安全配置](security.html#ip-whitelist)）
- `GITHUB_TOKEN`：自动附带 GitHub 访问令牌（详见[配置说明](configuration.html#env-vars)）

修改环境变量后，需要到 **Deployments** 对最新一条部署点 **⋯ → Redeploy**（或直接推送一次新提交）让新环境变量生效。
