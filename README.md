# 生产岗位培训与工序交接

余江昊（f25011539）｜《开源创新思维》综合项目

岗位作业交接核对助手使用合成数据检查培训版本、必查项、接收人和未结异常。系统保留规则判断、来源快照和人工复核意见。可选的本地模型只排列复核动作，由人工确认并记录意见。

## 评审与交付入口

| 材料 | 入口 |
| --- | --- |
| 综合项目报告、架构和评审整改 | [综合项目报告](作业3/综合项目报告.md) |
| 12 月 3 日七项标准复核 | [逐项复核与剩余扣分风险](作业3/12月3日评审复核.md) |
| 测试工具使用、可复现证据和原作业一 | [测试工具使用报告](作业3/测试工具使用报告.md) · [Ninka 许可证扫描报告](f25011539-余江昊-作业1.docx) |
| 成本、报价和回本测算 | [报价与 ROI 测算](作业3/报价与ROI测算.md) · [练 1 与练 2 工作簿](作业2/练1与练2-成本拆解及人天单价.xlsx) |
| 业务资料、调研和项目一页纸 | [作业二](作业2/README.md) · [项目一页纸](作业2/项目一页纸.xlsx) |
| 人工复核方案、接口与历史验收 | [作业三](作业3/README.md) |
| 变更与问题跟踪 | [整改 Issue #1](https://github.com/IntMainJhy/homework/issues/1) · [交付 PR #2](https://github.com/IntMainJhy/homework/pull/2) |

## 运行和验证

- [服务器公开演示](https://intmainjhy.cn/handover/)可直接核对并下载浏览器复核记录。
- [服务器复核工作台](https://intmainjhy.cn/handover/workbench/)需登录，复核记录由服务器持久保存。[部署与验证说明](作业3/deploy/README.md)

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

[GitHub Pages 公开演示](https://intmainjhy.github.io/homework/)也可核对合成样本及下载浏览器复核记录。服务器由 Nginx 转发到回环工作台，登录后的课堂演示身份可切换以验证操作范围。可选模型仍可按本机指南启动。真实企业数据、正式业务鉴权、外部通知、审批和设备动作均在交付范围外。

[第三方来源与许可说明](THIRD_PARTY_NOTICES.md)
