使用代理前了解平台的硬边界，能避免踩到“下大文件突然断掉”或“API 返回 403”这类问题。

## Vercel Functions 侧的限制

| 项目 | 数值 / 现状 | 在本项目中的表现与应对 |
|------|------|------|
| 函数运行时长 `maxDuration` | 本项目 `vercel.json` 配置了 `60` 秒 | 受套餐上限约束（部分老 Hobby 套餐默认上限更低，以 Vercel 控制台提示为准）；代码内部还设了 **55 秒上游 fetch 超时**，超时返回 **504** |
| 客户端请求体大小 | 约 **4.5 MB** | 上传超过 4.5MB 的请求会在到达函数前被 Vercel 拒绝（通常 413）。因此**不适合代理 `git push` 推送大提交** |
| 响应流时长与带宽 | 与函数运行时长共享预算；每月带宽受套餐额度限制 | 超大文件如果在函数剩余时间内未传完，连接会被平台切断。断点续传请用 `curl -C -` 或 `aria2c -c` 续传 |
| 函数内存 | 配置 `1024 MB` | 非 HTML 文件为**流式转发**，不占用额外内存；HTML 页面文本会在内存中改写一次，GitHub 页面一般 300KB～600KB，毫无压力 |
| 免费额度 | 以 Vercel 官网当前 Hobby 条款为准 | 早期文档写的“固定 100 万次 / 100GB 不变”并不严谨，Vercel 会调整免费配额政策（如含 Fast Data Transfer 与函数调用综合配额），请在 Dashboard 的 **Usage** 页查看实时用量 |

> [!NOTE] Vercel Hobby 的使用条款
> 公开项目面向个人与非大规模商业分发。如果你要对公众提供高并发分发服务，请自行承担 Vercel 套餐升级或超额计费成本；部署后定期检查 **Usage** 并开启 `PROXY_TOKEN` 防止被盗刷。

## GitHub 侧的限制

### 1. REST API 速率限制（最常遇到）

| 请求身份 | 限额 | 在本代理里的行为 |
|------|------|------|
| 未认证请求（不带 Token） | **60 次 / 小时 / IP** | 所有用户共用 Vercel 函数的出口 IP 池！因此陌生人或你自己频繁调用未认证 `/api.github.com`，很容易碰到 `403` 且 `X-RateLimit-Remaining: 0` |
| 带 Personal Access Token | **5,000 次 / 小时 / Token** | 客户端在 `curl` 里自带 `-H "Authorization: Bearer ghp_..."` 会原样透传给 GitHub，享受你自己账号的配额 |
| 配置 `GITHUB_TOKEN` 环境变量 | **5,000 次 / 小时** | 当请求没带 `Authorization` 时自动注入 `GITHUB_TOKEN`（见[配置说明](configuration.html#env-vars)） |

查看剩余配额（`rate_limit` 端点本身不消耗核心配额）：

```bash
curl -s "https://你的域名/api.github.com/rate_limit" | python -m json.tool | head -n 20
```

响应头里的 `X-RateLimit-Limit`、`X-RateLimit-Remaining`、`X-RateLimit-Reset`（Unix 时间戳）已由代理的 `Access-Control-Expose-Headers: *` 暴露给浏览器跨域脚本，可以直接读取。

### 2. 下载与网页请求限制

- **匿名网页访问**：GitHub 对异常高频抓取 HTML 页面有风控（可能返回 429 或要求登录验证）。正常浏览几个仓库完全没问题，不要用脚本并发爬几百个页面。
- **Raw / Archive / Release**：公开仓库下载一般无严格速率限制，但超大仓库的 Archive 打包由 GitHub 实时生成，首次请求有时需要数秒响应。
- **私有仓库**：需要有效 Token（见上方 `Authorization` 透传），且客户端通过代理访问私有内容时建议同时开启代理自身的 `PROXY_TOKEN`，避免链接泄露后别人拿你的代理令牌下载你的私有文件。

## 浏览器与 Git 客户端限制

- **代理注入的脚本只在 HTML 响应里**：`application/json`、`.js` 文件、图片、压缩包都不会被改写内容，保证数据和二进制字节零失真。
- **不支持 Service Worker 接管**：代理页面主动禁用了 GitHub 的 Service Worker 注册，避免浏览器缓存跨作用域污染。
- **WebSocket**：GitHub 网页本身部分实时通知走 WebSocket，本代理为 HTTP 请求转发，不处理 `Upgrade: websocket` 握手，实时协作类提示不会实时推送，不影响文件阅读与下载。
