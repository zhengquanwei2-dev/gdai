import { readFileSync } from 'node:fs';

const revision = '6e83444ffacecd38b93d1be8381967de84a427f6';
const original = { kind: 'original', name: '果冻AI 自有能力', license: null };
const readSkill = name => readFileSync(new URL('../skills/fusion/' + name + '/SKILL.md', import.meta.url), 'utf8');
const adapted = name => ({ kind: 'adapted', name: 'Anthropic Skills / ' + name, license: 'Apache-2.0', revision,
  url: 'https://github.com/anthropics/skills/blob/' + revision + '/skills/' + name + '/SKILL.md',
  originalUrl: '/licenses/anthropic-skills/' + name + '/UPSTREAM-SKILL.md',
  licenseUrl: '/licenses/anthropic-skills/' + name + '/LICENSE.txt',
  changesUrl: '/licenses/anthropic-skills/' + name + '/CHANGES.md' });

export const fusionSkills = [
  { id: 'studio-workflow-diagnosis', name: '工作流诊断与修复建议', category: '工作流', description: '定位缺节点、缺模型和输入错误，解释修复步骤与资源建议。', file: 'workflow-diagnosis', origin: original },
  { id: 'studio-webapp-testing', name: '网页自动验收', category: '工程', description: '通过已配置的浏览器插件检查页面、交互和错误，并记录实际证据。', file: 'webapp-testing', origin: adapted('webapp-testing'), requiredPluginTemplates: ['playwright'] },
  { id: 'studio-doc-writing', name: '文档协作与结构化写作', category: '写作', description: '整理资料、来源和版本，交付可继续修改的 Markdown 文档。', file: 'doc-writing', origin: original },
  { id: 'studio-frontend-design', name: '前端设计与实现约束', category: '设计', description: '围绕真实内容设计页面，在统一样式和功能约束下实现。', file: 'frontend-design', origin: adapted('frontend-design') },
  { id: 'studio-mcp-builder', name: 'MCP 工具开发辅助', category: '工程', description: '制定工具契约、生成实现和测试；真实服务验收取决于运行环境。', file: 'mcp-builder', origin: adapted('mcp-builder') },
].map(({ file, ...skill }) => ({ ...skill, source: readSkill(file), enabled: true, catalogVersion: 2 }));

const group = (id, name, category, skillIds, dependencies, example, extra = {}) => ({ id, name, category, skillIds, dependencies, example, ...extra });
export const studioCapabilities = [
  group('requirements', '需求与验收梳理', '产品', ['studio-brief', 'studio-qa'], ['model:chat'], '把产品描述整理成功能范围、约束和可观察的验收条件。'),
  group('research', '资料对照与引用', '研究', ['studio-research'], ['model:chat', 'context:documents'], '比较两份资料的分歧，逐项标出文件和段落来源。'),
  group('writing', '中文编辑与翻译', '写作', ['studio-editor', 'studio-translate'], ['model:chat', 'plugin:studio-text'], '保留数字与术语修改长文，使用文本插件查看改动。'),
  group('csv', 'CSV 数据检查', '数据', ['studio-data'], ['model:chat', 'plugin:studio-data'], '检查缺失值、数量与统计分母，整理报告。'),
  group('accessibility', '界面与可访问性检查', '设计', ['studio-ui-review', 'studio-visual'], ['model:chat', 'plugin:studio-design', 'context:browser-evidence'], '根据页面证据说明位置、影响、对比度和修复方法。', { limitation: 'axe-core 是开发验收依赖；未实际运行扫描时不会声称自动扫描通过。' }),
  group('code-review', '代码审阅与故障诊断', '工程', ['studio-code-review', 'studio-debug'], ['model:coding', 'runtime:coding'], '定位样本代码错误，给出修复并报告实际检查结果。'),
  group('art', '图像美术与分镜', '创作', ['studio-image-art', 'studio-story'], ['model:chat', 'optional:image'], '为同一主体制作镜头和提示词方案，选择后使用图像工作台生成。'),
  group('workflow', '工作流诊断与修复建议', '工作流', ['studio-workflow-diagnosis'], ['model:chat', 'optional:comfy'], '对缺模型或缺节点的图给出原因、解决步骤和兼容性检查。', { limitation: '聊天技能解释诊断；读取图、校验资源和应用变更在本项目工作流区完成。远程出图需 ComfyUI 可用。' }),
  group('web-testing', '网页自动验收', '工程', ['studio-webapp-testing'], ['model:chat', 'template:playwright'], '在测试页面完成表单操作，记录截图、日志和失败路径。'),
  group('document', '文档协作与结构化写作', '写作', ['studio-doc-writing'], ['model:chat', 'context:documents'], '将要求与资料整理成有引用的 Markdown 文档并继续修订。', { limitation: '当前交付 Markdown；没有文件工具时提供正文，不冒称 Office 文件已生成。' }),
  group('frontend', '前端设计与实现约束', '设计', ['studio-frontend-design'], ['model:coding', 'runtime:coding'], '用统一设计变量和项目素材修改页面，记录真实检查结果。'),
  group('mcp', 'MCP 工具开发辅助', '工程', ['studio-mcp-builder'], ['model:coding', 'runtime:coding', 'runtime:mcp'], '生成只操作测试数据的 MCP 工具及发现、调用、错误测试。', { limitation: '当前编码助手无任意终端；可生成和审阅工具，启动自定义 MCP 服务器及协议实测需要独立受控运行环境。' }),
];

