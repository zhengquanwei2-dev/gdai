# 编码内核来源与许可台账

核查日期：2026-12-03。所有上游包均作为 npm 依赖使用，未复制产品 UI，未改写包内源码。

| 项目/版本 | 上游来源 | 来源依据 | 采用能力 | 许可 |
|---|---|---|---|---|
| @cline/sdk 0.2.2 | https://github.com/cline/cline/tree/2a0f0485807a95c181bf8077da5689101f8b3cb1/sdk/packages/sdk | npm SLSA provenance 指向该提交；官方 npm 发布包 | 官方 SDK 入口 | Apache-2.0 |
| @cline/core 0.2.2 | 同仓库 sdk/packages/core | sdk 的固定依赖，完整 integrity 在 package-lock.json | 官方入口的重导出；未启用内建 ClineCore 主机/数据库 | Apache-2.0 |
| @cline/agents 0.2.2 | 同仓库 sdk/packages/agents | core 的固定依赖 | 实际 Agent 多轮工具执行、停止、snapshot/restore | Apache-2.0 |
| @cline/shared 0.2.2 | 同仓库 sdk/packages/shared | core 的固定依赖 | createTool、事件/消息/模型契约 | Apache-2.0 |
| @cline/llms 0.2.2 | 同仓库 sdk/packages/llms | core 的固定依赖 | 随 SDK 安装；本轮网关使用应用自有 AgentModel 适配 | Apache-2.0 |

SDK tarball：https://registry.npmjs.org/@cline/sdk/-/sdk-0.2.2.tgz

SDK integrity：`sha512-vrjoGLeMRkECdH/gHPlB2QQ1zFM/86s5pSITN7CoRvmdA448Wc7haANwiWddTjFXm1qjmtaCqlnzMvGtLrkbIQ==`

来源证明：https://registry.npmjs.org/-/npm/v1/attestations/@cline%2fsdk@0.2.2

官方接口参考：https://github.com/cline/cline/blob/2a0f0485807a95c181bf8077da5689101f8b3cb1/sdk/packages/agents/README.md

`LICENSES/` 保留五个 Cline 包随发布包提供的完整许可文件。`third-party-packages.json` 记录此次固定依赖树的包路径、版本、许可声明、下载地址和 integrity；发布时需把依赖自己的许可/NOTICE 一并保留。根站点关于页应链接本台账，归属不得删除。

自有迁移目标：`server/agent-adapter.mjs`、`server/providers.mjs`、本目录 `agent.mjs`/`worker.py`。已有 `integrations/coding/service.py` 增加可注入执行器和提交时源码哈希检查，继续复用旧路径验证、文件工具和草稿机制。

契约测试：`tests/cline-runtime.test.mjs`。真实模型验收位置见 README。未使用 OpenCode，不能把其列为已融合依赖。
