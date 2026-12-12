import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeModelList, modelChoices } from '../public/provider-settings.js';
import { speechParagraph, validateSpeechParagraph } from '../public/speech-studio.js';
import { cleanSpeechText } from '../public/speech-player.js';

test('manual model lists deduplicate IDs and preserve explicit capability separation', () => {
  assert.deepEqual(normalizeModelList(' s3-pro\ns3-pro, other， third ', ['speech']).map(m => m.id), ['s3-pro', 'other', 'third']);
  const providers = [{ id: 'mixed', name: 'Mixed', enabled: true, models: [
    { id: 'chat', capabilities: ['chat'] }, { id: 'voice', capabilities: ['speech'] }, { id: 'unknown', capabilities: [] },
  ] }, { id: 'disabled', enabled: false, models: [{ id: 'voice2', capabilities: ['speech'] }] }];
  assert.deepEqual(modelChoices(providers, 'speech'), [{ providerId: 'mixed', modelId: 'voice', label: 'Mixed · voice' }]);
});

test('paragraph validation matches actual backend limits and refuses invalid synthesis values', () => {
  const paragraph = speechParagraph('欢迎来到模枢', { speaker: '小枢', voiceId: 'voice-a' });
  assert.equal(validateSpeechParagraph(paragraph), '');
  assert.ok(validateSpeechParagraph({ ...paragraph, text: '   ' }));
  assert.ok(validateSpeechParagraph({ ...paragraph, text: '字'.repeat(12001) }));
  assert.ok(validateSpeechParagraph({ ...paragraph, speed: 'NaN' }));
  assert.ok(validateSpeechParagraph({ ...paragraph, volume: 13 }));
  assert.equal(validateSpeechParagraph({ ...paragraph, speed: .5, volume: -12 }), '');
});

test('read-aloud removes code, reasoning blocks and tool logs while keeping readable prose', () => {
  const value = '# 已完成\n<think>hidden reasoning</think>\n正文与[说明](https://example.org)。\n```js\nsecretCode();\n```\n正在调用 search\n工具已完成 search\n![图片](https://example.org/a.png)\n**再见**';
  const result = cleanSpeechText(value);
  assert.match(result, /正文与说明/);
  assert.match(result, /再见/);
  for (const excluded of ['secretCode', 'hidden reasoning', '正在调用', '工具已完成', 'https://', '图片']) assert.ok(!result.includes(excluded));
});
