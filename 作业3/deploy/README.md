# 服务器部署与维护

| 入口 | 功能 |
| --- | --- |
| [公开演示](https://intmainjhy.cn/handover/) | 浏览器执行合成规则、人工复核与 JSON 下载 |
| [复核工作台](https://intmainjhy.cn/handover/workbench/) | HTTPS 登录后运行规则、保存意见、查询历史与导出 |

Ubuntu 使用既有 Nginx 与 HTTPS 证书。Node.js 22 由 `handover.service` 启动，只监听 `127.0.0.1:4180`。Nginx 对工作台及 API 使用独立访问凭证，口令哈希配置保存在服务器。应用接受配置的 HTTPS 来源，保持回环 Host 校验。复核日志位于 systemd 管理的 `/var/lib/handover/var/review-events.jsonl`，部署切换期间沿用同一数据目录。

服务器使用确定性规则核对。可选推理可按[模型运行说明](../综合项目报告.md#复现本地模型)在能单独承担模型负载的环境启用。账号用于课程工作台访问，操作者身份和复核数据属于合成演练。

## 发布操作

1. 在 `/srv/handover/releases/<版本>` 中展开 `app`（作业二源码）和 `demo`（作业三演示）。在 `app` 下运行 `npm ci --ignore-scripts --no-audit --no-fund`、`npm test` 和两条 HTTP 冒烟命令。由 `build-demo.mjs` 生成 `public`，并把演示源目录放在构建脚本要求的仓库相对路径中。
2. 记录 `current` 的旧目标。将新发布目录通过临时同级软链接原子切到 `current`，重启 `handover.service`。systemd 停止过程中等待已有 HTTP 请求完成。
3. 将 [Nginx 路由](nginx-handover.conf) 作为 HTTPS 虚拟主机内的专用 include。通过 `nginx -t` 后再 reload。
4. 验证公开演示、未登录工作台的 401、登录后的核对和意见保存、服务重启后的草稿恢复。回滚时将 `current` 切回记录的旧版本并重启服务。复核日志的备份与归档单独管理。
