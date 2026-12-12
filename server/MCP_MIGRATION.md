# 模枢 MCP v2 迁移记录

日期：2026-12-03。主站迁移至官方稳定包 `@modelcontextprotocol/client@2.4.0`、`@modelcontextprotocol/server@2.4.0`、`@modelcontextprotocol/core@2.4.0` 和 Node HTTP 适配器 `@modelcontextprotocol/node@2.1.2`；四者均声明 Apache-2.0。版本、tarball 和完整 integrity 已固定到根 `package-lock.json`。已移除根 `@modelcontextprotocol/sdk@1.32.2` 直接依赖；隔离安装的 Cline 内部依赖不与主站 SDK 对象混用。

来源：官方仓库 https://github.com/modelcontextprotocol/typescript-sdk ，官方 registry https://registry.npmjs.org/@modelcontextprotocol/client/2.4.0 。迁移参考 https://ts.sdk.modelcontextprotocol.io/v2/migration/upgrade-to-v2 。包内许可随 npm 依赖保留，未复制或修改上游源码。

实际迁移内容：

- 将原 providers 中的插件连接/选择/调用/编程桥接抽成 `server/mcp.mjs`，providers 保留原导出兼容。
- 使用拆分包入口与 stdio 子路径；`callTool` 改为 v2 的 `(params, options)`，取消旧的 schema 占位参数，确保信号和超时确实传入。
- 本地服务器通过 v2 `Server.setRequestHandler('tools/list'/'tools/call', handler)` 注册，并采用 `serveStdio` 入口；Node HTTP 测试使用 `NodeStreamableHTTPServerTransport`。
- 手动分页通过 v2 `client.request({method:'tools/list',params}, options)` 读取单页，保留重复页检查、4096 工具上限，并补充 64 页上限。没有误把 v2 自动聚合 `listTools()` 当作单页接口。
- 保留 HTTP(S) 地址限制、拒绝 URL 凭据/查询参数、禁止跟随鉴权重定向、12 秒连接/发现超时、60 秒调用超时、选择工具白名单；stdio 接收缓存上限 2 MiB。
- 修复 v2 生命周期细节：等待已发送的取消通知完成（最多 1 秒）再关闭连接，避免立即 close 截断取消 POST，让上游工具继续运行。

升级 SDK 和升级线上协议是不同事情。远程客户端仍采用兼容已有第三方服务的默认协商；本地 `serveStdio` 可处理旧协议与新版开场。本轮未宣称所有第三方服务支持 2026-07-28 HTTP 协议，也未开放任意 stdio 命令。

迁移前 PoC：v2 客户端成功连接原 v1 stdio 插件；v2 HTTP 完成列表、工具、超时、取消。迁移后 `tests/mcp-v2.test.mjs`、`tests/studio-catalog.test.mjs`、`tests/task-lifecycle.test.mjs` 共 12/12 通过，覆盖真实 stdio 子进程、本地 HTTP、多页工具、白名单、远端取消信号、无效地址、鉴权重定向、连接停滞和重复分页。均为本地假模型/工具，不调用付费 API。
