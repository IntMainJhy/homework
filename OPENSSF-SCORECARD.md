# OpenSSF Scorecard 仓库评分

**3.9/10**。本次使用 OpenSSF Scorecard `v5.7.0` 在 GitHub Actions 中扫描公开仓库 `IntMainJhy/homework` 的默认分支。扫描基准为 [`96f894b`](https://github.com/IntMainJhy/homework/tree/96f894bdd33a33a8241b29b9580b5271ae6a986f)，时间为 2026 年 12 月 17 日 13:38（北京时间）。工具按风险权重计算总分。本次 18 项中 16 项有分，2 项以 `-1` 标记为未评分。[GitHub 运行记录](https://github.com/IntMainJhy/homework/actions/runs/49985247050) · [工具原始 JSON](security-evidence/openssf-scorecard.json) · [Scorecard 检查项定义](https://github.com/ossf/scorecard/blob/v5.7.0/docs/checks.md)

| 检查项 | 得分 | 本次扫描结果 |
| --- | ---: | --- |
| Binary-Artifacts | 10 | 未识别出该规则检查的二进制制品 |
| Branch-Protection | 0 | 未发现开发或发布分支启用保护 |
| CI-Tests | 10 | 纳入检查的 1 个已合并 PR 通过 CI 检查 |
| CII-Best-Practices | 0 | 未检测到参与 OpenSSF 最佳实践徽章计划 |
| Code-Review | 0 | 26 组受评变更中，0 组满足工具的批准条件 |
| Contributors | 0 | 未识别出参与贡献的公司或组织 |
| Dangerous-Workflow | 10 | 未检测到规则覆盖的危险工作流模式 |
| Dependency-Update-Tool | 0 | 未识别出依赖更新工具 |
| Fuzzing | 0 | 未检测到模糊测试 |
| License | 0 | 未检测到仓库许可证文件 |
| Maintained | 0 | 工具判定仓库创建未满 90 天 |
| Packaging | 未评分 | 未检测到工具认可的软件包发布工作流 |
| Pinned-Dependencies | 2 | npm 安装步骤符合相关固定版本检查，GitHub Actions 引用未固定到提交哈希 |
| SAST | 0 | 未识别出覆盖受评提交的静态分析 |
| Security-Policy | 0 | 未检测到项目安全报告政策文件 |
| Signed-Releases | 未评分 | 未发现 GitHub Release |
| Token-Permissions | 10 | 工作流令牌符合最小权限规则 |
| Vulnerabilities | 10 | 该检查未检索到已知漏洞记录 |

优先处理分支保护、合并评审和 Actions 固定提交。把依赖更新、静态分析和安全问题报告渠道纳入发布流程。仓库许可证仍以权利人确认为准。[安全评估报告](SECURITY-REVIEW.md)

复跑命令。远程扫描需要 GitHub 只读令牌或 GitHub Actions 提供的工作流令牌。

```sh
scorecard --repo=github.com/IntMainJhy/homework --show-details --format=json
```
