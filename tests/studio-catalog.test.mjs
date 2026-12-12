import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { fileURLToPath } from 'node:url';
import {
  addStudioCatalog,
  studioSkills,
  studioPlugins,
} from '../server/studio-catalog.mjs';
import { capabilityCatalog, assertCatalogSelection, assertTemplateUrl } from '../server/studio-capabilities.mjs';

test('v2 preserves v1 deletions, disabled items and edited prompts, then remains idempotent', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE studio_catalog_migrations(version INTEGER PRIMARY KEY); INSERT INTO studio_catalog_migrations VALUES(1)');
  let saved = { skills: [
    { id: 'studio-brief', source: '我的修改', enabled: false },
    { id: 'studio-editor', source: '编辑修改', disabled: true },
    { id: 'private', source: '私有技能', enabled: true },
  ], plugins: [{ id: 'studio-text', url: 'builtin:studio-text', enabled: false }] };
  const migrate = () => addStudioCatalog(db, () => structuredClone(saved), config => { saved = config; });
  try {
    migrate();
    assert.equal(saved.skills.find(item => item.id === 'studio-brief').source, '我的修改');
    assert.equal(saved.skills.find(item => item.id === 'studio-brief').enabled, false);
    assert.equal(saved.skills.find(item => item.id === 'studio-editor').disabled, true);
    assert.equal(saved.plugins[0].enabled, false);
    assert.ok(!saved.skills.some(item => item.id === 'studio-qa'));
    assert.ok(!saved.plugins.some(item => item.id === 'studio-data'));
    assert.equal(saved.skills.filter(item => item.catalogVersion === 2).length, 7);
    assert.ok(!saved.plugins.some(item => item.templateId));
    saved.skills = saved.skills.filter(item => item.id !== 'studio-webapp-testing');
    const before = structuredClone(saved); migrate();
    assert.deepEqual(saved, before);
    assert.deepEqual(db.prepare('SELECT version FROM studio_catalog_migrations ORDER BY version').all().map(row => row.version), [1, 2]);
  } finally { db.close(); }
});

test('catalog distinguishes missing execution dependencies from configured models and never exposes plugin credentials', () => {
  const config = { skills: structuredClone(studioSkills), plugins: [...structuredClone(studioPlugins), { id: 'remote', name: 'remote', url: 'https://example.com/mcp', apiKey: 'private-fixture', headers: { Authorization: 'hidden-fixture' } }], chat: {}, coding: {} };
  let result = capabilityCatalog(config);
  assert.equal(result.capabilities.length, 12);
  assert.equal(result.capabilities.find(item => item.id === 'web-testing').state, 'needs-configuration');
  assert.equal(result.templates[0].installed, false);
  assert.equal(JSON.stringify(result).includes('private-fixture'), false);
  assert.equal(JSON.stringify(result).includes('hidden-fixture'), false);
  const registryOnly = capabilityCatalog(config, { runtime: { modelRoles: ['chat', 'coding'], coding: true, mcp: true } });
  assert.equal(registryOnly.capabilities.find(item => item.id === 'frontend').state, 'configured');
  assert.equal(capabilityCatalog(config, { runtime: { modelRoles: [] } }).capabilities.find(item => item.id === 'requirements').state, 'needs-configuration');
  config.chat = { baseUrl: 'https://example.com', model: 'test' };
  config.plugins.push({ id: 'template-playwright', templateId: 'playwright', enabled: true, revision: 2, health: { state: 'connected', revision: 1 } });
  result = capabilityCatalog(config, { runtime: { coding: true, mcp: true } });
  assert.equal(result.capabilities.find(item => item.id === 'web-testing').state, 'unverified');
  config.plugins.at(-1).health.revision = 2;
  result = capabilityCatalog(config, { runtime: { coding: true, mcp: true } });
  assert.equal(result.capabilities.find(item => item.id === 'web-testing').state, 'configured');
  assert.match(result.capabilities.find(item => item.id === 'mcp').limitation, /无任意终端/);
});

