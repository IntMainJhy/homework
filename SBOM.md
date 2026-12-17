# 岗位作业交接核对助手 · 软件物料清单（SBOM）

| 项目 | 值 |
| --- | --- |
| 应用 | `fde-fsg-production-handover-agent-demo` |
| 应用版本 | `1.2.0` |
| 清点日期 | 2026 年 12 月 17 日（北京时间） |
| 源码基准 | [`96f894b`](https://github.com/IntMainJhy/homework/tree/96f894bdd33a33a8241b29b9580b5271ae6a986f) |
| 机器可读清单 | [CycloneDX 1.5 JSON](sbom.cdx.json) |
| 生成依据 | [应用清单](作业2/src/package.json) · [npm 锁文件](作业2/src/package-lock.json) · [部署说明](作业3/deploy/README.md) |

## 应用依赖

| 组件 | 版本 | 关系 | 许可证 | 来源及用途 |
| --- | --- | --- | --- | --- |
| 岗位作业交接核对助手 | `1.2.0` | 主应用 | 仓库级再许可待权利人确认 | 交接核对、人工复核和审计导出。[第三方来源与许可说明](THIRD_PARTY_NOTICES.md) |
| `yaml` | `2.9.1` | 直接运行依赖，必需 | `ISC` | 解析服务端 YAML 配置。PURL 为 `pkg:npm/yaml@2.9.1`。[npm 发布包](https://registry.npmjs.org/yaml/-/yaml-2.9.1.tgz) |

锁文件共有 **1 个第三方直接依赖、0 个传递依赖、0 个 npm 开发依赖**。公开演示构建时读取 YAML，生成的静态页面使用浏览器原生 JavaScript 与构建产出的合成样本。

`yaml@2.9.1` 发布包 SHA-512（十六进制）如下，已与锁文件及 CycloneDX 记录逐字节比对。

```text
dcdc4df3eefc39dcdb4fb0bf5a31acc9f3c0b4968ddc5343b16c6fed8ee6703b13fe83a6816f01a72410145067bd91378fd63649dcf550b14b7b32fb11bdb217
```

## 运行环境与可选组件

下列版本来自项目配置、部署说明和既有测试记录。CycloneDX 文件的覆盖范围为应用及其 npm 锁定依赖。

| 组件 | 版本或版本来源 | 使用范围及许可 |
| --- | --- | --- |
| Node.js | 应用要求 `>=22`，CI 验证 `22`、`24`，部署文档记录 `22` | 运行服务器和构建脚本。Node.js 自有代码采用 MIT，随附库见上游许可文件。[Node.js LICENSE](https://raw.githubusercontent.com/nodejs/node/v22.x/LICENSE) |
| Ubuntu、systemd、Nginx | 部署文档记录组件，具体包版本未锁定 | 分别用于服务器操作系统、进程管理和 HTTPS 反向代理。[部署说明](作业3/deploy/README.md) |
| llama.cpp / `llama-server` | 本地实测 build `12359`（`b1b770d90`） | 可选推理服务，单独安装，MIT。[上游许可](https://github.com/ggml-org/llama.cpp/blob/b1b770d90/LICENSE) |
| Qwen2.5-0.5B-Instruct GGUF | `Q4_K_M`，模型仓库修订 `9217f5db79a29953eb74d5343926648285ec7e67` | 可选推理权重，单独下载，`Apache-2.0`。[模型发布页](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/tree/9217f5db79a29953eb74d5343926648285ec7e67) |

本地实测记录的权重 SHA-256 为 `74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db`。[测试工具使用报告](作业3/测试工具使用报告.md)

## 构建与发布组件

| 使用环节 | GitHub Actions 配置引用 |
| --- | --- |
| 源码检出与 Node.js 配置 | `actions/checkout@v4`、`actions/setup-node@v4` |
| 静态演示发布 | `actions/configure-pages@v5`、`actions/upload-pages-artifact@v3`、`actions/deploy-pages@v4` |

这些是工作流声明的主版本标签。[自动验证工作流](.github/workflows/verify.yml) · [Pages 发布工作流](.github/workflows/pages.yml)

## 重新生成

在仓库根目录运行以下命令，根据当前锁文件生成应用 SBOM。

```sh
npm --prefix 作业2/src sbom --package-lock-only --sbom-format=cyclonedx --sbom-type=application > sbom.cdx.json
```

当前交付文件由 npm 11.16.0 生成，补录了应用名称、中文描述和源码提交链接。JSON 已通过官方 Schema 校验。[CycloneDX 1.5 Schema](https://cyclonedx.org/schema/bom-1.5.schema.json) · [npm sbom 命令说明](https://docs.npmjs.com/cli/v11/commands/npm-sbom/)
