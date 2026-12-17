# 生产岗位培训与工序交接

余江昊（f25011539）｜《开源创新思维》综合项目

岗位作业交接核对助手将四份合成交接包放在同一队列中，覆盖版本冲突、缺项和未结异常。工作台支持查看来源、记录人工意见、搜索复核历史和导出。每份交接包的草稿与意见独立保存。可选的本地模型用于排列复核动作。

## 评审与交付入口

| 材料 | 入口 |
| --- | --- |
| 综合项目报告、架构和评审整改 | [综合项目报告](作业3/综合项目报告.md) |
| 12 月 3 日七项标准复核 | [逐项复核与剩余扣分风险](作业3/12月3日评审复核.md) |
| 课程 1210 模板测试报告（待本人复核签字） | [自测报告](作业3/测试报告_f25011539_余江昊/自测报告_f25011539_余江昊.docx) · [互测报告（何炎峰项目）](作业3/测试报告_f25011539_余江昊/互测报告_f25011539_余江昊_何炎峰.docx) |
| 测试工具使用、可复现证据和原作业一 | [测试工具使用报告](作业3/测试工具使用报告.md) · [Ninka 许可证扫描报告](f25011539-余江昊-作业1.docx) |
| 成本、报价和回本测算 | [报价与 ROI 测算](作业3/报价与ROI测算.md) · [练 1 与练 2 工作簿](作业2/练1与练2-成本拆解及人天单价.xlsx) |
| 业务资料、调研和项目一页纸 | [作业二](作业2/README.md) · [项目一页纸](作业2/项目一页纸.xlsx) |
| 人工复核方案、接口与历史验收 | [作业三](作业3/README.md) |
| 变更与问题跟踪 | [整改 Issue #1](https://github.com/IntMainJhy/homework/issues/1) · [交付 PR #2](https://github.com/IntMainJhy/homework/pull/2) |

## 运行和验证

- [服务器公开演示](https://intmainjhy.cn/handover/demo/)可直接核对并下载浏览器复核记录。
- [服务器复核工作台](https://intmainjhy.cn/handover/workbench/)免登录。首页按交接包显示检查项登记数、需关注事项及最新草稿，可从台账直接核对，并在同一浏览器的七天会话内查看和导出复核记录。[部署与验证说明](作业3/deploy/README.md)
- [角色登录](https://intmainjhy.cn/handover/workbench/login)可选择演示账号并自动填入密码。经办直接进入核对表单。复核首页列出所有待办，先提交的草稿排在前面。审计首页可按交接包、草稿编号或批次查询，按复核状态筛选并逐条导出 JSON。三个角色共用合成台账，访客和历史归档各自独立。

使用 Node.js 22 或 24，唯一必装运行依赖为锁定的 `yaml@2.9.1`。

```sh
npm --prefix 作业2/src ci --ignore-scripts --no-audit --no-fund
npm --prefix 作业2/src start
```

打开 [本地工作台](http://127.0.0.1:4180/)，选择场景、运行核对，再进入「记录人工复核意见」选择并确认意见。通过 [综合项目报告的模型运行步骤](作业3/综合项目报告.md#复现本地模型)可启用模型建议并运行真实推理验证。

```sh
npm --prefix 作业2/src test
node 作业2/src/verify.mjs 作业2/work-evidence/review-dec03
```

[GitHub Pages 公开演示](https://intmainjhy.github.io/homework/)也可核对合成样本及下载浏览器复核记录。服务器由 Nginx 转发到回环工作台，工作台内的课堂演示身份可切换以验证操作范围。可选模型仍可按本机指南启动。真实企业数据、正式业务鉴权、外部通知、审批和设备动作均在交付范围外。

[安全评估报告（Markdown）](SECURITY-REVIEW.md) · [安全评估报告（Word）](SECURITY-REVIEW.docx) · [软件物料清单（SBOM）](SBOM.md) · [软件成分分析（SCA）](SCA.md) · [OpenSSF Scorecard](OPENSSF-SCORECARD.md) · [第三方来源与许可说明](THIRD_PARTY_NOTICES.md)