export const pluginTemplates = [
  { id: 'playwright', pluginId: 'template-playwright', name: '网页检查 · Playwright', category: '工程', description: '连接独立浏览器服务，验证测试页面的操作和反馈。',
    origin: { kind: 'configuration-template', name: 'Microsoft Playwright MCP', url: 'https://github.com/microsoft/playwright-mcp', license: 'Apache-2.0' },
    defaults: { url: 'http://127.0.0.1:8931/mcp', enabled: false }, requiresKey: false,
    dependencies: ['Node.js 20 或以上', '另行安装并启动 Playwright MCP HTTP 服务', '与服务版本匹配的浏览器', '隔离测试资料与允许测试的站点'],
    instructions: ['按上游安装说明固定版本，在隔离测试目录启动服务；本模板不会执行下载或命令。', '启动参数至少包含 --port 8931 --host 127.0.0.1 --headless --isolated；限制为本次测试站点，不连接个人登录浏览器。', '填写实际 /mcp 地址，保存配置，再检测工具清单并启用；本次任务还需选择该插件。', '连接成功只证明协议和工具清单可读，浏览器启动与页面验收须实际执行后记录。'],
    setupUrl: 'https://github.com/microsoft/playwright-mcp#standalone-mcp-server', executionVerified: false },
  { id: 'github-readonly', pluginId: 'template-github-readonly', name: '仓库读取 · GitHub', category: '工程', description: '按授权读取仓库代码、问题与合并请求；模板仅连接官方只读工具。',
    origin: { kind: 'configuration-template', name: 'GitHub MCP Server', url: 'https://github.com/github/github-mcp-server', license: 'MIT' },
    defaults: { url: 'https://api.githubcopilot.com/mcp/readonly', enabled: false }, requiresKey: true,
    dependencies: ['有权限的 GitHub 访问令牌（PAT）', '对应仓库访问授权', '可以访问 GitHub 官方 MCP 的网络'],
    instructions: ['在令牌输入框填写用户自己的 PAT，令牌加密保存于本机，不放入 URL。', '检测可用工具后启用，调用范围仍由令牌权限和每次任务选择共同决定。', '本模板固定官方 /readonly 地址，不提供写操作；写入仓库应另行配置并取得具体任务授权。'],
    setupUrl: 'https://github.com/github/github-mcp-server/blob/main/docs/remote-server.md', executionVerified: false },
];

export const isCatalogItemEnabled = item => !!item && item.enabled !== false && item.disabled !== true;
export function skillMetadata(id) {
  const capability = studioCapabilities.find(item => item.skillIds.includes(id));
  const supplied = fusionSkills.find(item => item.id === id);
  return { catalogVersion: 2, origin: supplied?.origin || original, dependencies: capability?.dependencies || ['model:chat'], example: capability?.example || '', ...(capability?.limitation ? { limitation: capability.limitation } : {}) };
}

