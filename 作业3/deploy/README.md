# 服务器部署与维护

| 入口 | 功能 |
| --- | --- |
| [公开演示](https://intmainjhy.cn/handover/) | 浏览器执行合成规则、人工复核与 JSON 下载 |
| [复核工作台](https://intmainjhy.cn/handover/workbench/) | HTTPS 登录后运行规则、保存意见、查询历史与导出 |

Ubuntu 使用既有 Nginx 与 HTTPS 证书。Node.js 22 由 `handover.service` 启动，只监听 `127.0.0.1:4180`。Nginx 对工作台及 API 使用独立访问凭证，口令哈希配置保存在服务器。应用接受配置的 HTTPS 来源，保持回环 Host 校验。复核日志位于 systemd 管理的 `/var/lib/handover/var/review-events.jsonl`，部署切换期间沿用同一数据目录。

多交接包版本沿用主包的原日志，其他交接包按编号写入独立的 `review-events-HND-DEMO-*.jsonl`。工作台与公开版共用规则和视觉组件。服务器运行确定性规则。可选推理可按[模型运行说明](../综合项目报告.md#复现本地模型)自行启用。

## 发布操作

1. 在 `/srv/handover/releases/<版本>` 中按仓库路径展开 `作业2/src` 和 `作业3/demo`，建立 `app -> 作业2/src`。在 `app` 下运行 `npm ci --ignore-scripts --no-audit --no-fund`、`npm test`、`npm run verify` 和 `npm run verify:review`，再用 `node build-demo.mjs ../../public` 生成公开演示。
2. 上传后将发布根目录设为 `0755`，确认服务用户可进入 `app` 并读取文件，Nginx 用户可读取 `public`。记录 `current` 的旧目标，通过同级临时软链接原子切换并重启 `handover.service`。
3. 将 [Nginx 路由](nginx-handover.conf) 作为 HTTPS 虚拟主机内的专用 include。通过 `nginx -t` 后再 reload。
4. 验证公开演示、未登录工作台的 401、登录后的核对和意见保存、服务重启后的草稿恢复。回滚时将 `current` 切回记录的旧版本并重启服务。复核日志的备份与归档单独管理。

## 2026 年 12 月 10 日验收

首次服务器部署版本为 `22b5698`，服务已启用开机启动。黑白工作台版本为 `9fc5a56`，63 项自动测试、19 项 HTTP 冒烟检查和 12 项复核检查通过。公网确认四份交接包可用，无凭证访问工作台 API 返回 401。已有主包意见保留，新包验证跨包隔离和重复提交去重。重启后读取新旧意见并校验各自日志链。390 像素宽的公开版通过核对、人工复核及导出检查。
