所有代理请求都遵循同一个极简模式：**在目标 URL 的域名前加上你的代理域名作为路径前缀**。

```text
https://你的域名/  +  github.com/owner/repo
https://你的域名/  +  raw.githubusercontent.com/owner/repo/main/README.md
https://你的域名/  +  api.github.com/repos/owner/repo
```

## 在线代理工作台

下面的工作台可以直接生成你要的地址或命令。你可以修改「域名」框切换到任意代理节点（留空默认使用当前站点域名），也可以填入 `PROXY_TOKEN` 让工具自动拼上认证信息。

{{WORKBENCH}}

## 支持的域名前缀 {#prefixes}

路径首段必须与下表域名完全对应（后接 `/` 或直接结束），只有这 13 个主机在白名单内：

| URL 路径前缀 | 对应上游 | 典型用途 |
|------|------|------|
| `/github.com/...` | `https://github.com/...` | 仓库主页、目录树、代码文件、Release 页、Archive 跳转 |
| `/api.github.com/...` | `https://api.github.com/...` | REST API 请求，返回原始 JSON |
| `/raw.githubusercontent.com/...` | `https://raw.githubusercontent.com/...` | README、配置、脚本等 Raw 文件直链 |
| `/codeload.github.com/...` | `https://codeload.github.com/...` | `zip` / `tar.gz` 源码包下载（通常由 Archive 302 自动跳来） |
| `/objects.githubusercontent.com/...` | `https://objects.githubusercontent.com/...` | GitHub 对象存储内容 |
| `/release-assets.githubusercontent.com/...` | `https://release-assets.githubusercontent.com/...` | Release 附件的真实存储跳转（**Release 加速的关键**） |
| `/avatars.githubusercontent.com/...` | `https://avatars.githubusercontent.com/...` | 用户与组织头像 |
| `/camo.githubusercontent.com/...` | `https://camo.githubusercontent.com/...` | README 图片缓存（Camo 代理图） |
| `/user-images.githubusercontent.com/...` | `https://user-images.githubusercontent.com/...` | Issue / README 用户上传图片 |
| `/private-user-images.githubusercontent.com/...` | `https://private-user-images.githubusercontent.com/...` | 私有仓库用户上传图片 |
| `/github.githubassets.com/...` | `https://github.githubassets.com/...` | 页面 CSS / JS / 字体 / 图标静态资源 |
| `/gist.github.com/...` | `https://gist.github.com/...` | Gist 页面浏览 |
| `/gist.githubusercontent.com/...` | `https://gist.githubusercontent.com/...` | Gist 的 Raw 代码文件 |

## 常用链接速查

### 仓库与代码文件

```text
# 仓库主页
https://你的域名/github.com/owner/repo

# 目录页
https://你的域名/github.com/owner/repo/tree/main/src

# 代码文件详情页
https://你的域名/github.com/owner/repo/blob/main/README.md
```

### 快捷跳转 `/go/`

不想记域名前缀时可以用 `/go/` 短路径，代理会返回 **302** 跳转到 `/github.com/...`：

```text
https://你的域名/go/owner/repo
https://你的域名/go/owner/repo/issues
```

相比旧式 iframe 嵌套包装页，302 跳转更干净：不会被 `X-Frame-Options` 拦截，也不会产生跨域 iframe 脚本问题。

### Archive 源码压缩包

```text
# main 分支 zip
https://你的域名/github.com/owner/repo/archive/refs/heads/main.zip

# 指定 tag
https://你的域名/github.com/owner/repo/archive/refs/tags/v1.0.0.tar.gz

# 直接请求 codeload（更快少一跳）
https://你的域名/codeload.github.com/owner/repo/zip/refs/heads/main
```

### Gist

```text
https://你的域名/gist.github.com/用户名/代码片段ID
https://你的域名/gist.githubusercontent.com/用户名/代码片段ID/raw/文件名
```

## 未匹配路径与查询串

- **非白名单路径**：如果访问 `/example.com/...` 或 `/foo/bar` 这类首段不在白名单里、且不存在同名静态文件的路径，函数会返回一个**内置的 HTML 导航页**（HTTP 200，带输入框），而不是报错。看到导航页通常说明 URL 少写了 `/github.com` 前缀。
- **查询参数原样转发**：除代理自身的 `token` 参数会在转发前剥离外，其余 query string（如 `?raw=true`、分支搜索参数、分页参数）都会原样传给 GitHub。
- **页面内跳转保持前缀**：经过代理返回的 HTML 中，站内链接和静态资源已被改写为 `/github.com/...` 等代理相对路径；页面运行时的动态请求也会由注入脚本自动接管。

## 浏览体验边界

| 场景 | 支持程度 |
|------|------|
| 仓库主页、README、目录切换、代码文件代码行与行号、分支文件树 | 支持良好 |
| Release 页面浏览与附件下载、Archive 下载、Raw 下载 | 支持良好 |
| 未登录状态下公开 API 查询 | 支持（受共享 IP 限流约束，建议带自己的 Token） |
| 登录个人 GitHub 账号、提 Issue / PR、修改设置、Star/Fork 写入 | 不建议（依赖 GitHub 域名下的会话 Cookie 与 CSRF 流程） |
| Copilot、Codespaces 等云端交互 | 不支持 |

重度网页协作请直接访问 `github.com`；本代理最擅长的是**浏览代码与拿取文件**。
