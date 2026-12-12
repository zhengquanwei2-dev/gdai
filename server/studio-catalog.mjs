import { existsSync } from 'node:fs';
import { fusionSkills, skillMetadata, capabilityCatalog, pluginTemplates, assertTemplateUrl } from './studio-capabilities.mjs';

const recipes = [
  [
    'brief',
    '需求梳理',
    '产品',
    '把想法变成功能范围和验收条件。',
    '写明目标用户、使用场景和交付物。按必须有、可以稍后做拆分需求，用具体例子列出可验收的结果。只询问真正影响选择的问题。',
  ],
  [
    'meeting',
    '会议纪要',
    '通用',
    '提取决定、负责人和待办。',
    '只使用提供的讨论内容。区分已决定、待确认和行动项；列出负责人、截止日期和依据，未提及的留空。',
  ],
  [
    'editor',
    '中文编辑',
    '写作',
    '润色文案，同时保留原意和语气。',
    '先给可直接使用的修订稿，再列出影响意思的修改。保留作者语气，不杜撰事实或引用。',
  ],
  [
    'translate',
    '双语翻译与校对',
    '写作',
    '统一术语、人名和语气。',
    '根据读者和使用场景翻译，保留结构、占位符、数量和单位。对歧义给出备选译法及适用语境；长文维护术语表。',
  ],
  [
    'research',
    '资料梳理',
    '研究',
    '从提供的资料整理证据与分歧。',
    '围绕问题按主题组织材料，为事实标出对应资料或段落。分开资料中的结论、你的推断及尚待补证的问题。',
  ],
  [
    'decision',
    '方案比较',
    '通用',
    '按成本、效果和风险比较选项。',
    '先定义决策目标和硬约束。用同一组标准评估所有选项，标注假设与信息缺口，最后给出带条件的选择。',
  ],
  [
    'story',
    '分镜与镜头',
    '创作',
    '把故事拆成可执行的连续镜头。',
    '为每个镜头给出景别、主体动作、光线、时长与转场。检查人物、道具和光照连续性并给出图像提示词。',
  ],
  [
    'visual',
    '视觉与配色',
    '设计',
    '为界面制定配色、字号和状态。',
    '围绕用户任务定义信息层级、字体与颜色用途。给出交互状态及窄屏适配；检查前景背景对比度，可调用配色插件计算。',
  ],
  [
    'ui-review',
    '界面走查',
    '设计',
    '检查可发现性、反馈和可访问性。',
    '围绕真实用户任务检查操作顺序、错误反馈、键盘焦点、可读性。每项问题给出复现条件、用户影响和具体改法，区分已观察与假设。',
  ],
  [
    'api-design',
    '接口设计',
    '工程',
    '整理字段、请求示例和错误行为。',
    '用一个完整请求和响应起步，说明字段类型、必填项、重试、幂等性及分页。按调用方能采取的行动解释错误。',
  ],
  [
    'debug',
    '故障排查',
    '工程',
    '让问题可复现并缩小原因范围。',
    '记下预期、实际、环境和最小复现。按可能性排列原因，每步选择能区分原因的检查，以观察结果决定下一步并设计回归验证。',
  ],
  [
    'code-review',
    '代码审阅',
    '工程',
    '按影响检查实现与测试空白。',
    '先确认变更目标，检查边界、异常路径、并发和兼容性。每条发现写明文件位置、触发条件、后果与最小修复；未验证的推断明确标记。',
  ],
  [
    'data',
    '数据摘要',
    '数据',
    '解释分布、缺失值与指标口径。',
    '核对列名、单位、时间范围和指标分母，再汇总分布与缺失值。检查异常值是否为录入问题，避免从相关性推断因果。',
  ],
  [
    'qa',
    '测试设计',
    '工程',
    '把验收要求转为可执行的测试。',
    '列出用户路径、输入边界、异常恢复与旧数据兼容。每个用例写出前置条件、操作和可观察的预期结果，优先覆盖高影响行为。',
  ],
  [
    'image-art',
    '生图美术指导',
    '创作',
    '将创意写成可调节的提示词。',
    '提取不可变化的主体与构图；分别描述材质、场景、光线和镜头。写出一份主提示词和两种差异明确的变化方案，保留可替换参数。',
  ],
  [
    'teaching',
    '循序讲解',
    '通用',
    '用例子讲懂概念并检查理解。',
    '从读者熟悉的例子解释概念，给一个反例界定适用范围，再用一个可独立完成的小练习和参考答案检查理解。',
  ],
];
const legacySkills = recipes.map(
  ([key, name, category, description, source]) => ({
    id: 'studio-' + key,
    name,
    category,
    description,
    source,
  }),
);
export const studioSkills = [...legacySkills.map(skill => ({ ...skill, ...skillMetadata(skill.id), enabled: true })), ...fusionSkills.map(skill => ({ ...skill, ...skillMetadata(skill.id) }))];
export const studioPlugins = [
  ['data', '表格与统计', '读取 CSV、检查列、统计数值'],
  ['text', '文本与差异', '比较文本、统计字数、格式化 JSON'],
  ['design', '配色与画幅', '检查文字对比度、计算图片尺寸'],
  ['units', '换算与日期', '单位转换、跨时区显示日期'],
].map(([key, name, description]) => ({
  id: 'studio-' + key,
  url: 'builtin:studio-' + key,
  name,
  description,
}));
// Migrations add each generation once. A missing v1 item is an intentional
// removal; v2 only enriches survivors and adds genuinely new skill IDs.
export function addStudioCatalog(db, settings, saveSettings) {
  db.exec(
    'CREATE TABLE IF NOT EXISTS studio_catalog_migrations (version INTEGER PRIMARY KEY)',
  );
  db.exec('BEGIN IMMEDIATE');
  try {
    if (
      !db
        .prepare(
          'SELECT version FROM studio_catalog_migrations WHERE version=1',
        )
        .get()
    ) {
      const s = settings();
      for (const [name, items] of [
        ['skills', legacySkills],
        ['plugins', studioPlugins],
      ]) {
        const existing = new Set(s[name].map((item) => item.id));
        s[name].push(...items.filter((item) => !existing.has(item.id)));
      }
      saveSettings(s);
      db.prepare('INSERT INTO studio_catalog_migrations VALUES(1)').run();
    }
    if (!db.prepare('SELECT version FROM studio_catalog_migrations WHERE version=2').get()) {
      const s = settings();
      for (const skill of s.skills) if (legacySkills.some(item => item.id === skill.id)) {
        const metadata = skillMetadata(skill.id);
        // Preserve user content and explicit state, including older disabled:true.
        for (const [key, value] of Object.entries(metadata)) if (skill[key] === undefined) skill[key] = value;
      }
      const existing = new Set(s.skills.map(item => item.id));
      s.skills.push(...studioSkills.filter(item => fusionSkills.some(newItem => newItem.id === item.id) && !existing.has(item.id)).map(item => structuredClone(item)));
      for (const plugin of s.plugins) if (studioPlugins.some(item => item.id === plugin.id) && !plugin.origin) plugin.origin = { kind: 'original', name: '果冻AI 内置工具', license: null };
      saveSettings(s);
      db.prepare('INSERT INTO studio_catalog_migrations VALUES(2)').run();
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

// Kept lazy so the catalog/migration can be tested without opening user data.
export async function handleStudioCatalog(req, res, path) {
  const stateRoute = path.match(/^\/api\/(skills|plugins)\/([\w-]+)\/state$/);
  const installRoute = path.match(/^\/api\/capabilities\/templates\/([\w-]+)\/install$/);
  const healthRoute = path.match(/^\/api\/plugins\/([\w-]+)\/health$/);
  if (path !== '/api/capabilities' && !stateRoute && !installRoute && !healthRoute) return false;
  const { db, settings, saveSettings, publicSettings, fail, now } = await import('./store.mjs');
  const { body, json } = await import('./http.mjs');
  const respond = (value, status) => { json(res, value, status); return true; };
  if (path === '/api/capabilities' && req.method === 'GET') {
    const { listProviders } = await import('./provider-registry.mjs');
    const providers = listProviders();
    const lastUsed = {};
    for (const row of db.prepare("SELECT json_extract(params,'$.skillId') AS id,max(createdAt) AS usedAt FROM tasks GROUP BY json_extract(params,'$.skillId')").all()) if (row.id) lastUsed[row.id] = row.usedAt;
    for (const row of db.prepare("SELECT value AS id,max(tasks.createdAt) AS usedAt FROM tasks,json_each(tasks.params,'$.pluginIds') GROUP BY value").all()) if (row.id) lastUsed[row.id] = row.usedAt;
    return respond(capabilityCatalog(settings(), { lastUsed, runtime: {
      modelRoles: [...new Set(providers.filter(provider => provider.enabled !== false).flatMap(provider => provider.models.flatMap(model => model.capabilities || [])))],
      coding: existsSync(new URL('../integrations/coding-runtime/node_modules/@cline/sdk/package.json', import.meta.url)),
      mcp: existsSync(new URL('../node_modules/@modelcontextprotocol/server/package.json', import.meta.url)),
    } }));
  }
  if (stateRoute && req.method === 'PATCH') {
    const input = await body(req), config = settings(), item = config[stateRoute[1]].find(item => item.id === stateRoute[2]);
    if (!item) fail('能力不存在', 404);
    if (typeof input.enabled !== 'boolean') fail('请提供启用或停用状态');
    if (input.revision !== undefined && input.revision !== (item.revision || 1)) fail('能力配置已在其他页面更新，请刷新后重试。', 409);
    item.enabled = input.enabled; delete item.disabled;
    // State changes must not invalidate a connection check for unchanged config.
    saveSettings(config);
    return respond(publicSettings()[stateRoute[1]].find(candidate => candidate.id === item.id));
  }
  if (installRoute && req.method === 'POST') {
    const template = pluginTemplates.find(item => item.id === installRoute[1]);
    if (!template) fail('没有这个插件模板', 404);
    const input = await body(req), config = settings(), existing = config.plugins.find(item => item.templateId === template.id || item.id === template.pluginId);
    if (existing) return respond({ installed: true, created: false, plugin: publicSettings().plugins.find(item => item.id === existing.id) });
    let url; try { url = assertTemplateUrl(template.id, input.url || template.defaults.url); } catch (error) { fail(error.message); }
    if (input.apiKey !== undefined && (typeof input.apiKey !== 'string' || input.apiKey.length > 5000)) fail('访问令牌格式无效');
    const apiKey = input.apiKey?.trim();
    if (template.requiresKey && !apiKey) fail('请填写有对应仓库访问权限的 GitHub 令牌');
    const plugin = { id: template.pluginId, templateId: template.id, name: template.name, description: template.description,
      url, revision: 1, enabled: false, origin: template.origin, permissions: template.id === 'github-readonly' ? ['repository:read'] : ['browser:test-project'],
      health: { state: 'unverified', checkedAt: null, executionVerified: false }, ...(apiKey ? { apiKey } : {}) };
    config.plugins.push(plugin); saveSettings(config);
    return respond({ installed: true, created: true, plugin: publicSettings().plugins.find(item => item.id === plugin.id) }, 201);
  }
  if (healthRoute && req.method === 'POST') {
    const config = settings(), plugin = config.plugins.find(item => item.id === healthRoute[1]);
    if (!plugin) fail('插件不存在', 404);
    const { discoverPlugin } = await import('./mcp.mjs');
    let health;
    try {
      const result = await discoverPlugin(plugin, { signal: AbortSignal.timeout(18000) });
      health = { state: 'connected', checkedAt: now(), revision: plugin.revision || 1, total: result.total,
        tools: result.tools.slice(0, 256).map(tool => ({ name: String(tool.name).slice(0, 160), title: String(tool.title || tool.name).slice(0, 160), description: String(tool.description || '').slice(0, 600) })),
        truncated: result.tools.length > 256, executionVerified: false, message: '已读取工具清单；尚未验证具体操作。' };
    } catch {
      health = { state: 'failed', checkedAt: now(), revision: plugin.revision || 1, executionVerified: false, message: '无法读取工具清单，请检查服务启动、网络和访问令牌。' };
    }
    const latest = settings(), current = latest.plugins.find(item => item.id === plugin.id);
    if (!current || (current.revision || 1) !== (plugin.revision || 1)) fail('检测期间配置已变化，请重新检测。', 409);
    current.health = health; saveSettings(latest);
    return respond({ pluginId: plugin.id, ...health });
  }
  fail('此操作不支持', 405);
}
