一个**完全公开、没有访问控制的下载代理**一旦被别人扫到域名，可能被脚本批量刷大文件，迅速耗尽你每月免费的带宽与函数调用额度。建议根据自己的使用场景开启下面一种或多种保护。

## 风险概览

| 风险 | 后果 | 推荐对策 |
|------|------|------|
| 陌生人盗刷下载带宽 | 触发免费额度上限，代理当月不可用 | 设置 `PROXY_TOKEN` |
| 来源 IP 不可控 | 非本人/非指定服务器也在用你的出口 | 设置 `ALLOWED_IPS`（适合固定 IP 服务器） |
| GitHub API 触发共享限流 | `/api.github.com` 返回 `403 rate limit` | 配置 `GITHUB_TOKEN` 或客户端自带 PAT |
| GitHub Token 权限过大泄露风险 | Token 泄露后可读私有仓库或写入 | 使用 **Fine-grained 只读 Token**，仅授权必要仓库 |

## 令牌认证（PROXY_TOKEN） {#token-auth}

在 Vercel **Settings → Environment Variables** 添加 `PROXY_TOKEN`（建议 32 位以上随机字符串）后重新部署，代理就会对**所有进入 `api/proxy.js` 的请求**检查令牌。

生成一个高强度随机令牌：

```bash
# Linux / macOS
openssl rand -hex 24

# Node.js（任意平台）
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

### 支持哪三种携带方式？

代码按以下顺序收集候选令牌，**任意一个与 `PROXY_TOKEN` 完全相等**即放行：

1. **`X-Proxy-Token` 请求头**（最推荐用于 curl、脚本、aria2c、git 配置）：

   ```bash
   curl -L -H "X-Proxy-Token: 你的令牌" "https://你的域名/github.com/owner/repo/archive/refs/heads/main.zip" -o repo.zip
   ```

   为什么不用 `Authorization: Bearer` 当唯一方式？因为访问 `api.github.com` 时，`Authorization: Bearer ghp_...` 通常是客户端想传给 GitHub 的个人访问令牌（PAT），两者不应混淆。当然，如果 Bearer 的值恰好等于 `PROXY_TOKEN`，代码也会认它。

2. **URL 查询参数 `?token=你的令牌`**（最适合浏览器）：

   用浏览器打开：

   ```text
   https://你的域名/github.com/owner/repo?token=你的令牌
   ```

   如果请求头 `Accept` 包含 `text/html`（正常浏览器导航），代理会：
   - 返回 `302` 跳转到**去掉 `token` 参数的干净 URL**（不会留在地址栏和浏览器历史里）；
   - 同时下发 `Set-Cookie: proxy_token=...; Path=/; Max-Age=86400; HttpOnly; SameSite=Lax`（HTTPS 下还带 `Secure`）。

   之后在浏览器里点目录、点代码文件、加载 SPA 接口请求、下载 zip，都会自动携带这个 Cookie，有效期 1 天，无需重复输入 token。

   > [!TIP] 非 HTML 请求（如 curl 或 fetch）带 `?token=` 的表现
   > 当 `Accept` 不含 `text/html`（例如 `curl` 默认 `Accept: */*`）时，代理**不会返回 302**，而是**直接处理本次请求并返回结果**（并把 `token` 参数从上游 URL 里剥掉）。如果后续 curl 还想继续请求其他路径，仍需每次带 header 或 `?token=`，或者加 `-c cookies.txt` 配合浏览器式跳转。日常脚本直接用 `X-Proxy-Token` 头最省心。

3. **`proxy_token` Cookie**：浏览器拿到上面的 Cookie 后自动携带。

### 安全细节

- 转发请求到 GitHub 之前，代码会**自动从 `Cookie` 头里删除 `proxy_token`**，不会把你的代理密码泄露给上游网站。
- 校验失败时返回 **HTTP 401** 和 JSON：`{"error": "Unauthorized: proxy token required..."}`，并带 `Access-Control-Allow-Origin: *`。

## IP 白名单（ALLOWED_IPS） {#ip-whitelist}

如果你只在自己的电脑或固定公网 IP 的服务器上使用，限制来源 IP 是最干净的方案，连浏览器都不需要记密码：

1. 查询你的公网 IP：访问 `https://api.ipify.org` 或在终端执行 `curl https://api.ipify.org`。
2. 在 Vercel 环境变量中添加：

   ```text
   ALLOWED_IPS=203.0.113.10,198.51.100.25
   ```

   多个 IP 用英文逗号分隔，逗号前后的空格会被自动忽略。

3. 保存后 Redeploy 使配置生效。

代码从 `x-forwarded-for` 的第一个地址（逗号分隔后的首项）读取客户端 IP，取不到再回退 `x-real-ip` 和连接地址；不在白名单内一律返回 **HTTP 403**。

> [!WARNING] 动态家宽 / 移动网络用户慎用纯 IP 白名单
> 家庭宽带公网 IP 会变，手机流量 IP 也会随基站切换。如果你经常在手机上使用，**优先选 `PROXY_TOKEN` Cookie 方案**，或者用 `ALLOWED_IPS` + `PROXY_TOKEN` 两者同时开启（注意两者同时配置时是“与”关系，都满足才放行）。

## GitHub Token（GITHUB_TOKEN） {#github-token}

用于让 GitHub API 限额从「按出口 IP 共享 60 次/小时」提升到「按你的账号 5,000 次/小时」，或下载需要鉴权的 Raw / Archive 文件。

- **最小权限建议**：使用 GitHub **Fine-grained personal access token**，权限只勾 `Contents: Read-only`（仅对需要下载的仓库授权）；如果只是提高公开 API 限流，Public repositories 只读权限即可。
- **生效范围**：仅当请求目标是 `api.github.com`、`raw.githubusercontent.com`、`codeload.github.com` **且客户端没有自带 `Authorization` 头**时自动注入 `Bearer <GITHUB_TOKEN>`。
- **客户端优先**：如果你在 `curl` 或 `git` 里显式传了 `Authorization: Bearer 你自己的Token`，代理不会覆盖它。
- **浏览器网页登录区别**：`GITHUB_TOKEN` 是 API/下载令牌，**不能让浏览器在网页上“登录”你的 GitHub 账号**。私有仓库网页浏览仍需要浏览器本身持有 github.com 的登录会话（前缀反代下 cookie 域不匹配，不建议在代理里登录账号）。下载私有仓库文件推荐直接用命令行：

  ```bash
  curl -L -H "Authorization: Bearer ghp_你的令牌" \
    "https://你的域名/api.github.com/repos/私有Owner/私有Repo/zipball/main" -o private.zip
  ```

## 全站保护（含文档页） {#full-site}

`PROXY_TOKEN` / `ALLOWED_IPS` 不拦截静态文件（`/`、`/docs/*`、`/assets/*`）。如果希望**连文档站也只有你能看**，最稳妥的是使用 Vercel 官方功能，不需要自己写代码：

1. 打开 Vercel → 项目 → **Settings → Deployment Protection**。
2. 启用 **Vercel Authentication**（默认策略 `all_except_custom_domains` 则保持标准域名受保护）。
3. 如果你希望自定义域名也受保护，可以把策略改为 `all_deployments`（Standard Protection）。注意开启后**未登录的 curl 和浏览器都会跳到 Vercel 登录页**，与 `PROXY_TOKEN` 的用途不同——团队协作时可共享 Vercel 项目成员身份，对外发文件下载链接则建议用 `PROXY_TOKEN`。

### 补充：自建 Edge Middleware（仅限高级玩家）

如果你确实想给全站加自定义 IP 检查，可以在仓库根目录创建 `middleware.js`（注意：正确放行应当返回带 `x-middleware-next: 1` 的响应，而不是返回空白 200）：

```javascript
const ALLOWED = ['203.0.113.10'];

export default function middleware(req) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  if (!ALLOWED.includes(ip)) {
    return new Response('Forbidden', { status: 403 });
  }
  return new Response(null, { headers: { 'x-middleware-next': '1' } });
}

export const config = { matcher: '/:path*' };
```

对绝大多数个人用户而言，**用内置 `PROXY_TOKEN` 保护下载接口 + 文档页保持公开** 就是最简单实用的平衡。