function dependencyInfo(key, config, runtime) {
  const [kind, id] = key.split(':');
  let state = 'configured', label = key, message = '';
  if (kind === 'model') {
    const model = id === 'coding' && config.coding?.inherit !== false ? config.chat : config[id];
    state = (Array.isArray(runtime.modelRoles) ? runtime.modelRoles.includes(id) : model?.baseUrl && model?.model) ? 'configured' : 'missing';
    label = id === 'coding' ? '编程模型' : '对话模型'; message = state === 'missing' ? '请先配置对应用途的模型。' : '已配置；任务中使用的模型及真实调用结果另行记录。';
  } else if (kind === 'plugin') {
    const plugin = config.plugins?.find(item => item.id === id);
    state = !plugin ? 'missing' : !isCatalogItemEnabled(plugin) ? 'disabled' : 'available';
    label = plugin?.name || ({ 'studio-text': '文本与差异插件', 'studio-data': '表格与统计插件', 'studio-design': '配色与画幅插件' }[id] || id);
    message = state === 'available' ? '内置工具已安装；使用时需要在本次任务中选择。' : '插件已删除或停用；可调整本次能力或重新配置。';
  } else if (kind === 'template') {
    const template = pluginTemplates.find(item => item.id === id), plugin = config.plugins?.find(item => item.templateId === id);
    state = !plugin ? 'missing' : !isCatalogItemEnabled(plugin) ? 'disabled' : plugin.health?.state === 'connected' && plugin.health?.revision === (plugin.revision || 1) ? 'configured' : 'unverified';
    label = template?.name || id; message = state === 'configured' ? '工具清单连接已验证；浏览器启动和页面操作尚需实际验收。' : '按需配置、检测并启用浏览器服务；模板不代表已安装或可执行。';
  } else if (kind === 'runtime') {
    state = runtime[id] ? 'available' : 'missing'; label = id === 'coding' ? '受控编码执行器' : 'MCP v2 SDK';
    message = state === 'available' ? '本地运行依赖已安装。' : '运行依赖缺失，请按安装说明补齐。';
  } else if (kind === 'context') {
    state = 'task-input'; label = id === 'documents' ? '本次资料与可读范围' : '本次页面证据'; message = '提交时选择实际材料；未提供的内容不会视作已读取。';
  } else if (kind === 'optional') {
    state = 'optional'; label = id === 'image' ? '生成图片需图像服务' : '远程校验/出图需 ComfyUI'; message = '可先整理方案；实际执行需要配置对应服务。';
  }
  return { id: key, label, state, message, required: !['optional', 'context'].includes(kind) };
}

export function capabilityCatalog(config, { runtime = {}, lastUsed = {} } = {}) {
  const publicItem = (item, kind) => {
    const { apiKey, sealedAuth, env, headers, ...visible } = item;
    return { ...visible, enabled: isCatalogItemEnabled(item), lastUsedAt: lastUsed[item.id] || null,
      ...(kind === 'plugin' ? { hasKey: !!apiKey } : {}),
      dependencies: (item.dependencies || (kind === 'skill' ? skillMetadata(item.id).dependencies : [])).map(key => dependencyInfo(key, config, runtime)) };
  };
  return { version: 2, capabilities: studioCapabilities.map(capability => {
    const skills = capability.skillIds.map(id => config.skills?.find(item => item.id === id)).filter(Boolean);
    const dependencies = capability.dependencies.map(key => dependencyInfo(key, config, runtime));
    const active = skills.filter(isCatalogItemEnabled);
    const state = !skills.length ? 'removed' : !active.length ? 'disabled' : dependencies.some(dep => dep.required && ['missing', 'disabled'].includes(dep.state)) ? 'needs-configuration' : dependencies.some(dep => dep.state === 'unverified') ? 'unverified' : 'configured';
    return { ...capability, dependencies, state, skillIds: skills.map(item => item.id), enabledSkillIds: active.map(item => item.id),
      lastUsedAt: skills.map(item => lastUsed[item.id]).filter(Boolean).sort().at(-1) || null };
  }), skills: (config.skills || []).map(item => publicItem(item, 'skill')), plugins: (config.plugins || []).map(item => publicItem(item, 'plugin')),
  templates: pluginTemplates.map(template => { const plugin = config.plugins?.find(item => item.templateId === template.id); return { ...template, installed: !!plugin, configuredPluginId: plugin?.id || null, enabled: isCatalogItemEnabled(plugin), state: plugin ? isCatalogItemEnabled(plugin) ? 'configured' : 'disabled' : 'not-configured' }; }) };
}

export function assertTemplateUrl(templateId, value) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw Error('插件地址必须是不含凭据或查询参数的 HTTP(S) 地址。');
  if (templateId === 'github-readonly' && url.href !== 'https://api.githubcopilot.com/mcp/readonly') throw Error('仓库读取模板使用固定的 GitHub 官方只读地址。');
  return url.href;
}

export function assertCatalogSelection(config, input) {
  const skill = config.skills?.find(item => item.id === input.skillId);
  if (skill && !isCatalogItemEnabled(skill)) throw Error('此技能已停用，请重新选择或在能力目录启用。');
  const selected = (Array.isArray(input.pluginIds) ? input.pluginIds : []).map(id => config.plugins?.find(item => item.id === id)).filter(Boolean);
  if (selected.some(item => !isCatalogItemEnabled(item))) throw Error('已选插件中有停用项目，请重新选择或在能力目录启用。');
  for (const template of skill?.requiredPluginTemplates || []) {
    if (!selected.some(item => item.templateId === template && isCatalogItemEnabled(item))) throw Error('此技能需要在本次任务中选择已配置并启用的网页检查插件。');
  }
}
