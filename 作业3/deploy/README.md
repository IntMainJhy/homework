# 服务器部署与维护

| 入口 | 功能 |
| --- | --- |
| [公开演示](https://intmainjhy.cn/handover/demo/) | 浏览器执行合成规则、人工复核与 JSON 下载 |
| [复核工作台](https://intmainjhy.cn/handover/workbench/) | 免登录核对、保存意见、查询本浏览器的历史与导出 |
| [角色登录](https://intmainjhy.cn/handover/workbench/login) | 选取演示账号后进入团队台账，可切换角色或退出 |
| [原共享工作台](https://intmainjhy.cn/handover/archive/) | 沿用原凭证查看共享复核记录 |

Ubuntu 使用既有 Nginx 与 HTTPS 证书。Node.js 22 由 `handover.service` 启动，只监听 `127.0.0.1:4180`。主入口 `/handover/` 直接进入免登录工作台。Nginx 将访客与原共享工作台转发到各自的作用域，并覆盖客户端传入的作用域请求头。原凭证仅用于共享区。应用接受配置的 HTTPS 来源，保持回环 Host 校验。原共享复核日志位于 systemd 管理的 `/var/lib/handover/var/review-events.jsonl`，部署切换期间沿用同一数据目录。

访客以 HTTPS HttpOnly Cookie 识别，七天从首次访问计。记录位于 `/var/lib/handover/guests/`，清除 Cookie 后浏览器将取得新的工作区。服务重启后有效会话可继续读取已保存的记录。

### 角色演示

| 角色 | 账号 | 演示密码 | 登录后首页 |
| --- | --- | --- | --- |
| 现场经办 | `shift.demo` | `ShiftDemo26` | 核对工作台，直接运行核对并生成草稿 |
| 质量复核 | `quality.demo` | `ReviewDemo26` | 复核待办，跨交接包按提交先后处理草稿并保存具名意见 |
| 审计查看 | `audit.demo` | `AuditDemo26` | 记录查询，按编号、名称、批次和复核状态检索，可逐条导出追溯 JSON |

台账对所有使用演示账号的访客共享，仅填写合成资料。首次访问时会生成一份版本冲突草稿，可直接试用复核或审计。服务器校验每次业务操作的角色权限。团队日志保存在 `/var/lib/handover/role-demo/`。角色会话有效期为八小时，切换账号、退出或服务重启后原会话失效，重新登录即可查看已保存的台账。

多交接包版本沿用主包的原日志，其他交接包按编号写入独立的 `review-events-HND-DEMO-*.jsonl`。工作台与公开版共用规则和视觉组件。服务器运行确定性规则。可选推理可按[模型运行说明](../综合项目报告.md#复现本地模型)自行启用。

## 发布操作

1. 在 `/srv/handover/releases/<版本>` 中按仓库路径展开 `作业2/src` 和 `作业3/demo`，建立 `app -> 作业2/src`。在 `app` 下运行 `npm ci --ignore-scripts --no-audit --no-fund`、`npm test`、`npm run verify` 和 `npm run verify:review`，再用 `node build-demo.mjs ../../public` 生成公开演示。
2. 上传后将发布根目录设为 `0755`，确认服务用户可进入 `app` 并读取文件，Nginx 用户可读取 `public`。记录 `current` 的旧目标，通过同级临时软链接原子切换并重启 `handover.service`。
3. 将 [Nginx 路由](nginx-handover.conf) 作为 HTTPS 虚拟主机内的专用 include。通过 `nginx -t` 后再 reload。
4. 验证免登录核对与保存、两个浏览器间的隔离、共享区的登录保护以及服务重启后的草稿恢复。回滚时先恢复原 Nginx 路由，再将 `current` 切回记录的旧版本并重启服务。复核日志的备份与归档单独管理。

## 2026 年 12 月 10 日验收

首次服务器部署版本为 `22b5698`，服务已启用开机启动。黑白工作台版本为 `9fc5a56`，63 项自动测试、19 项 HTTP 冒烟检查和 12 项复核检查通过。公网确认四份交接包可用，无凭证访问工作台 API 返回 401。已有主包意见保留，新包验证跨包隔离和重复提交去重。重启后读取新旧意见并校验各自日志链。390 像素宽的公开版通过核对、人工复核及导出检查。
