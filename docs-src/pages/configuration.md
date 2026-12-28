本页对照当前代码（v1.2.x）说明所有可调配置项。所有核心逻辑集中在 **`api/proxy.js`** 一个文件中，零第三方依赖。

## 域名白名单：HOSTS 单一数据源 {#hosts}

文件顶部的 `HOSTS` 数组是唯一需要维护的域名清单：

```javascript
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
```

修改这一个数组后，下面五处会自动同步，不再存在多处列表不一致的问题：

1. 请求路径前缀匹配（如 `/github.com/...` 是否允许转发）
2. 上游 301/302/303/307/308 重定向目标域名白名单校验
3. HTML 中绝对 URL、协议相对 URL、根相对属性与 `srcset` 的改写
4. 客户端注入脚本里 `fetch` / XHR / 链接点击的域名映射表
5. 非仓库路径识别之外的默认前缀逻辑

> [!WARNING] 重定向采用精确域名匹配
> `isAllowedHost` 使用 `HOSTS` 精确匹配，而不再使用旧版 `endsWith('.' + d)` 的子域名通配。例如把 `github.com` 加进去后，只有 `github.com` 本身能作为 302 跳转目标，任意 `xxx.github.com` 不会自动获得信任。

## 环境变量总览 {#env-vars}

所有环境变量都是**可选的**，不配置时开箱即用：

| 变量名 | 默认值 | 作用与规则 |
|------|------|------|
| `PROXY_TOKEN` | 未设置 | 非空时要求所有进入 `api/proxy.js` 的请求通过令牌验证，否则返回 `401` JSON。支持 `?token=`、`X-Proxy-Token` 头、`proxy_token` Cookie、匹配的 Bearer。详见[令牌认证](security.html#token-auth)。 |
| `ALLOWED_IPS` | 未设置 | 逗号分隔的允许 IP 列表（自动 trim 空格）。非空时客户端 IP 不在列表内返回 `403`。详见[IP 白名单](security.html#ip-whitelist)。 |
| `GITHUB_TOKEN` | 未设置 | 对发往 `api.github.com`、`raw.githubusercontent.com`、`codeload.github.com` 的请求，若客户端未自带 `authorization` 头，自动注入 `Bearer <GITHUB_TOKEN>`。 |

> [!IMPORTANT] 作用域差异
> `PROXY_TOKEN` 和 `ALLOWED_IPS` 是在 `api/proxy.js` 内部检查的，因此只保护**经过函数的动态请求与代理路径**。根路径 `/`（`index.html`）、`/docs/` 下的 HTML、`/assets/` 下的静态资源由 Vercel 边缘直接返回，不经过函数，**仍然公开可访问**。如需连文档也一并保护，请使用 Vercel 项目自带的 Deployment Protection（见[安全配置](security.html#full-site)）。

## vercel.json 参数

| 字段 | 值 | 说明 |
|------|------|------|
| `rewrites` | `/(.*)` → `/api/proxy` | 非静态文件请求统一进入代理函数；Vercel 保证静态文件优先匹配 |
| `functions."api/proxy.js".maxDuration` | `60` | 函数最长运行秒数（受 Vercel 套餐硬上限约束） |
| `functions."api/proxy.js".memory` | `1024` | 函数内存 MB（Vercel 默认 1024MB 档位） |

## 请求头处理规则

转发到上游 GitHub 前，`api/proxy.js` 会对请求头做如下清洗：

| 处理 | 涉及请求头 |
|------|------|
| **剔除（不发给上游）** | `Host`、`Connection`、`Content-Length`、`Transfer-Encoding`、`Upgrade`、`Keep-Alive`、`Proxy-*`、`TE`、`Trailer`、`CF-Connecting-IP` 等 CF 头、`X-Forwarded-*`、`X-Real-IP`、`Forwarded`、`X-Proxy-Token`、全部 `X-Vercel-*` 内部头 |
| **Cookie 特殊处理** | 剥离 `proxy_token` Cookie 防止令牌泄露给 GitHub，其余 Cookie 原样转发 |
| **强制改写** | `Origin: https://<目标域名>`、`Referer: https://<目标域名>/`、`Accept-Encoding: identity` |
| **默认值补充** | 未提供 `User-Agent` 时补一个现代 Chrome UA |
| **原样保留** | `Authorization`（客户端自带 GitHub PAT 时直接透传给 GitHub）、`Range` 等 |

## 响应处理规则

### 重定向（301 / 302 / 303 / 307 / 308）

- 以当前请求的上游 URL 为基准解析 `Location`，因此**相对路径跳转也能正确处理**（旧版直接 `new URL(loc)` 遇到相对路径会解析失败）。
- 如果解析后的域名在 `HOSTS` 中 → `Location` 改写为 `/<域名>/<路径>?<查询>`。
- 如果跳转到白名单外的主机 → 返回完整的上游绝对地址（交由客户端自行访问）。
- 上游 `Set-Cookie` 若存在，剥离 `Domain=` 属性后保留。

### 非 HTML 响应（流式透传）

- 直接流式转发上游字节，不做文本替换，保留 `Content-Length`、`Content-Range`、`Content-Disposition`。
- 移除上游 CSP、`X-Frame-Options`、`Strict-Transport-Security`、`Clear-Site-Data` 和旧 CORS 头，统一加上 `Access-Control-Allow-Origin: *` 与 `Access-Control-Expose-Headers: *`。

### HTML 响应（页面改写与 SPA 注入）

对 `text/html`、`application/xhtml+xml`、`text/fragment+html` 类型（且非 HEAD/204/304）：

1. 把白名单域名的 `https://host`、`http://host`（含 JSON 里转义的 `https:\/\/host`）与协议相对 `//host/` 改为 `/<host>`。
2. 改写 HTML 属性中未带前缀的根相对路径（`href`、`src`、`action`、`data-url`、`data-href` 与 `srcset`），自动补上当前上游域名前缀。
3. 对 `github.com` 上的仓库页面（排除 `/topics`、`/features` 等非仓库一级路径）注入右下角下载按钮；分支依次从 `/tree/分支` → `data-default-branch` → `"defaultBranch":"..."` → 页面路径 → `main` 中推断。
4. 在 `<head>` 标签**最紧跟着的位置**注入客户端接管脚本（早于 GitHub 自己的模块脚本执行），并移除响应中的 `Content-Length`（因为 HTML 长度已改变）。

### 客户端接管脚本覆盖范围

- `window.fetch`：支持字符串、`URL` 实例、`Request` 实例（重建 `new Request(新URL, 原Request)` 保留方法与请求头）。
- `XMLHttpRequest.prototype.open`、`window.open`、`form.submit`（捕获阶段提交事件）。
- `history.pushState` / `history.replaceState`：改写第三个 URL 参数，使 SPA 软导航后地址栏仍是 `/github.com/...`，**刷新后仍命中代理**。
- 捕获阶段的 `<a>` 点击改写，以及 `MutationObserver` 对新增节点的 `img` / `source` / `a` 链接属性修正。
- 禁止页面注册 Service Worker，避免 GitHub 的 SW 抢占代理域名作用域。
