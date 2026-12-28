本页覆盖常见下载工具与脚本在本代理上的用法。核心原则只有一个：**让下载器自动跟随重定向（`-L`），并确保整条链路都走代理域名。**

## 为什么本代理的下载不会“跳出”加速

下载 GitHub 文件时其实有两类跳转：

1. **Archive 源码包**：`github.com/.../archive/...zip` → 302 跳转到 `codeload.github.com`。
2. **Release 附件**：`github.com/.../releases/download/...` → 302 跳转到 `release-assets.githubusercontent.com`（带临时签名参数）。

很多简易代理只改写第一类跳转，导致 Release 下载在 302 之后跳回未加速的 GitHub 存储域名。本代理把 `release-assets.githubusercontent.com` 也放进了白名单，所以代理返回的 `Location` 是这样的相对地址：

```text
Location: /release-assets.githubusercontent.com/github-production-release-asset/...?签名参数...
```

下载器只要跟随这个 `Location`，请求依然会回到**你的代理域名**完成后续下载。

> [!NOTE] 保留文件名与断点续传
> 代理对非 HTML 响应采用流式透传并保留上游 `Content-Length`、`Content-Disposition`、接收范围等响应头，因此下载器可以知道文件真实大小并保存原始文件名。

## curl（Windows / macOS / Linux 通用）

Windows 10/11 与主流 Linux/macOS 都自带 `curl`（Windows 上注意用 `curl.exe` 以避开 PowerShell 旧别名）。

```bash
# 下载 Archive（main 分支）
curl -L "https://你的域名/github.com/owner/repo/archive/refs/heads/main.zip" -o src.zip

# 下载指定 tag 的压缩包
curl -L "https://你的域名/github.com/owner/repo/archive/refs/tags/v1.2.0.tar.gz" -o v1.2.0.tar.gz

# 下载 Release 附件（自动跟随 release-assets 跳转）
curl -L "https://你的域名/github.com/cli/cli/releases/download/v2.108.0/gh_2.108.0_checksums.txt" -o checksums.txt

# 下载 Raw 单文件
curl -L "https://你的域名/raw.githubusercontent.com/owner/repo/main/config.yml" -o config.yml
```

常用参数：

| 参数 | 作用 |
|------|------|
| `-L` | **必须加**，自动跟随 302/301 跳转到压缩包或附件存储地址 |
| `-o 文件名` | 指定保存路径和文件名 |
| `-C -` | 断点续传（配合服务端 `Range` 支持） |
| `--retry 5 --retry-delay 2` | 网络抖动时自动重试 5 次 |

## aria2c

适合大文件或想跑满带宽的场景：

```bash
aria2c -x 16 -s 16 -k 1M -c --file-allocation=none \
  "https://你的域名/github.com/owner/repo/archive/refs/heads/main.zip"
```

更多参数解释与 `aria2.conf` 模板见 [aria2c 多线程加速](aria2c.html)。

## Wget

```bash
wget -O repo.zip "https://你的域名/github.com/owner/repo/archive/refs/heads/main.zip"

# 断点续传 + 限速 10MB/s
wget -c --limit-rate=10M -O repo.zip "https://你的域名/github.com/owner/repo/archive/refs/heads/main.zip"
```

## PowerShell

Windows PowerShell 推荐使用 `curl.exe`（上面的命令直接可用）。如果用内置 cmdlet，请关闭进度条显示以大幅提升下载速度（否则大文件极慢）：

```powershell
$ProgressPreference = 'SilentlyContinue'
Invoke-WebRequest -Uri "https://你的域名/github.com/owner/repo/archive/refs/heads/main.zip" -OutFile "repo.zip"
```

## Python（流式下载大文件）

不要把整个文件一次性读进内存，使用 `stream=True` 分块写入：

```python
import requests

url = "https://你的域名/github.com/owner/repo/archive/refs/heads/main.zip"
with requests.get(url, stream=True, timeout=60, allow_redirects=True) as r:
    r.raise_for_status()
    with open("repo.zip", "wb") as f:
        for chunk in r.iter_content(chunk_size=1024 * 256):
            if chunk:
                f.write(chunk)
print("下载完成")
```

## 开启了 PROXY_TOKEN 时怎么下载

命令行工具不会帮你完成浏览器的 Cookie 跳转流程，推荐直接带请求头（详见[令牌认证](security.html#token-auth)）：

```bash
curl -L -H "X-Proxy-Token: 你的令牌" "https://你的域名/github.com/owner/repo/archive/refs/heads/main.zip" -o repo.zip

aria2c --header="X-Proxy-Token: 你的令牌" -x 16 -s 16 "https://你的域名/github.com/owner/repo/archive/refs/heads/main.zip"
```

也可以把 `?token=你的令牌` 直接拼在 URL 后面（注意 shell 里要用双引号包住整个 URL，否则 `&` 会被当作后台执行符）。
