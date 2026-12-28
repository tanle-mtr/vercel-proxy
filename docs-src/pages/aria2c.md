`aria2c` 能把一个大文件拆成多个分段并发拉取，在单连接速度受限的网络下往往能快数倍到十几倍。本代理在转发下载时专门保留了多线程所需的条件。

## 为什么它能支持 aria2c 多线程

多线程下载器依赖三个前提，本代理都满足：

1. **服务端支持 Range**：上游返回 `Accept-Ranges: bytes`，且能响应 `Range: bytes=...` 返回 `206 Partial Content`。代理**原样透传 `Range` 请求头和 `206` 状态码、`Content-Range` 响应头**。
2. **字节长度准确**：代理向上游强制发送 `Accept-Encoding: identity`（不启用 gzip/br 压缩），因此 `Content-Length` 就是真实字节数，分段计算不会错位。
3. **跳转不离开代理**：`github.com` → `codeload` 或 `release-assets` 的 302 被改写为代理相对路径，16 个连接都会继续走你的代理域名。

> [!WARNING] codeload 压缩包与 Range 的特例
> GitHub 的 `codeload`（即时打包 zip/tar.gz）在部分情况下是动态流式生成、不支持分段的；而 Release 附件（对象存储）通常支持完整的 Range 分段。如果某个 Archive 链接跑不满 16 线程，这是上游打包方式决定的，属正常现象。

## 各平台安装

| 平台 | 安装命令 |
|------|------|
| Windows（winget） | `winget install aria2.aria2` |
| Windows（Scoop） | `scoop install aria2` |
| macOS | `brew install aria2` |
| Ubuntu / Debian | `sudo apt-get install aria2` |
| Arch Linux | `sudo pacman -S aria2` |

安装后执行 `aria2c --version` 确认可用（Windows 安装后重开终端让 PATH 生效）。

## 推荐命令参数

```bash
aria2c \
  -x 16 \
  -s 16 \
  -k 1M \
  -c \
  --file-allocation=none \
  --max-tries=10 \
  --retry-wait=3 \
  -o my-repo.zip \
  "https://你的域名/github.com/owner/repo/releases/download/v1.0.0/app-linux-amd64.tar.gz"
```

| 参数 | 含义 | 推荐值说明 |
|------|------|------|
| `-x 16` | 单个服务器最大连接数（最大有效值 16） | 16 |
| `-s 16` | 文件分片数 | 16（大文件可改 32） |
| `-k 1M` | 最小分片大小 | `1M`，避免分片过小频繁发起请求 |
| `-c` | **断点续传** | 强烈推荐，中断后重跑同命令即可接着下 |
| `--file-allocation=none` | 不预先填充空文件 | 省去大文件预分配等待 |
| `-o 文件名` | 指定输出文件名 | 建议显式指定，避免从带查询串的 URL 推导出乱名 |

## 写入配置文件省去长参数

创建 `~/.aria2/aria2.conf`（Windows 可放在 `%USERPROFILE%\.aria2\aria2.conf`）：

```ini
# 并发与连接
max-concurrent-downloads=3
max-connection-per-server=16
split=16
min-split-size=1M

# 断点续传与磁盘
continue=true
file-allocation=none

# 超时与重试
connect-timeout=15
timeout=30
max-tries=10
retry-wait=3
```

之后直接 `aria2c "URL"` 即可自动套用以上配置。

## 代理开启认证时的写法

如果站点配置了 `PROXY_TOKEN`：

```bash
# 方式 A：通过请求头（推荐）
aria2c --header="X-Proxy-Token: 你的令牌" -x 16 -s 16 -c "https://你的域名/github.com/..."

# 方式 B：直接把 token 放在 URL 查询参数里（非浏览器请求代理不会跳转，直接验证通过）
aria2c -x 16 -s 16 -c "https://你的域名/github.com/...?token=你的令牌"
```

> [!TIP] 提示文件找不到 / 下载到 HTML
> 如果你下载后得到一个只有几 KB 的文本文件，用编辑器打开看看：如果内容是导航页 HTML，说明 URL 路径不对（比如漏了域名前缀或把 `.../releases` 列表页当成了附件地址）；如果是 `{"error":"Unauthorized..."}`，则是开启了令牌认证但没提供正确的 Token。
