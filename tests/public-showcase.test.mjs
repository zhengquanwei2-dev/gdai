import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import test from 'node:test';
import { transform } from 'esbuild';
import { readFile } from 'node:fs/promises';

const catalogFile = new URL('../web/src/showcase/catalog.ts', import.meta.url);
const rendererFile = new URL('../web/src/showcase/render.ts', import.meta.url);

async function loadSource(file) {
  const { code } = await transform(await readFile(file, 'utf8'), { loader: 'ts', format: 'esm' });
  return Buffer.from(code).toString('base64');
}

test('the showcase has six complete collections and renders edited standalone copies', async () => {
  await assert.doesNotReject(access(catalogFile), 'the public showcase catalog exists');
  const catalogUrl = `data:text/javascript;base64,${await loadSource(catalogFile)}`;
  const { showcaseCases, showcaseCategories } = await import(catalogUrl);
  const registry = new URL('../server/domains/showcase-templates.json', import.meta.url);
  assert.deepEqual(
    showcaseCases.map((item) => item.id),
    JSON.parse(await readFile(registry, 'utf8')),
  );
  assert.equal(showcaseCategories.length, 6);
  assert.ok(showcaseCases.length >= 36);
  assert.equal(new Set(showcaseCases.map((item) => item.id)).size, showcaseCases.length);
  assert.equal(new Set(showcaseCases.map((item) => item.interaction)).size, showcaseCases.length);
  for (const category of showcaseCategories) {
    assert.ok(showcaseCases.filter((item) => item.kind === category.id).length >= 6, category.id);
  }

  const renderCode = Buffer.from(await loadSource(rendererFile), 'base64')
    .toString()
    .replace('./catalog', catalogUrl);
  const { buildShowcaseHtml } = await import(
    `data:text/javascript;base64,${Buffer.from(renderCode).toString('base64')}`
  );
  for (const item of showcaseCases) {
    const html = buildShowcaseHtml({
      ...item.seed,
      title: '<img src=x onerror=alert(1)>',
      brand: '新品牌',
      price: '¥38',
    });
    assert.match(html, /<!doctype html>/i);
    assert.match(html, /新品牌/);
    assert.match(html, /addEventListener/);
    assert.doesNotMatch(html, /<img src=x onerror=alert/);
    assert.doesNotMatch(html, /<script[^>]+src=/i);
  }
  const flower = showcaseCases.find((item) => item.id === 'flower-class');
  const changed = buildShowcaseHtml({ ...flower.seed, date: '周日 14:00' });
  assert.match(changed, /周日 14:00/);
  assert.doesNotMatch(changed, /周六/);
  const invite = showcaseCases.find((item) => item.id === 'opening-invite');
  const welcomeAudio = 'data:audio/mpeg;base64,SUQz';
  const original = { ...invite.seed, items: invite.copy };
  assert.ok(buildShowcaseHtml(original, { welcomeAudio }).includes(welcomeAudio));
  assert.ok(!buildShowcaseHtml(flower.seed, { welcomeAudio }).includes(welcomeAudio));
  const revised = buildShowcaseHtml({ ...original, items: ['欢迎新朋友。', '请喝茶。'] }, { welcomeAudio });
  assert.match(revised, /欢迎新朋友。/);
  assert.doesNotMatch(revised, /data:audio|开业茶会/);
  assert.doesNotMatch(buildShowcaseHtml(original, { welcomeAudio: 'https://example.org/a.mp3' }), /<audio/);
  assert.equal(buildShowcaseHtml({ templateId: 'missing', title: '', prompt: '' }), null);
});
