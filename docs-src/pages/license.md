本项目自 2026-12-28 起采用 **MIT + No Capture License（MITNC-1.1）**。

- SPDX 标识：`LicenseRef-MITNC-1.1`
- 仓库内全文：[LICENSE](https://github.com/tanle-mtr/vercel-proxy/blob/main/LICENSE)
- 许可证官方仓库：[github.com/the-shop/mitnc](https://github.com/the-shop/mitnc)

> [!IMPORTANT] NC = No Capture，不是 NonCommercial
> 很多人看到许可证缩写里有 `NC` 会条件反射地以为是「禁止商用」（NonCommercial）。**MITNC-1.1 里的 NC 是 No Capture（反数据掠夺 / 反抓取垄断）**，不是禁止正常商业使用。它属于 **Source-Available（源码可见）许可证**，而不是 OSI 定义的开源许可证。

## 你能做什么

在遵守许可证条款（且不属于其中定义的 Excluded Party「被排除方」）的前提下，你获得了广泛的使用自由：

- **免费使用、复制与修改**：用于个人学习、日常工具链搭建、公司内部镜像加速。
- **正常商业场景的使用与分发**：例如把代理集成进自己的产品工作流、部署到自己的服务器自用或分发软件副本（许可证的 NC 限制针对特定数据捕获/排除对象，而非普通商业交易，具体以 LICENSE 原文定义为准）。
- **再授权与公开 fork**：可以把修改后的版本分享给别人，也可以 fork 后部署自己的节点。

## 你必须遵守什么

1. **保留版权与许可证全文**：在每一个副本或实质部分中，必须保留原始版权声明、完整的许可证文本（包括第 1 节与第 2 节）以及 SPDX 标识 `LicenseRef-MITNC-1.1`。
2. **不得移除权利管理信息**：在复制、抓取、摄入或分发过程中，不得删除或篡改作者链接到本许可证的版权管理信息（CMI）与归属标识。
3. **传递相同条款**：再分发或许可包含本软件实质部分或衍生内容的「Covered Artifact」时，仍须受本许可证约束。

## 为什么不能随意拿去做训练数据抓取？

MITNC-1.1 明确保留了文本与数据挖掘（Text and Data Mining，TDM）相关权利（包括欧盟 2019/790 指令第 4(3) 条及全球同等法规下的权利），并对「被排除方」的授权直接宣告无效。其设计初衷是**阻止未经授权的规模化数据抓取、模型训练原料掠夺与版权管理信息剥离**。

> [!NOTE] 普通开发者自用需要担心吗？
> 如果你只是把代码克隆下来部署一个自己的下载代理，或者修改 bug 后提 Pull Request，这与「数据掠夺 / No Capture」毫无关系，完全可以放心使用。若你代表大型平台希望将其用于数据抓取或模型训练数据集，请先阅读 `LICENSE` 全文或联系作者获取明确许可。

## 常见问题

### 可以商用吗？

可以。如开头所述，这里的 NC 不是 NonCommercial。例如公司内部部署、作为商业软件工程的构建加速基础设施等正常使用不受「非商业」限制。但仍需遵守：
- Vercel 平台自身的使用条款（例如 Hobby 免费套餐的定位与用量上限）；
- GitHub 的 Acceptable Use Policies（不要用代理分发恶意软件、盗版或侵权内容）；
- `LICENSE` 中对 Excluded Party 与 No Capture 的条款约束。

### 为什么 GitHub 仓库右侧显示的是 `Other` 而不是开源许可证名？

因为 GitHub 通过 `licensee` 自动匹配器识别标准开源许可证，而 **MITNC-1.1 是非 OSI 的 Source-Available 许可证**，不在它的标准开源列表中。GitHub 识别到非标准许可证时会统一显示 `Other`，这是**完全正常且预期中的现象**。

### 项目元数据是怎么标注许可证的？

为了准确对应 `LICENSE` 文件，本项目按以下规范标注：

```json
{
  "license": "SEE LICENSE IN LICENSE"
}
```

README 顶部徽章使用 `License: MITNC--1.1` 并链接到本仓库的 `LICENSE` 文件（不再链接到 `opensource.org/licenses/MIT`，因为本仓库当前已不采用纯 MIT 授权）。
