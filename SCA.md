# 岗位作业交接核对助手软件成分分析（SCA）

| 项目 | 结果 |
| --- | --- |
| 扫描日期 | 2026 年 12 月 17 日（北京时间） |
| 源码基准 | [`96f894b`](https://github.com/IntMainJhy/homework/tree/96f894bdd33a33a8241b29b9580b5271ae6a986f)，应用版本 `1.2.0` |
| 扫描范围 | [npm 锁文件](作业2/src/package-lock.json)中的全部第三方生产依赖。1 个直接依赖，0 个传递依赖 |
| 组件 | `yaml@2.9.1`，`pkg:npm/yaml@2.9.1`，ISC。发布包哈希见 [SBOM](SBOM.md) |
| npm audit 11.16.0 | 检查 1 个第三方依赖，匹配 0 条已知安全公告。[原始 JSON](security-evidence/npm-audit.json) |
| OSV-Scanner 2.8.0 | 检查 1 个第三方依赖，匹配 0 条已知漏洞记录。[JSON 证据](security-evidence/osv-scanner.json) |

两款工具独立读取依赖或其安装树，并查询各自的安全公告数据。两次扫描的组件与 CycloneDX 清单一致。结果反映扫描当时公告库的覆盖范围。服务器的操作系统、Node.js 二进制、Nginx、GitHub Actions 的内部依赖和可选模型权重在此清单之外。ISC 许可仅适用于该 npm 组件，项目自身的再许可状态见来源说明。[第三方来源与许可说明](THIRD_PARTY_NOTICES.md)

## 复现

在仓库根目录执行。OSV-Scanner 证据中的源路径已改为仓库相对路径，结果字段保持原样。

```sh
npm --prefix 作业2/src ci --ignore-scripts --no-audit --no-fund
npm --prefix 作业2/src audit --omit=dev --json
osv-scanner scan source --lockfile 作业2/src/package-lock.json \
  --all-packages --all-vulns --data-source=native --format json
```

[npm audit 官方文档](https://docs.npmjs.com/cli/v11/commands/npm-audit/) · [OSV-Scanner 源码依赖扫描文档](https://google.github.io/osv-scanner/usage/scan-source/)
