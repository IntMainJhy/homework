# 岗位作业交接核对助手安全评估报告

应用版本 1.2.0，评估日期 2026 年 12 月 17 日（北京时间）

**系统安全综合评分为 78/100。** 评分覆盖公开教学演示。现有证据支持三角色权限、不同工作区数据隔离和复核日志追溯。公开演示账号、服务器补丁状态以及日志备份恢复是用于正式业务前的主要差距。**OpenSSF Scorecard 的仓库供应链评分为 3.9/10。**

评估基于源码提交 [96f894b](https://github.com/IntMainJhy/homework/tree/96f894bdd33a33a8241b29b9580b5271ae6a986f)。方法包括源码与配置走查、本地回归测试、npm 与 OSV 依赖扫描、OpenSSF 仓库扫描以及公网入口只读核验。公网检查覆盖访问状态和证书验证。服务器主机补丁、备份恢复、可选模型二进制及压力测试留待独立验证。

## 系统安全评分

采用本次报告自定义的百分制。五项各 20 分，按已验证的控制给分。每项扣分对应可核对的差距，汇总为 78 分。

| 维度 | 得分 | 验证证据与扣分依据 |
| --- | --- | --- |
| 身份与授权 | 14/20 | 服务端校验三角色、Cookie 和会话失效。公开共享角色账号缺少个人身份绑定和人员级责任追溯，扣 6 分。 |
| 数据隔离与输入 | 18/20 | 访客、角色台账、归档隔离，服务端限制请求体及字段。合成数据边界已验证，真实数据的分类与脱敏控制缺少验证，扣 2 分。 |
| 复核审计 | 17/20 | 已验证哈希链、并发版本检查、重复提交去重及重启后读取。缺独立可信链头和异地备份恢复证据，扣 3 分。 |
| 部署与可用性 | 14/20 | HTTPS 与归档入口状态符合预期，部署配置含回环监听和进程隔离。主机补丁清单未核验扣 3 分，限流及容量告警未验收扣 3 分。 |
| 依赖与交付 | 15/20 | 锁文件、SBOM、双工具 SCA 与现有 CI 验证一致。工作流使用可变主版本标签扣 2 分，缺自动依赖更新和仓库可识别的 SAST 流程扣 3 分。 |

## OpenSSF Scorecard 仓库评分

官方 CLI v5.7.0 在 GitHub Actions 中检查了默认分支，共 18 项，16 项计分、2 项未评分。该分数反映仓库维护与供应链实践。系统安全评分采用前述应用评估口径。[逐项评分](OPENSSF-SCORECARD.md) · [原始 JSON](security-evidence/openssf-scorecard.json) · [GitHub 运行记录](https://github.com/IntMainJhy/homework/actions/runs/49985247050)

| 影响较大的检查 | 得分 | 判定依据 |
| --- | --- | --- |
| Branch-Protection | 0/10 | 未启用分支保护 |
| Code-Review | 0/10 | 26 组受评变更中，0 组满足工具的批准条件 |
| Pinned-Dependencies | 2/10 | GitHub Actions 使用可变标签 |
| SAST 与 Security-Policy | 各 0/10 | 未识别出静态分析覆盖及安全报告政策 |

## 检查证据

| 检查项 | 结果与可复核证据 |
| --- | --- |
| 软件物料清单 | CycloneDX 1.5，覆盖 1 个直接 npm 依赖，0 个传递依赖。核对了发布包哈希和 ISC 许可。[SBOM 说明](SBOM.md) · [机器可读 JSON](sbom.cdx.json) |
| 软件成分分析 | npm audit 与 OSV-Scanner 均扫描 `yaml@2.9.1`，各匹配 0 条已知漏洞公告。结果以扫描当天的数据为准。[SCA 分析](SCA.md) |
| 服务端会话与角色 | HTTPS 角色 Cookie 含 `Secure`、`HttpOnly`、`SameSite=Strict`。测试覆盖无会话、错误凭证、切换角色、退出、重启及越权写入拒绝。[服务端集成测试](作业2/src/server.test.mjs) |
| 隔离与输入 | 测试覆盖交接包和工作区隔离、来源校验、字段校验以及私有文件边界。应用限制请求体为 16 KiB。[运行配置](作业2/src/config.yaml) · [部署配置](作业3/deploy/nginx-handover.conf) |
| 复核与完整性 | 测试覆盖持久化、重复提交、并发冲突和坏日志拒绝。冒烟检查确认原始合成资料未改写。[复核测试](作业2/src/review.test.mjs) |
| 自动验证 | 68/68 项 Node.js 测试、19/19 项 HTTP 冒烟检查、12/12 项复核冒烟检查通过。本地复测使用 Node.js v24.18.0、npm 11.16.0。[验证工作流](.github/workflows/verify.yml) |

### 公网入口

以下为未携带凭证的 HTTPS 读取结果，TLS 证书验证成功。

| 入口 | 状态码 | 判定 |
| --- | --- | --- |
| `/handover/workbench/login` | 200 | 登录页可达 |
| `/handover/workbench/team/` | 303 | 引导登录 |
| `/handover/workbench/team/api/draft-index` | 401 | 草稿索引需要会话 |
| `/handover/archive/` | 401 | 归档入口需要凭证 |
| `/handover/demo/` | 200 | 公开演示可达 |

## 整改顺序

| 优先级 | 差距 | 处理方式 |
| --- | --- | --- |
| 正式接入前 | 共享教学账号只能追溯到角色。服务器补丁和日志恢复尚未验收。 | 对接个人身份，实施岗位授权，核验主机包版本，完成日志备份与恢复演练。 |
| 发布流程 | Actions 依赖使用主版本标签，仓库缺自动依赖更新和可识别的 SAST。 | 固定审核过的提交 SHA，配置依赖更新和静态分析，设定合并时的必过检查。 |
| 仓库治理 | GitHub 公共 API 返回主分支 `protected: false`。仓库级再许可待确认。 | 启用主分支保护，明确安全问题报告渠道。由权利人确认许可后再添加仓库许可证。[来源与许可说明](THIRD_PARTY_NOTICES.md) |

## 复核命令

```sh
npm --prefix 作业2/src test
npm --prefix 作业2/src run verify
npm --prefix 作业2/src run verify:review
npm --prefix 作业2/src audit --omit=dev --json
```

评分依据与工具说明见 [OpenSSF Scorecard 检查项](https://github.com/ossf/scorecard/blob/v5.7.0/docs/checks.md)和 [SCA 扫描步骤](SCA.md)。
