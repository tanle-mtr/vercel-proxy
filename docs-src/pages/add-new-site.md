默认只代理 GitHub 相关域名。如果你还想通过同一个函数加速 npm、PyPI 或其他开发资源的下载，只需要改一个地方。

## 只需修改 HOSTS 数组

打开 `api/proxy.js`，在顶部的 `HOSTS` 数组末尾加上目标主机的**精确域名**（不带 `https://`、不带尾部斜杠）：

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
  'private-user-images.githubusercontent.com',

  // 下面是新增示例（按需添加，用完后建议删掉）
  'registry.npmjs.org',
  'pypi.org',
  'files.pythonhosted.org'
];
```

保存后推送到 `main` 分支（或在 Vercel 点 Redeploy）即可生效：

```text
https://你的域名/registry.npmjs.org/express
https://你的域名/pypi.org/simple/requests/
```

## 为什么现在只改一处就够了

早期版本的代码把白名单在 `ALLOWED_PREFIXES`、`prefixes`、`replaceText()`、客户端 `fixScript` 里各写了一份，只改第一处会导致路由不认或 HTML 不改写。现在版本里所有这些逻辑都由同一个 `HOSTS` 数组在启动时生成（详见[配置说明](configuration.html#hosts)），自动保持一致。

## 匹配与安全规则

### 1. 路径匹配规则

假设添加了 `'registry.npmjs.org'`：

| 请求 URL 路径 | 是否命中代理 | 原因 |
|------|------|------|
| `/registry.npmjs.org` | 是 | 精确等于前缀，转发到上游 `/` |
| `/registry.npmjs.org/express` | 是 | 前缀后紧跟 `/` |
| `/registry.npmjs.orgfoo/bar` | 否 | 前缀后不是 `/`，不会误匹配字符串开头 |

### 2. 域名白名单采用精确匹配

`isAllowedHost(host)` 判断的是主机名是否严格在 `HOSTS` 集合中：

- `'example.com'` **不会**自动放行 `cdn.example.com` 或 `sub.example.com`。
- 如果上游 302 跳转到 `cdn.example.com` 而你希望该跳转也在代理内继续跟随，请把 `'cdn.example.com'` 也明确加进 `HOSTS`。

> [!CAUTION] 开放代理的法律与带宽风险
> 每加入一个非 GitHub 域名，你的 Vercel 函数就成了那个站点的公开出口：
> - 陌生人可能扫描并盗刷你的带宽配额（100GB/月级别，刷完当月就停）。
> - 不建议代理需要账号登录或存在合规争议的服务，例如 Docker Hub 认证层、网盘私有分享等。
> - **强烈建议在扩展非必要域名前开启 `PROXY_TOKEN`**（见[令牌认证](security.html#token-auth)）。

## 添加后如何验证

替换为你的域名后执行：

```bash
# 1. 直接访问包元数据接口，应返回 JSON 且 HTTP 200
curl -s -o /dev/null -w "%{http_code}\n" "https://你的域名/registry.npmjs.org/express"

# 2. 检查响应内容类型是 JSON 而不是被误改的 HTML
curl -sI "https://你的域名/registry.npmjs.org/express" | grep -i content-type

# 3. 验证未在白名单内的域名返回内置导航页（预期 HTTP 200 但内容是导航 HTML）
curl -s "https://你的域名/example.com/test" | head -n 3
```

## 移除不再需要的域名

从 `HOSTS` 数组中删掉对应行，推送并重新部署即可。移除后，之前分享的对应域名代理链接会自动回落到内置导航页（HTTP 200），不会引发 500 异常。
