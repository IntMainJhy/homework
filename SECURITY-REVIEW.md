# 岗位作业交接核对助手 · 安全评估报告

| 项目 | 内容 |
| --- | --- |
| 评估日期 | 2026 年 12 月 17 日（北京时间） |
| 评估版本 | 应用 `1.2.0`，源码提交 [`d541061`](https://github.com/IntMainJhy/homework/tree/d541061d90f52a0844e8c59717cd73b240e72e5d) |
| 检查范围 | 依赖供应链、演示会话、角色权限、访客与归档隔离、数据校验、复核日志、部署配置和公网入口 |
| 证据来源 | 代码走查、本地自动测试、npm 公告库、线上入口只读核验 |

**结论**　锁定的生产 npm 依赖在评估时未匹配已知漏洞公告。角色权限、数据隔离和复核追溯通过现有测试。公网入口返回了预期的访问状态。评估覆盖合成数据教学演示，操作系统补丁、服务器模块清单、备份恢复和正式生产鉴权需独立验收。

## 验证结果

| 检查项 | 结果 | 证据 |
| --- | --- | --- |
| 依赖与许可证 | `npm audit --omit=dev` 检查 1 个第三方运行依赖，报告 0 条公告。CycloneDX 通过官方 Schema 校验，发布包 SHA-512 与锁文件、SBOM 一致，包内许可为 ISC | [SBOM](SBOM.md) · [npm audit 范围说明](https://docs.npmjs.com/cli/v11/commands/npm-audit/) |
| 会话管理 | HTTPS 角色 Cookie 使用 `Secure`、`HttpOnly`、`SameSite=Strict`。测试覆盖无会话访问、错误凭证、切换角色、退出及服务重启后重新登录 | [服务端集成测试](作业2/src/server.test.mjs) · [会话实现](作业2/src/demo-auth.mjs) |
| 角色授权 | 会话和业务路径由服务端校验。经办可生成草稿，复核可保存意见，审计可查阅和导出，另可运行规则评估。测试确认无会话拒绝、越权写入拒绝、账号切换后的旧请求拒绝 | [服务端集成测试](作业2/src/server.test.mjs) · [路由与权限实现](作业2/src/server.mjs) |
| 数据隔离 | 测试覆盖不同访客、角色台账与归档的草稿隔离，以及跨交接包查询约束。Nginx 设置上游工作区标识并保护归档入口 | [服务端集成测试](作业2/src/server.test.mjs) · [Nginx 配置](作业3/deploy/nginx-handover.conf) |
| 请求与浏览器边界 | 配置将请求体限制在 16 KiB。测试覆盖来源校验、未知字段和私有文件访问约束。线上登录页返回 CSP、`X-Content-Type-Options: nosniff` 和 `Cache-Control: no-store` | [配置](作业2/src/config.yaml) · [服务端集成测试](作业2/src/server.test.mjs) |
| 日志完整性 | 意见以追加事件保存，绑定草稿和来源摘要。测试覆盖重启后读取、重复请求去重、并发版本冲突及损坏日志拒绝。两类冒烟检查均确认原始合成来源未改写 | [复核测试](作业2/src/review.test.mjs) · [复核冒烟脚本](作业2/src/review-smoke.mjs) |
| 可选模型 | 默认部署使用确定性规则。模型单元测试覆盖禁用、限时回退、数据最小化和输出校验 | [模型测试](作业2/src/model.test.mjs) · [部署说明](作业3/deploy/README.md) |

### 公网入口抽查

通过 HTTPS 发出普通读取请求，证书验证通过。以下状态不含登录凭证。

| 入口 | HTTP 状态 | 结果 |
| --- | --- | --- |
| `/handover/workbench/login` | `200` | 登录页可达 |
| `/handover/workbench/team/` | `303` | 团队工作台要求登录 |
| `/handover/workbench/team/api/draft-index` | `401` | 草稿索引要求会话 |
| `/handover/archive/` | `401` | 归档入口要求凭证 |
| `/handover/demo/` | `200` | 公开演示可达 |

## 剩余风险与处理优先级

| 时点 | 风险 | 有正式业务需求时的处理 |
| --- | --- | --- |
| 接入真实数据前 | 角色账号是公开教学账号。共享台账里的角色名只能追溯到演示角色 | 接入企业身份服务，采用个人账号，按岗位和数据范围授权 |
| 需要独立审计前 | 本地哈希链验证日志一致性，日志和校验依据同在应用环境 | 定期将可信链头和日志归档至独立存储，并验证备份和恢复流程 |
| 对外扩大使用前 | 访客与团队日志设有容量上限，复核日志在达到上限后拒绝继续追加 | 配置入口限流、容量告警和归档流程 |
| 软件发布时 | 工作流使用 Actions 主版本标签。应用 SBOM 仅列 npm 依赖，主机组件补丁级状态待核验。仓库级再许可待权利人确认 | 将生产发布的 Actions 固定到审核过的提交，核对主机清单和补丁，确认适用的源码与素材许可 |

## 复核命令

在仓库根目录运行。运行库依赖的版本和许可见 [软件物料清单](SBOM.md)。

```sh
npm --prefix 作业2/src ci --ignore-scripts --no-audit --no-fund
npm --prefix 作业2/src audit --omit=dev --json
npm --prefix 作业2/src test
npm --prefix 作业2/src run verify
npm --prefix 作业2/src run verify:review
```

本次使用 Node.js `v24.18.0`、npm `11.16.0`。自动测试 **68/68**、HTTP 冒烟 **19/19**、复核冒烟 **12/12** 通过。依赖公告以评估当天的 npm 数据为准。
