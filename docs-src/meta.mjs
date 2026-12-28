export const SITE = {
  name: 'GitHub Proxy',
  version: '1.2.1',
  repoUrl: 'https://github.com/tanle-mtr/vercel-proxy',
  siteUrl: 'https://tanle.cc.cd/',
  licenseName: 'MITNC-1.1',
  description: '基于 Vercel Functions 的零依赖 GitHub 反向代理与文档站：仓库文件详情浏览、Release / Raw / Archive 下载加速与 API 代理。'
};

// 文档页顺序即“上一篇 / 下一篇”顺序；文件名保持原有 docs/<file>，外部链接不破
export const PAGES = [
  { slug: 'quick-start', file: 'quick-start.html', title: '快速开始', short: '快速开始', group: 'start', desc: '5 分钟把 GitHub 下载与浏览代理部署到你的 Vercel，跑通第一个仓库与下载链接。', tags: ['入门', '5 分钟'], hot: true },
  { slug: 'deployment', file: 'deployment.html', title: '部署指南', short: '部署指南', group: 'start', desc: '网页导入、Vercel CLI、Git 自动同步部署与函数运行参数说明。', tags: ['Vercel', '自动部署'] },

  { slug: 'usage', file: 'usage.html', title: '使用指南与 URL 格式', short: '使用指南', group: 'usage', desc: '路由规则、全部支持的 URL 格式，以及随贴随用的代理链接生成工作台。', tags: ['URL 格式', '交互工作台'], hot: true },
  { slug: 'download', file: 'download.html', title: '文件下载指南', short: '文件下载', group: 'usage', desc: 'Release、Archive 与 Raw 文件在 curl、wget、PowerShell、Python 中的下载姿势。', tags: ['Release', 'curl / Python'] },
  { slug: 'aria2c', file: 'aria2c.html', title: 'aria2c 多线程加速', short: 'aria2c 加速', group: 'usage', desc: '为什么本代理适合多线程下载，以及 aria2c 参数与配置文件的最佳实践。', tags: ['16 线程', '断点续传'], hot: true },

  { slug: 'configuration', file: 'configuration.html', title: '配置说明', short: '配置说明', group: 'config', desc: 'HOSTS 单一数据源、环境变量、vercel.json 与请求/响应头处理规则详解。', tags: ['环境变量', 'HOSTS'], hot: true },
  { slug: 'add-new-site', file: 'add-new-site.html', title: '扩展白名单', short: '扩展白名单', group: 'config', desc: '通过修改单一 HOSTS 数组安全地接入更多域名，以及精确匹配的安全边界。', tags: ['自定义域名', '白名单'] },
  { slug: 'custom-domain', file: 'custom-domain.html', title: '绑定自定义域名', short: '自定义域名', group: 'config', desc: '在 Vercel 绑定自己的域名，并处理好 Cloudflare CDN 与访问保护的配合。', tags: ['DNS', 'Cloudflare'] },

  { slug: 'security', file: 'security.html', title: '安全与访问控制', short: '安全配置', group: 'secure', desc: 'PROXY_TOKEN 令牌认证、ALLOWED_IPS IP 白名单、GITHUB_TOKEN 权限收敛与全站保护。', tags: ['PROXY_TOKEN', 'IP 白名单'], hot: true },
  { slug: 'limits', file: 'limits.html', title: '平台限制与配额', short: '平台限制', group: 'secure', desc: 'Vercel Functions 与 GitHub API 的速率、请求体、超时和带宽边界。', tags: ['配额', '速率限制'] },

  { slug: 'faq', file: 'faq.html', title: '常见问题（FAQ）', short: '常见问题', group: 'help', desc: '文件详情、本机网络干扰、私有仓库、git clone、令牌登录等高频问题解答。', tags: ['答疑', '网络科普'], hot: true },
  { slug: 'troubleshooting', file: 'troubleshooting.html', title: '故障排查', short: '故障排查', group: 'help', desc: '状态码速查、诊断脚本、认证失效与浏览器缓存问题的定位步骤。', tags: ['排错', '诊断脚本'] },

  { slug: 'changelog', file: 'changelog.html', title: '更新日志', short: '更新日志', group: 'other', desc: '版本演进记录：从初始发布到 v1.2.1 文档站全新重做。', tags: ['Release Notes'] },
  { slug: 'license', file: 'license.html', title: '许可证说明（MITNC-1.1）', short: '许可证', group: 'other', desc: 'MIT + No Capture License 的权利边界、与 MIT 的区别和常见误区。', tags: ['MITNC-1.1', 'No Capture'] }
];

export const GROUPS = [
  { id: 'start', index: '01', label: '开始使用' },
  { id: 'usage', index: '02', label: '使用与下载' },
  { id: 'config', index: '03', label: '配置与域名' },
  { id: 'secure', index: '04', label: '安全与配额' },
  { id: 'help', index: '05', label: '帮助与排错' },
  { id: 'other', index: '06', label: '其他' }
];
