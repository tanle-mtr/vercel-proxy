这里汇总了用户最常问到的真实场景问题。如果没找到答案，可搭配[故障排查](troubleshooting.html)一起定位。

## 反代的仓库文件详情、文件树和代码行现在能打开吗？ {#file-view}

**可以。** v1.2.0 起已修复了导致文件详情加载不出来的核心 bug。

此前的问题出在两个叠加因素：

1. 旧代码读取响应头 `respHeaders['Content-Type']`（大写），而运行时返回的键名是小写 `content-type`，导致 HTML 链接改写、下载按钮和前端接管脚本**从未被执行**。
2. GitHub 现代代码页是单页应用（React SPA），点击目录和文件时会通过 `fetch`（含 `Request` 对象）和 `history.pushState` 请求 `/owner/repo/...` 根相对路径。如果不改写这些请求，它们会打到代理域名的根上，返回导航页 HTML 而不是数据。

现在的版本做了完整的 HTML 改写，并在 `<head>` 最前面接管了 `fetch`（字符串、`URL`、`Request`）、XHR、`history.pushState/replaceState` 和链接点击。经真实浏览器无头测试验证：

- 仓库主页 README 与文件列表正常渲染；
- 点击文件夹（如 `api`）后地址栏变为 `/github.com/owner/repo/tree/main/api`，目录内文件正常出现；
- 点击代码文件后代码行、行号、大小与行数元信息正常显示；
- 点击 `README.md` 能正常显示 Markdown 渲染预览。

## 为什么本机打不开 tanle.cc.cd 或 vercel.app，别人说能打开？ {#local-network}

这通常是**你本机或本地运营商网络的问题，而不是站点宕机**。按下面顺序排查：

### 1. WattToolkit（Steam++）本地加速拦截

如果你电脑上开着 WattToolkit / Steam++ 并启用了 GitHub 加速：

- 它可能会把 `github.com` 等域名写进系统 `hosts` 指向 `127.0.0.1`，并把 `*.vercel.app` 指向 `127.0.0.1`（本机回环），结果返回 `421 Misdirected Request`（响应头里能看到 `Server: WattToolkit`）。
- 它的本地 HTTPS 反代（MITM）还可能往 GitHub HTML 里注入 `/WattToolkit_Inject/*.js` 脚本。如果你自己访问未代理的 GitHub，这些脚本有时还能被它接管；但在代理页面里加载到异常的第三方脚本，可能干扰代码视图显示。

**建议**：在 WattToolkit 里关闭对你代理域名的加速/hosts 接管，或者在浏览器**无痕窗口**中测试你的代理域名，不要把代理页面再交给本机加速器二次中转。

### 2. DNS 污染或链路 SNI 干扰

部分网络对 `vercel.app` 有 DNS 指向本地（127.0.0.1）或丢包，个别链路在 TLS 握手阶段针对特定 SNI 直接重置 TCP 连接。

验证方法很简单：

- **换手机流量（4G/5G）**打开 `https://你的域名/`，能开就说明是宽带/本地软件问题。
- 使用仓库自带的海外冒烟测试工作流（[点这里看怎么用](troubleshooting.html#smoke-test)），从美国服务器访问你的域名。

## 能代理私有仓库吗？ {#private-repo}

分场景：

- **下载私有仓库源码 zip / 附件 / Raw 文件 / 调私有仓库 API**：**支持**。在请求头里带 `Authorization: Bearer <你的GitHub Token>`（代理会原样透传给 GitHub，且不会被环境变量 `GITHUB_TOKEN` 覆盖），或者部署者配置了 `GITHUB_TOKEN`。
- **用浏览器像正常 GitHub 一样登录账号、看私有仓库网页**：**不建议，也不保证**。因为 GitHub 登录会话 Cookie 绑定在 `github.com` 域名下，通过前缀代理中转登录存在 CSRF、跨域 Cookie 与跳转链问题。私有仓库请用 `curl`、API 或命令行工具带 Token 下载。

示例（使用 `api.github.com` 的 zipball 接口下载私有仓库分支，最稳定）：

```bash
curl -L -H "Authorization: Bearer ghp_你的令牌" \
  -H "Accept: application/vnd.github+json" \
  "https://你的域名/api.github.com/repos/OWNER/REPO/zipball/main" -o private-repo.zip
```

> [!CAUTION] 给私有仓库配置公共代理时的安全红线
> 如果你在公共可访问的 Vercel 代理上配置了带私有仓库权限的 `GITHUB_TOKEN` 环境变量，**务必同时开启 `PROXY_TOKEN` 或限制 Vercel Deployment Protection**！否则任何人都能通过你的代理使用你的 Token 下载私有仓库，造成严重泄露。

## 能通过代理 git clone 或 git push 吗？ {#git-clone}

- **`git clone`（拉取小中型公开仓库）**：可以试。格式为：

  ```bash
  git clone https://你的域名/github.com/owner/repo.git
  ```

  Git 的 smart HTTP 请求（`info/refs`、`git-upload-pack`）返回的不是 HTML，会走流式透传通道。但**超过几十 MB 的大仓库**可能撞上函数执行时间或带宽瓶颈而中断。

- **`git push`（推送）**：**不建议**。Vercel 对函数请求体有 **约 4.5MB** 的硬上限，而且推送鉴权、LFS 大文件等链路复杂，容易失败。推送代码请直连 GitHub 或使用其他大容量专线方式。
- **Git LFS 与 submodule**：`.gitmodules` 里写的 `https://github.com/...` 绝对地址在 clone 时仍会让子模块直连 GitHub 原站，不会自动改写成代理地址。

## API 返回 403 是不是代理坏了？ {#api-403}

大概率不是代理坏了，而是 **GitHub API 未认证限流**：

- 不带 Token 的 GitHub REST API 每个来源 IP 每小时只有 **60 次**额度。
- 你的请求是从 Vercel 函数出口 IP 发出的，**所有访问你这个代理的用户共享这些出口 IP 的配额**。被别人用掉后，剩余额度就变成 `0`，GitHub 返回 `403`（消息含 `API rate limit exceeded`）。
- **解决办法**：调用 `/api.github.com` 时带上你自己的 GitHub Token（`-H "Authorization: Bearer ghp_..."`），或者让部署者配置 `GITHUB_TOKEN` 环境变量。详见[平台限制](limits.html)。

## 支持 Gist 和图片加速吗？

支持。白名单里已经包含 `gist.github.com`、`gist.githubusercontent.com`、`camo.githubusercontent.com`、`avatars.githubusercontent.com`、`user-images.githubusercontent.com` 等。

浏览仓库页面时，HTML 里的头像和图片链接会被改写为代理路径；前端动态加载出来的图片也会由页面内的 `MutationObserver` 自动改写 `src`，因此即使本机直连 GitHub 图床很慢，经过代理的图片通常也能加载出来。

## 支持 WebSocket 吗？

不支持。代理只转发标准 HTTP 请求，未处理协议升级（`Upgrade` 头会被移除）。GitHub 的文件浏览、下载、REST API 都不依赖 WebSocket。

## 如何查看我的 Vercel 用量和函数日志？

1. **用量**：Vercel Dashboard → 选择团队/个人空间 → **Usage** 标签页，可以查看带宽、函数调用次数与执行时长消耗曲线。
2. **日志**：进入项目 → **Deployments** → 点对应部署 → **Functions** / **Logs**，搜索 `Proxy Error` 可以看到上游请求失败的具体报错信息（如超时）。
