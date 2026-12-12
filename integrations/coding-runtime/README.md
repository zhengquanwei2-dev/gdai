# 模枢 Cline 编码内核

2026-12-03 已通过本地契约测试和一项真实 `gpt-6.2-astra` 小任务验收，现作为编码任务默认执行器。这里使用官方 `@cline/sdk@0.2.2` 的 `Agent`、`createTool`、`snapshot/restore`，没有安装或嵌入 Cline 产品 UI。

## 安装与运行

在此目录运行 `npm ci --ignore-scripts --no-audit --no-fund`。版本与传递依赖固定在 `package-lock.json`。运行需要 Node.js 22 或以上、现有 Python 和模枢的 JavaScript 沙盒依赖。启动仍使用模枢原来的启动入口；服务端会自动调用此 worker，不需要另开应用。

默认 `worker(op=run)` 选择 Cline。只有显式环境变量 `MOSHU_CODING_ENGINE=legacy` 会回到原 OpenHands；缺少 SDK 时会清楚报错，不会悄悄把原执行器标成 Cline。旧任务、版本和文件格式保留兼容。

## 融合边界

- SDK 负责多轮工具决策、工具生命周期、停止和会话快照。应用负责模型网关、受控文件工具、权限、草稿、项目锁和版本提交。
- `project_files` 支持列出、读取、完整写入、删除、JavaScript 沙盒断言和用户选择的 MCP 工具。所有文件操作继续通过原来的路径、大小、符号链接等限制；默认无任意 shell、子代理或背景模型请求。
- 每个任务在 `draft-source` 执行。停止、失败和正式源码版本冲突均保留草稿；成功后沿用原版本记录、预览和下载流程。
- SDK 会话位于项目 `agent/cline/<taskId>.json`，不保存模型或插件密钥。恢复会保留已确认消息，并去掉未获得结果的工具调用；以实际草稿文件为准，不自动重放未确认操作。
- 编码任务已经占用全站调度器的一个位置，Cline 内部顺序请求模型和工具，不再申请嵌套位置，因此全站最多两个任务且没有嵌套等待死锁。
- 模型网关使用当前任务捕获的模型配置版本和代理设置。图片附件保留像素输入，插件沿用原选择、超时与取消边界。
- 返回 `engine` 与实际使用量 `codingUsage`。未获得上游计价时不宣称零费用。SDK 的完整 ClineCore 数据库、内建任意命令、团队/定时器功能不在本轮接入范围。

## 已执行验证

`tests/cline-runtime.test.mjs` 六个场景：中文路径多文件修改及真实 QuickJS 断言、取消与恢复、只读/越界保护、源码版本冲突、选定插件调用、应用任务调度/图片附件/版本提交。均使用真实 SDK 和本地确定性模型接口。

真实验收仅执行一项小需求：在中文路径生成 `index.html`、`样式.css`、`计算.js`，调用 `test_js` 得到 `JavaScript assertions passed`，SDK 状态 `completed`。耗时 43.027 秒，上游报告输入 2685 tokens、输出 317 tokens。证据在项目 `.local/cline-smoke-72b7d6f3-f80f-4164-954d-54b865fc91ea/acceptance.json`；该文件不含密钥。

`smoke-real.mjs` 是手动真实验收脚本，默认拒绝执行。只有显式设置 `MOSHU_RUN_REAL_CLINE=1` 才会调用模型；它读取本机配置，不把密钥写进验收记录。常规测试不调用付费模型。

因此 Cline 门槛已通过，本轮没有启用 OpenCode 替代试验。该结果证明上述兼容范围，不等于所有复杂仓库或第三方模型已经验收。