test('disabled skills and plugins cannot bypass selection checks; browser skill requires the selected template', () => {
  const config = { skills: [{ id: 'off', enabled: false }, studioSkills.find(item => item.id === 'studio-webapp-testing')], plugins: [{ id: 'browser', templateId: 'playwright', enabled: false }] };
  assert.throws(() => assertCatalogSelection(config, { skillId: 'off' }), /停用/);
  assert.throws(() => assertCatalogSelection(config, { pluginIds: ['browser'] }), /停用/);
  assert.throws(() => assertCatalogSelection(config, { skillId: 'studio-webapp-testing' }), /网页检查插件/);
  config.plugins[0].enabled = true;
  assert.doesNotThrow(() => assertCatalogSelection(config, { skillId: 'studio-webapp-testing', pluginIds: ['browser'] }));
  assert.doesNotThrow(() => assertCatalogSelection(config, { pluginIds: 'invalid-shape' }));
  assert.throws(() => assertTemplateUrl('github-readonly', 'https://api.githubcopilot.com/mcp/'), /只读/);
  assert.throws(() => assertTemplateUrl('playwright', 'https://user:pass@example.com/mcp'), /凭据/);
  assert.equal(assertTemplateUrl('github-readonly', 'https://api.githubcopilot.com/mcp/readonly'), 'https://api.githubcopilot.com/mcp/readonly');
});

test('内置技能升级保留旧数据，移除后不会在重启时重新添加', () => {
  const db = new DatabaseSync(':memory:');
  let saved = { skills: [{ id: 'custom', source: '原有指令' }], plugins: [] };
  try {
    const install = () =>
      addStudioCatalog(
        db,
        () => structuredClone(saved),
        (s) => {
          saved = s;
        },
      );
    install();
    assert.equal(saved.skills.length, studioSkills.length + 1);
    assert.equal(saved.plugins.length, studioPlugins.length);
    saved.skills = saved.skills.filter((s) => s.id !== 'studio-qa');
    install();
    assert.ok(
      saved.skills.some((x) => x.id === 'custom' && x.source === '原有指令'),
    );
    assert.ok(!saved.skills.some((x) => x.id === 'studio-qa'));
  } finally {
    db.close();
  }
});

test('内置 MCP 插件真实发现和执行，输入不合规返回工具错误', async () => {
  const batches = {
    data: [
      [
        'csv_profile',
        { csv: 'name,value\n"a,b",1\nzero,' },
        (x) =>
          x.rows === 2 && x.missing[1].count === 1 && x.sample[0][0] === 'a,b',
      ],
      [
        'numeric_summary',
        { values: [0, 4, 1, 3] },
        (x) => x.median === 2 && x.sum === 8,
      ],
    ],
    text: [
      [
        'compare_lines',
        { before: 'old\n', after: 'new\n' },
        (x) => x[0].change === '移除' && x[1].change === '新增',
      ],
      [
        'text_counts',
        { text: '中文\nOK' },
        (x) => x.han === 2 && x.lines === 2,
      ],
      ['format_json', { json: '{"a":1}' }, (x) => x.a === 1],
    ],
    design: [
      [
        'color_contrast',
        { foreground: '#000000', background: '#ffffff' },
        (x) => x.ratio === 21 && x.aaNormal,
      ],
      [
        'resize_image',
        { width: 1920, height: 1080, maxWidth: 800, maxHeight: 800 },
        (x) => x.height === 450 && x.width === 800,
      ],
    ],
    units: [
      [
        'convert_units',
        { value: 1, from: 'in', to: 'cm' },
        (x) => x.value === 2.54,
      ],
      [
        'time_in_zone',
        { instant: '2025-01-01T00:00:00Z', timeZone: 'Asia/Shanghai' },
        (x) => x.includes('08:00:00'),
      ],
    ],
  };
  for (const [key, cases] of Object.entries(batches)) {
    const client = new Client({ name: 'test', version: '1' });
    try {
      await client.connect(
        new StdioClientTransport({
          command: process.execPath,
          args: [
            fileURLToPath(
              new URL('../server/studio-plugin.mjs', import.meta.url),
            ),
            key,
          ],
          stderr: 'ignore',
        }),
      );
      const list = await client.listTools();
      assert.equal(list.tools.length, cases.length);
      for (const [name, args, check] of cases) {
        const result = await client.callTool({ name, arguments: args });
        assert.ok(!result.isError, name + ': ' + result.content[0].text);
        assert.ok(
          check(
            name === 'time_in_zone'
              ? result.content[0].text
              : JSON.parse(result.content[0].text),
          ),
          name,
        );
      }
      const invalid = await client.callTool({
        name: cases[0][0],
        arguments: {},
      });
      assert.ok(invalid.isError);
    } finally {
      await client.close();
    }
  }
});
