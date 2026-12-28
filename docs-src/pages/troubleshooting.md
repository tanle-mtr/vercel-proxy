遇到问题先别急着改代码，按“确认是不是本地网络问题 → 看 HTTP 状态码 → 看代理具体行为”三步走，九成问题几分钟就能定位。

## 先看状态码：返回了什么 HTTP 码？

| HTTP 状态码 | 来源 | 含义与处理办法 |
|------|------|------|
| `200` 但页面是导航页 | 代理函数 | **URL 首段不在白名单**！检查是不是漏了 `/github.com`（例如直接访问了 `/owner/repo`）。把链接改成 `https://你的域名/github.com/owner/repo` |
| `401` JSON `Unauthorized` | 代理函数 | 部署者开启了 `PROXY_TOKEN`。命令行加 `-H "X-Proxy-Token: ..."`；浏览器先用 `...?token=...` 打开一次拿 Cookie |
| `403` JSON `IP not in ALLOWED_IPS` | 代理函数 | 部署者限制了客户端 IP 白名单，你的公网出口 IP 不在其中 |
| `403` JSON 含 `API rate limit exceeded` | GitHub 上游 | GitHub REST API 未认证限流（共享出口 IP 60 次/小时耗尽）。带上你自己的 GitHub `Authorization` Token 或配置 `GITHUB_TOKEN` |
| `404` / `422` 等 GitHub 原生 JSON | GitHub 上游 | 代理已经正常工作，是 GitHub 返回的资源不存在或参数错误（比如分支名写错、仓库私有没带 Token） |
| `421` 且 `Server: WattToolkit` | 本机加速器 | 请求根本没到 Vercel！是本机 WattToolkit 把 `vercel.app` 域名解析/代理到了本地。关闭该域名的加速或换自定义域名 |
| `502` `Bad Gateway: ...` | 代理函数 | 上游请求抛错（DNS 失败、连接被重置等），错误消息里有具体原因；隔几秒重试 |
| `504` `Upstream timeout` | 代理函数 | 上游请求超过代理设置的 **55 秒** 仍未完成（或函数达到套餐超时上限）。大文件下载请换分段续传或减少并发压力 |
| `302` 跳到 `vercel.com/sso-api` | Vercel 平台 | 该域名**未绑定在 Vercel 项目的 Domains 里**，被 Deployment Protection 的 SSO 保护拦截了。去 Vercel 项目设置把自定义域名加上，或改用项目绑定的域名 |

## 一键诊断脚本

把下面的脚本保存为 `diagnose.sh` 并运行（Git Bash / Linux / macOS 均可）：

```bash
#!/usr/bin/env bash
# 用法：bash diagnose.sh https://你的域名
BASE="${1:-https://tanle.cc.cd}"
echo "=== GitHub Proxy 诊断 ($BASE) ==="

probe() {
  local name="$1" path="$2" expect="$3"
  local out code ctype mark
  out=$(curl -s -o /tmp/ghproxy_diag_body -w "%{http_code} %{content_type}" --max-time 20 "$BASE$path" || true)
  code="${out%% *}"
  ctype="${out#* }"
  if [ "$code" = "$expect" ]; then mark="OK"; else mark="FAIL (expected $expect)"; fi
  printf "%-24s HTTP %-5s type=%-28s %s\n" "$name" "$code" "$ctype" "$mark"
}

probe "静态文档首页" "/" "200"
probe "快速开始文档" "/docs/quick-start.html" "200"
probe "搜索索引 JSON" "/assets/search-index.json" "200"
probe "GitHub 仓库 HTML" "/github.com/tanle-mtr/vercel-proxy" "200"
probe "GitHub REST API" "/api.github.com/repos/tanle-mtr/vercel-proxy" "200"

echo "检查仓库页是否注入了下载按钮："
curl -s --max-time 20 "$BASE/github.com/tanle-mtr/vercel-proxy" | grep -o 'id="gh-proxy-dl-btn"[^>]*' | head -n 1

echo "检查 Archive 302 的 Location 是否留在代理内："
curl -sI --max-time 20 "$BASE/github.com/tanle-mtr/vercel-proxy/archive/refs/heads/main.zip" | grep -i "^location:"
```

