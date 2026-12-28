给自己部署的代理绑定一个独立域名，通常比默认的 `xxx.vercel.app` 更好记、更不容易受到本地网络对 `vercel.app` 的访问干扰。

## 为什么建议绑定自定义域名

1. **避开 `*.vercel.app` 的本地解析/路由干扰**：在部分网络环境下，本机加速器（如 WattToolkit）或 DNS 会把 `*.vercel.app` 指到本地回环地址，导致返回 `421 Misdirected Request` 或打不开；自定义域名通常不受影响。
2. **绕开 Vercel 登录墙（SSO）**：如果项目开启了 Vercel Deployment Protection（例如默认的“除自定义域名外均需登录”策略），未绑定的外部域名访问会被 302 跳到 `vercel.com/sso-api` 登录页；**绑定在 Vercel 项目 Domains 里的自定义域名默认免 SSO 访问**。
3. **短链接更干净**：`https://gh.你的域名/github.com/...` 比带随机后缀的部署域名分享起来友好得多。

## 在 Vercel 中添加域名

1. 打开 Vercel Dashboard，进入 `vercel-proxy` 项目。
2. 点击顶部 **Settings → Domains**。
3. 输入完整子域名，例如 `gh.example.com` 或 `proxy.example.com`，点击 **Add**。
4. Vercel 会自动检测 DNS 状态，并在验证通过后自动签发并续期 **Let's Encrypt HTTPS 证书**（无需手动上传证书）。

> [!NOTE] 不需要把整个域名的 NS 交给 Vercel
> 很多教程让你把域名的 NameServer 改成 `ns1.vercel-dns.com`，那会把整个主域名的解析权都托管给 Vercel。**只对子域名加一条 CNAME 记录就可以了**，原主域名的其他网站、邮箱记录完全不受影响。

## 方式 A：普通 DNS 商添加 CNAME（推荐）

在你的域名服务商（阿里云 DNS、腾讯云 DNSPod、Cloudflare 等）的解析管理里加一条记录：

| 记录类型 | 主机记录 / Name | 记录值 / Value | TTL |
|------|------|------|------|
| `CNAME` | `gh`（代表 `gh.example.com`） | `cname.vercel-dns.com` | 600（默认即可） |

几分钟后在 Vercel Domains 页面看到绿色对勾 `Valid Configuration` 即代表生效。

## 方式 B：域名托管在 Cloudflare（重点注意云朵开关）

如果你的域名 NS 在 Cloudflare，建议按以下步骤配置，避免踩坑：

### 场景 1：最省心——灰云直连（DNS only）

1. 在 Cloudflare → DNS → Records 添加 `CNAME`，名称 `gh`，目标 `cname.vercel-dns.com`。
2. **将 Proxy status（橙色云朵）点击切换为灰色云朵（DNS only）**，保存。
3. 回 Vercel 添加该域名。

- 优点：DNS 直接指向 Vercel，证书由 Vercel 直接签发，链路短、问题少。
- 缺点：隐藏不了 Vercel 的节点 IP（但代理本身就公开部署在 Vercel 上，通常无所谓）。

### 场景 2：保持橙云（Cloudflare 代理加速）时要注意的两点

如果你希望经过 Cloudflare CDN（例如本仓库演示站 `tanle.cc.cd` 的模式）：

1. **SSL/TLS 模式必须设为 `Full` 或 `Full (strict)`**，不要设为 `Flexible`（否则 Cloudflare 到 Vercel 用 HTTP 回源，可能造成 HTTPS 无限 301 循环跳转）。推荐开启 `Always Use HTTPS`。
2. **确认自定义域名已添加进 Vercel 项目的 Domains 列表**：只有绑定在 Vercel 项目里的域名才不会被 Deployment Protection 的 `all_except_custom_domains` 策略拦截到 SSO 登录页。

## 根域名（Apex，如 `example.com`）绑定

根域名无法用 CNAME 标准记录指向外部（会与 SOA/NS 记录冲突），使用 **A 记录**指向 Vercel Anycast IP：

```text
类型：A
名称：@
值：76.76.21.21
```

对于子域名，始终优先使用 CNAME 而不是 A 记录，因为 CNAME 能自动跟随 Vercel 的 Anycast 调度。

## 验证配置是否生效

```bash
# 1. 检查 DNS 是否指向了 Vercel 或 Cloudflare
nslookup gh.example.com

# 2. 检查 HTTPS 证书与响应头（应返回 HTTP 200，无 sso-api 跳转）
curl -I "https://gh.example.com/"

# 3. 检查代理路径
curl -sI "https://gh.example.com/github.com/tanle-mtr/vercel-proxy" | head -n 5
```

> [!TIP] 不要把 `*.vercel.app` 当作唯一入口
> 在部分国内网络下 `*.vercel.app` 直连不稳定。把自定义域名作为主入口分享给朋友时，他们也无需配置任何 hosts 或代理工具。
