只需一个 GitHub 账号和一个免费的 Vercel 账号，无需安装任何 npm 依赖、无需配置环境变量，就能把代理和文档站一起跑起来。

## 一键部署（最快）

点击下面的部署按钮，Vercel 会自动把仓库克隆到你自己的 GitHub 账号下并创建项目：

[▲ Deploy to Vercel — 一键克隆并部署](https://vercel.com/new/clone?repository-url=https://github.com/tanle-mtr/vercel-proxy)

部署向导里保持默认设置即可：

| 配置项 | 选择 / 填写 |
|------|------|
| Framework Preset | `Other`（或留空） |
| Build Command | **留空**（不需要构建） |
| Output Directory | **留空** |
| Environment Variables | **全部留空**即可先跑通 |

第一次部署大约需要 30～60 秒，完成后 Vercel 会分配默认域名，同时你可以继续绑定自己的域名。

## 用 Vercel CLI 从本地部署

```bash
# 1. 克隆项目（无需 npm install，项目零依赖）
git clone https://github.com/tanle-mtr/vercel-proxy.git
cd vercel-proxy

# 2. 使用 Vercel CLI 直接发布到生产环境
npx vercel --prod
```

首次执行会引导登录并询问项目名，一路回车使用默认选项即可。

## 部署完成后怎么用

把 `https://你的域名` 替换成你自己的部署域名，访问下面这些地址：

| 想做什么 | 直接访问 / 执行 |
|------|------|
| 打开统一门户首页 | `https://你的域名/`（含交互工作台和全部文档入口） |
| 浏览仓库与代码文件 | `https://你的域名/github.com/tanle-mtr/vercel-proxy` |
| 快捷短链打开仓库 | `https://你的域名/go/tanle-mtr/vercel-proxy` |
| 下载仓库 zip 包 | `https://你的域名/github.com/tanle-mtr/vercel-proxy/archive/refs/heads/main.zip` |
| 调用 GitHub API | `https://你的域名/api.github.com/repos/tanle-mtr/vercel-proxy` |

### 下载第一个文件试试

```bash
# 下载仓库源码压缩包（自动跟随跳转到 codeload 代理）
curl -L "https://你的域名/github.com/tanle-mtr/vercel-proxy/archive/refs/heads/main.zip" -o repo.zip

# aria2c 16 线程下载 Release 附件
aria2c -x 16 -s 16 -k 1M -c "https://你的域名/github.com/cli/cli/releases/download/v2.108.0/gh_2.108.0_checksums.txt"
```

## 验证部署是否一切正常

运行下面四条命令，预期结果都应当成立：

```bash
# 1. 首页返回静态 HTML 200
curl -I "https://你的域名/"

# 2. 仓库页返回 HTML，且已包含 /github.githubassets.com 改写后的脚本引用
curl -s "https://你的域名/github.com/tanle-mtr/vercel-proxy" | grep "/github.githubassets.com/assets/"

# 3. API 返回仓库 JSON
curl -s "https://你的域名/api.github.com/repos/tanle-mtr/vercel-proxy" | head -n 5

# 4. Archive 302 跳转到代理内的 /codeload.github.com 前缀（不跳出代理）
curl -sI "https://你的域名/github.com/tanle-mtr/vercel-proxy/archive/refs/heads/main.zip" | grep -i location
```

> [!TIP] 文档页打不开时的本地网络提醒
> 部分用户本机的 WattToolkit / Steam++、DNS 污染或运营商 SNI 限制会影响 `*.vercel.app` 或特定域名的访问。**判断站点是否故障，请不要只在本机测**，用手机流量或仓库自带的海外冒烟测试工作流（见[故障排查](troubleshooting.html#smoke-test)）交叉验证。

## 下一步建议

1. [绑定自定义域名](custom-domain.html)——比默认 `*.vercel.app` 更好记、在受限网络里往往也更稳定。
2. [开启访问保护](security.html#token-auth)——如果不想让自己的免费带宽被陌生人刷掉，给代理加上 `PROXY_TOKEN`。
3. 阅读 [使用指南](usage.html) 了解所有支持的域名前缀与链接拼法。