## 浏览器里文件详情又加载不出来了怎么办？

按顺序排查：

1. **确认生产部署版本**：到 Vercel 项目 **Deployments** 列表确认最新一条 **Production** 状态是 `Ready`，且 commit 包含 v1.2.0 以后的提交（旧的 `a3f25b4` 等提交存在 HTML 分支不执行的历史 bug）。
2. **强制刷新绕过本地缓存**：按 `Ctrl + F5`（Mac：`Cmd + Shift + R`）。如果你以前访问过未修复版本，浏览器可能缓存了旧 HTML。
3. **看浏览器 DevTools 网络面板**：
   - 按 `F12` → **Network**，筛选 **Fetch/XHR**，然后点击一个文件夹。
   - 正常的请求 URL 应该是 `https://你的域名/github.com/owner/repo/tree/main/...`（带 `/github.com` 前缀），状态码 200。
   - 如果看到的是不带 `/github.com` 前缀的请求，或者请求被浏览器插件拦截（显示红色 `(blocked:...)`），说明注入脚本被阻止了。
4. **关掉浏览器扩展测试**：部分广告拦截器、脚本注入管理器（如油猴某些全局脚本）或隐私插件会阻止页面内联脚本执行。用浏览器的**无痕模式**打开测试一下。
5. **排查 WattToolkit 注入脚本**：如果 DevTools 里看到 `/WattToolkit_Inject/*.js` 或奇怪的节点按钮，先暂时退出本机 WattToolkit 或关闭它对代理域名的 HTTPS 解密加速（见[FAQ 本机网络说明](faq.html#local-network)）。

## 开启 PROXY_TOKEN 后浏览器还是 401？

- **确认你的请求 Accept 类型**：如果你是在代码里 `fetch('/github.com/...')` 且没设 Cookie 也没带 header，代理会返回 401 JSON。先让浏览器访问一次 `https://你的域名/github.com/...?token=你的令牌`（浏览器默认 `Accept: text/html`），种下 `proxy_token` Cookie 后同域名的后续页面请求就都会自动带上了。
- **确认 Cookie 域名与路径**：种下 Cookie 的域名必须和你后面访问的域名完全一致（例如不能先用 `a.vercel.app` 拿 Cookie，再去 `gh.example.com` 访问）。Cookie 作用域是 `Path=/`，对全站代理路径生效。
- **Cookie 过期**：Cookie 有效期为 1 天（`Max-Age=86400`），过期后重新用带 `?token=` 的地址打开一次即可。

## 用海外 GitHub Actions 做线上冒烟测试 {#smoke-test}

当你本机网络打不开 `tanle.cc.cd` 或 `vercel.app` 时，可以借助仓库自带的 GitHub Actions 工作流从**美国干净的网络环境**对线上站点做完整验收（完全绕开本机 SNI / hosts / WattToolkit 干扰）：

1. 在 GitHub 打开你的仓库（例如 `tanle-mtr/vercel-proxy`）→ **Actions** 标签页。
2. 左侧选择 **Production Smoke Test** 工作流。
3. 点击右侧 **Run workflow**，确认要测的站点根地址（默认 `https://tanle.cc.cd`），点击绿色运行按钮。
4. 约 20～40 秒后查看运行日志，最后出现 `ALL SMOKE CHECKS PASSED` 即说明：
   - 静态首页、文档页、样式资源在线且可访问；
   - 仓库页已注入下载按钮、客户端脚本与改写后的资源路径；
   - API 与 Raw 返回真实数据；
   - Archive zip 跟随跳转后可完整下载；
   - Release 附件 302 留在代理内并成功下载真实内容。

> [!TIP] 用命令行触发
> 已登录 GitHub CLI 的用户可以直接执行：
> ```bash
> gh workflow run smoke-test.yml --repo tanle-mtr/vercel-proxy -f base_url=https://tanle.cc.cd
> ```
