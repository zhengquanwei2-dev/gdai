import { withPluginTools, callPlugin, toolSchema } from './mcp.mjs';
export { discoverPlugin, runWithCodingPlugins } from './mcp.mjs';
import { readModelStream } from './model-stream.mjs';
import { observeRound } from './model-observation.mjs';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fromUIParts } from 'librechat-data-provider';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { fail, db } from './store.mjs';
import { isIP } from 'node:net';
import { redactSecrets } from './secret-redaction.mjs';
import { providerFetch, networkMessage } from './provider-network.mjs';
import { selectDocument } from './context-selection.mjs';
import { codingAdapter, codingWorkerFile, codingWorkerEnvironment } from './agent-adapter.mjs';
export function endpoint(value) {
  const s = String(value || '').trim();
  if (!s) return '';
  let u;
  try {
    u = new URL(s);
  } catch {
    fail('请输入完整的服务地址');
  }
  if (
    !['http:', 'https:'].includes(u.protocol) ||
    u.username ||
    u.password ||
    u.hash ||
    u.search
  )
    fail('请输入不含凭据、查询参数的 HTTP(S) 地址');
  return s
    .replace(/\/+$/, '')
    .replace(/\/(?:chat\/completions|responses|images\/generations|models)$/i, '');
}
function isPrivateOrLocalIpv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}
function isBlockedInternalHost(rawHost) {
  const host = String(rawHost || '')
    .trim()
    .replace(/^\[|\]$/g, '')
    .toLowerCase();
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '0.0.0.0' ||
    host === '::' ||
    host === '::1'
  ) {
    return true;
  }
  // Reject integer / hex / octal single-token IP tricks (e.g. 2130706433, 0x7f000001)
  if (/^(?:\d+|0x[0-9a-f]+)$/i.test(host)) return true;
  const ipVer = isIP(host);
  if (ipVer === 4) {
    return isPrivateOrLocalIpv4(host);
  }
  if (ipVer === 6) {
    if (host.startsWith('::ffff:')) {
      const mapped = host.slice(7);
      if (isIP(mapped) === 4) return isPrivateOrLocalIpv4(mapped);
      const hexMatch = mapped.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
      if (hexMatch) {
        const hi = parseInt(hexMatch[1], 16);
        const lo = parseInt(hexMatch[2], 16);
        const ipv4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
        return isPrivateOrLocalIpv4(ipv4);
      }
      return true;
    }
    if (/^(?:fc|fd)[0-9a-f]{0,2}:/i.test(host)) return true; // fc00::/7
    if (/^fe[89ab][0-9a-f]?:/i.test(host)) return true; // fe80::/10
    if (host === '::' || host === '::1') return true;
  }
  return false;
}
export function assertSafeExternalUrl(rawUrl, { allowLocalForAdmin = false, isAdmin = false } = {}) {
  const cleaned = String(rawUrl || '').trim();
  if (!cleaned) return '';
  let u;
  try {
    u = new URL(cleaned);
  } catch {
    fail('请输入有效的 HTTP(S) 服务地址', 400);
  }
  if (!['http:', 'https:'].includes(u.protocol)) {
    fail('仅支持 HTTP 或 HTTPS 服务地址', 400);
  }
  if (isBlockedInternalHost(u.hostname)) {
    if (allowLocalForAdmin && isAdmin) return cleaned;
    fail('出于安全策略限制，不允许填写本机、内网或云元数据地址', 403);
  }
  return cleaned;
}
export function codingProvider(s) {
  return s.coding.inherit
    ? { ...s.chat, serverUrl: s.coding.serverUrl }
    : s.coding;
}
function isRelayFailoverError(err) {
  if (!err) return false;
  if (err.code === 'MODEL_TOOLS_UNSUPPORTED' || err.code === 'MODEL_TOOLS_UNSUPPORTED_BEFORE_EXECUTION') return false;
  if (err.status === 401 || err.status === 403) return false;
  if (err.status === 404 || err.status === 429 || (Number(err.status) >= 500 && Number(err.status) < 600)) return true;
  const code = String(err.cause?.code || err.code || '');
  if (/TIMEOUT|ENOTFOUND|ECONNREFUSED|ECONNRESET|EAI_AGAIN|UND_ERR_SOCKET/i.test(code)) return true;
  const msg = String(err.message || '');
  return /HTTP (?:404|429|5\d\d)|网关异常|限流|无法直连|无法通过配置的代理|fetch failed|TimeoutError/i.test(msg);
}
async function findFallbackProvider(currentProvider, role = 'chat') {
  try {
    const { listProviders, providerConfig } = await import('./provider-registry.mjs');
    const patrolRows = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='model_patrol_state'")
      .get()
      ? db.prepare('SELECT providerId, status FROM model_patrol_state').all()
      : [];
    const unhealthyIds = new Set(
      patrolRows.filter((r) => r.status === 'unhealthy').map((r) => r.providerId),
    );
    const curBase = endpoint(currentProvider?.baseUrl || '');
    const candidates = listProviders().filter(
      (p) =>
        p.enabled &&
        p.baseUrl &&
        p.id !== currentProvider?.providerId &&
        endpoint(p.baseUrl) !== curBase &&
        !unhealthyIds.has(p.id) &&
        Array.isArray(p.models) &&
        p.models.some((m) => Array.isArray(m.capabilities) && m.capabilities.includes(role)),
    );
    const picked = candidates[0];
    if (!picked) return null;
    const model = picked.models.find((m) => m.capabilities.includes(role));
    if (!model) return null;
    return providerConfig({ providerId: picked.id, modelId: model.id });
  } catch {
    return null;
  }
}
export async function completion(
  provider,
  payload,
  options = {},
) {
  const meter = options.observation && observeRound(options.observation, options.onObserved, options.phase);
  try {
    const value = await requestCompletion(provider, payload, options, meter);
    meter?.finish('done');
    return value;
  } catch (e) {
    if (
      !options.signal?.aborted &&
      !options._isFallback &&
      options.allowFailover !== false &&
      isRelayFailoverError(e)
    ) {
      const role = options.role || (options.phase === 'coding' ? 'coding' : 'chat');
      const alt = await findFallbackProvider(provider, role);
      if (alt) {
        try {
          const value = await requestCompletion(
            alt,
            payload,
            { ...options, _isFallback: true },
            meter,
          );
          meter?.finish('done');
          return value;
        } catch (altErr) {
          meter?.finish(options.signal?.aborted ? 'stopped' : 'failed');
          throw Object.assign(
            new Error(redactSecrets(networkMessage(altErr, alt), [provider.apiKey, alt.apiKey], 1600), { cause: altErr }),
            { name: altErr.name, code: altErr.code, uncertain: altErr.uncertain },
          );
        }
      }
    }
    meter?.finish(options.signal?.aborted ? 'stopped' : 'failed');
    throw Object.assign(new Error(redactSecrets(networkMessage(e,provider), [provider.apiKey], 1600),{cause:e}),{name:e.name,code:e.code,uncertain:e.uncertain});
  }
}
const TRANSIENT_HTTP_STATUSES = new Set([408, 429, 500, 502, 503, 504, 520, 521, 522, 524]);

function waitRetryMs(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason || new DOMException('Aborted', 'AbortError'));
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason || new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function parseSseTextFallback(text, onPartial) {
  let content = '';
  let reasoning = '';
  const toolCalls = new Map();
  let usage = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith('data:')) continue;
    const body = line.slice(5).trim();
    if (!body || body === '[DONE]') continue;
    let chunk;
    try {
      chunk = JSON.parse(body);
    } catch {
      continue;
    }
    if (chunk.usage) usage = chunk.usage;
    const delta = chunk.choices?.[0]?.delta || chunk.choices?.[0]?.message;
    if (!delta) continue;
    if (typeof delta.reasoning_content === 'string' && delta.reasoning_content) {
      reasoning += delta.reasoning_content;
    }
    if (typeof delta.content === 'string' && delta.content) {
      content += delta.content;
      onPartial?.(content);
    }
    if (Array.isArray(delta.tool_calls)) {
      for (const tc of delta.tool_calls) {
        const idx = tc.index ?? toolCalls.size;
        const cur = toolCalls.get(idx) || { id: tc.id || `call_${idx}`, type: 'function', function: { name: '', arguments: '' } };
        if (tc.id) cur.id = tc.id;
        if (tc.function?.name) cur.function.name += tc.function.name;
        if (tc.function?.arguments) cur.function.arguments += tc.function.arguments;
        toolCalls.set(idx, cur);
      }
    }
  }
  const calls = [...toolCalls.values()].filter((c) => c.function?.name);
  if (!content && !reasoning && calls.length === 0) return null;
  return {
    role: 'assistant',
    content,
    ...(reasoning ? { reasoning_content: reasoning } : {}),
    ...(calls.length ? { tool_calls: calls } : {}),
    ...(usage ? { _usage: usage } : {}),
  };
}

function formatFriendlyHttpFailure(status, rawText, parsedData) {
  const apiMsg = String(parsedData?.error?.message || parsedData?.title || parsedData?.message || '').trim();
  if (apiMsg) {
    return (
      '模型服务 HTTP ' +
      status +
      ' ' +
      apiMsg.replace(/sk-[\w-]+/g, '[已隐藏]').slice(0, 350)
    );
  }
  if ([502, 503, 504, 520, 521, 522, 524].includes(status)) {
    return `上游模型中转站暂时不可用（HTTP ${status} 网关异常，已自动重试），请稍后重试或切换其他上游中转站。`;
  }
  if (status === 401 || status === 403) {
    return `上游模型鉴权失败（HTTP ${status}），请检查该中转站的 API Key 与权限配置。`;
  }
  if (status === 404) {
    return '上游模型接口地址或模型名称不存在（HTTP 404），请检查 Base URL（通常需以 /v1 结尾）与模型 ID。';
  }
  if (status === 429) {
    return '上游模型接口触发限流（HTTP 429），请稍后重试或切换其他中转站。';
  }
  const snippet = String(rawText || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  return `模型服务返回非 JSON 响应 HTTP ${status}${snippet ? `（${snippet}）` : ''}`;
}

async function tryResponsesFallback(provider, payload, signal, deadline) {
  const input = (payload.messages || []).map((m) => ({
    role: m.role === 'system' ? 'developer' : m.role,
    content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content),
  }));
  const res = await providerFetch(provider, endpoint(provider.baseUrl) + '/responses', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(provider.apiKey ? { Authorization: 'Bearer ' + provider.apiKey } : {}),
    },
    body: JSON.stringify({
      model: provider.model,
      input,
      ...(typeof payload.max_tokens === 'number' ? { max_output_tokens: payload.max_tokens } : {}),
    }),
    redirect: 'follow',
    signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  if (!data) return null;
  let text = typeof data.output_text === 'string' ? data.output_text : '';
  if (!text && Array.isArray(data.output)) {
    text = data.output
      .flatMap((o) => (Array.isArray(o.content) ? o.content : []))
      .map((c) => c.text || '')
      .join('');
  }
  if (!text) return null;
  return { role: 'assistant', content: text };
}

async function requestCompletion(provider, payload, { onPartial, signal }, meter) {
  if (!provider.baseUrl || !provider.model)
    fail('请在设置中填写模型服务地址和模型名称。', 422);
  const deadline = AbortSignal.timeout(150000);
  const combinedSignal = signal ? AbortSignal.any([signal, deadline]) : deadline;
  meter?.request?.({model:provider.model,...payload});
  const send = async (stream, includeUsage = false) => {
    meter?.attempt?.(stream);
    const response = await providerFetch(provider, endpoint(provider.baseUrl) + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: stream ? 'text/event-stream, application/json' : 'application/json',
        ...(provider.apiKey
          ? { Authorization: 'Bearer ' + provider.apiKey }
          : {}),
      },
      body: JSON.stringify({
        model: provider.model,
        ...payload,
        ...(stream ? { stream: true } : {}),
        ...(stream && includeUsage ? { stream_options: { include_usage: true } } : {}),
      }),
      redirect: 'follow',
      signal: combinedSignal,
    });
    meter?.headers?.(response.status);
    return response;
  };

  let wantStream = Boolean(onPartial);
  let includeUsage = wantStream && Boolean(meter);
  let response = null;
  const retryDelays = [900, 2200];
  const rejectedTools = (detail) => payload.tools?.length
    && /(?:unsupported|not supported|unknown|不支持).{0,100}(?:tools|function)|(?:tools|function).{0,100}(?:unsupported|not supported|不支持)/i.test(detail);

  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    try {
      response = await send(wantStream, includeUsage);
    } catch (err) {
      if (signal?.aborted || attempt >= retryDelays.length) throw err;
      includeUsage = false;
      await waitRetryMs(retryDelays[attempt], combinedSignal);
      continue;
    }

    if (response.ok) break;

    if (wantStream && includeUsage && [400, 422, 500, 502].includes(response.status)) {
      const detail = await response.clone().text().catch(() => '');
      if (rejectedTools(detail)) break;
      includeUsage = false;
      await response.body?.cancel().catch(() => {});
      response = await send(true, false);
      if (response.ok) break;
    }

    if (wantStream && [400, 422].includes(response.status)) {
      const rejected = await response.clone().text().catch(() => '');
      if (
        /stream.{0,100}(unsupported|not supported|not allowed|invalid|不支持)|(?:unsupported|unknown|unrecognized).{0,100}stream/i.test(
          rejected,
        )
      ) {
        wantStream = false;
        await response.body?.cancel().catch(() => {});
        response = await send(false, false);
        if (response.ok) break;
      }
    }

    if (TRANSIENT_HTTP_STATUSES.has(response.status) && attempt < retryDelays.length) {
      await response.body?.cancel().catch(() => {});
      // On final retry, also try non-stream if streaming gateway is returning 502/503
      if (attempt === retryDelays.length - 1 && wantStream) wantStream = false;
      await waitRetryMs(retryDelays[attempt], combinedSignal);
      continue;
    }
    break;
  }

  if (
    wantStream &&
    response.ok &&
    /^text\/event-stream/i.test(response.headers.get('content-type') || '')
  )
    return readModelStream(response, onPartial, meter?.read);

  const text = await response.text();
  if (response.ok && text.trimStart().startsWith('data:')) {
    const sseMsg = parseSseTextFallback(text, onPartial);
    if (sseMsg) {
      meter?.read({ choices: [{ message: sseMsg }], ...(sseMsg._usage ? { usage: sseMsg._usage } : {}) }, false);
      return sseMsg;
    }
  }

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    if (response.status === 404 && !payload.tools?.length) {
      const fallbackMsg = await tryResponsesFallback(provider, payload, signal, deadline).catch(() => null);
      if (fallbackMsg) return fallbackMsg;
    }
    throw Error(formatFriendlyHttpFailure(response.status, text, null));
  }
  if (!response.ok || data.error) {
    const detail = String(data.error?.message || data.title || '');
    if ((response.status === 404 || /\/responses|responses api/i.test(detail)) && !payload.tools?.length) {
      const fallbackMsg = await tryResponsesFallback(provider, payload, signal, deadline).catch(() => null);
      if (fallbackMsg) return fallbackMsg;
    }
    throw Object.assign(new Error(formatFriendlyHttpFailure(response.status, text, data)), rejectedTools(detail) ? { code:'MODEL_TOOLS_UNSUPPORTED' } : {});
  }
  const result = data.choices?.[0]?.message;
  if (!result) throw Error('模型未返回消息。');
  meter?.read(data, false);
  return result;
}
export function replyText(content) {
  const raw =
    typeof content === 'string'
      ? content
      : (content || [])
          .filter((x) => x.type === 'text')
          .map((x) => x.text)
          .join('\n');
  const parts = fromUIParts([{ type: 'text', text: raw || '' }]);
  return parts
    .map((p) => (typeof p.text === 'string' ? p.text : p.text?.value || ''))
    .join('');
}
export async function testModel(p) {
  const result = await completion(p, {
    messages: [{ role: 'user', content: 'Call studio_check with value pong.' }],
    tools: [
      {
        type: 'function',
        function: {
          name: 'studio_check',
          description: '验证工具调用',
          parameters: {
            type: 'object',
            properties: { value: { type: 'string' } },
            required: ['value'],
          },
        },
      },
    ],
    tool_choice: { type: 'function', function: { name: 'studio_check' } },
  });
  if (result.tool_calls?.[0]?.function?.name !== 'studio_check')
    throw Error('模型能回复，但没有按要求调用测试工具。');
  return { ok: true, message: '模型已响应，工具调用测试成功。' };
}
export async function attachmentParts(
  assets,
  { requireImagePixels = false, query = '', onSource = () => {} } = {},
) {
  const parts = [];
  const documentBudget=Math.floor(45000/Math.max(1,assets.filter(asset=>!asset.mime.startsWith('image/')).length));
  for (const a of assets) {
    const b = await readFile(a.path);
    if (
      /^image\/(png|jpeg|webp|gif)$/.test(a.mime) &&
      b.length <= 10 * 1024 * 1024
    ) {
      parts.push({
        type: 'image_url',
        image_url: {
          url: 'data:' + a.mime + ';base64,' + b.toString('base64'),
        },
      });
      continue;
    }
    if (requireImagePixels && a.mime.startsWith('image/')) {
      throw Error(
        '无法读取参考图「' +
          a.name +
          '」的画面。请使用 10 MiB 以内的 PNG、JPEG、WebP 或 GIF，或选择「仅作为文件」。',
      );
    }
    let s = '';
    if (/\.docx$/i.test(a.name)) {
      const { default: m } = await import('mammoth');
      s = (await m.extractRawText({ buffer: b })).value;
    } else if (/\.pdf$/i.test(a.name)) {
      const { default: parse } = await import('pdf-parse/lib/pdf-parse.js');
      s = (await parse(b)).text;
    } else if (
      /^text\//.test(a.mime) ||
      /\.(txt|md|json|csv|js|ts|html|css|xml|ya?ml)$/i.test(a.name)
    )
      s = b.toString('utf8');
    else s = '仅包含可下载附件，未提取正文。';
    const excerpt=selectDocument(s,query,documentBudget);
    onSource({assetId:a.id,name:a.name,...excerpt,text:undefined});
    parts.push({
      type: 'text',
      text: '用户上传的资料 ' + a.name + '：\n' +(excerpt.complete?'已读取全部提取正文。':'本次只提供按问题检索的片段，并未读取全文；回答须标注文件名与原文行号。')+'\n'+excerpt.text,
    });
  }
  return parts;
}
export async function pluginChat(
  provider,
  messages,
  plugins,
  onProgress,
  options = {},
) {
  return withPluginTools(
    plugins,
    async (registry) => {
      const available = Array.from(registry, (entry) => ({
        type: 'function',
        function: toolSchema(entry),
      }));
      if (options.dispatch) available.push({type:'function',function:{name:'dispatch_task',description:'执行用户要求的实际操作：生图/改图、编程、运行已保存的工作流，或生成可以播放的语音。用户说“用语音说你好”“读出来”“配音”时必须调用 speech，不要只回复文字。讨论如何操作或明确不要执行时直接回答。缺少必需素材、工作流不明确时先询问；不能编造工作流 ID 或承诺已经完成。',parameters:{type:'object',properties:{kind:{type:'string',enum:['image','comfy','code','speech','image,code','comfy,code']},prompt:{type:'string',description:'实际制作要求；speech 时填写已区分台词与演绎要求的完整演绎稿，不能朗读动作说明。遵循系统给出的当前语音引擎标签规则。'},speechSpeed:{type:'number',minimum:0.5,maximum:2,description:'speech 整体语速，默认1；局部快慢用支持的标签。'},speechVolume:{type:'number',minimum:-12,maximum:12,description:'speech 整体音量dB，默认0，仅Fish支持；不要把局部轻声变成全段降低音量。'},speechSummary:{type:'string',description:'简短说明台词的演绎安排。'},speechWarnings:{type:'array',items:{type:'string'},description:'当前语音引擎无法满足的演绎要求。'},workflowId:{type:'string',description:'comfy 时填写系统提供的已保存工作流 ID；没有明确工作流时先询问。'},voiceId:{type:'string',description:'仅在用户明确提供声音编号时填写，否则省略，使用项目默认音色。'}},required:['kind','prompt'],additionalProperties:false}}});
      for (let round = 0; round < 8; round++) {
        let m;
        try {
          onProgress?.('正在等待模型回复，收到内容后会立即显示');
          m = await completion(
            provider,
            { messages, ...(available.length ? { tools: available } : {}) },
            options,
          );
        } catch (error) {
          // Compatibility fallback is safe only before the first tool round.
          // A later rejection must not replay already-executed plugin actions.
          if (round === 0 && error.code === 'MODEL_TOOLS_UNSUPPORTED')
            error.code = 'MODEL_TOOLS_UNSUPPORTED_BEFORE_EXECUTION';
          throw error;
        }
        if (!m.tool_calls?.length) return replyText(m.content);
        const dispatch = options.dispatch && m.tool_calls.find(call=>call.function?.name==='dispatch_task');
        if (dispatch) {
          if (m.tool_calls.length !== 1) {
            // Give every proposed call a matching response while executing none.
            // The next round can read a plugin first, then dispatch separately.
            messages.push(m);
            for (const call of m.tool_calls) messages.push({role:'tool',tool_call_id:call.id,
              content:JSON.stringify({isError:true,executed:false,message:'本轮没有执行任何操作。dispatch_task 必须单独调用，不能和插件或其他调度并列。需要插件资料时，请先单独调用插件，获得结果后再单独调度。'})});
            onProgress?.('正在拆分插件查询与任务调度，本轮尚未执行');
            continue;
          }
          const args=JSON.parse(dispatch.function.arguments || '{}');
          if (!['image','comfy','code','speech','image,code','comfy,code'].includes(args.kind)) throw Error('调度步骤无效，请选择明确的任务模式。');
          if (typeof args.prompt !== 'string' || !args.prompt.trim() || args.prompt.length > 32000) throw Error('模型没有提供有效的制作内容，请补充需求后重试。');
          return {dispatch:{steps:args.kind.split(','),prompt:args.prompt,...(typeof args.workflowId==='string'?{workflowId:args.workflowId}:{}),...(typeof args.voiceId==='string'?{voiceId:args.voiceId}:{}),...Object.fromEntries(['speechSpeed','speechVolume','speechSummary','speechWarnings'].filter(key=>Object.hasOwn(args,key)).map(key=>[key,args[key]]))}};
        }
        messages.push(m);
        for (const c of m.tool_calls) {
          const content = await callPlugin(
            registry,
            c.function.name,
            JSON.parse(c.function.arguments || '{}'),
            onProgress,
          );
          messages.push({ role: 'tool', tool_call_id: c.id, content });
        }
      }
      throw Error('模型反复请求工具，请缩小本次任务。');
    },
    { ...options, onProgress },
  );
}
export function python() {
  const bundled = join(
    homedir(),
    '.cache',
    'codex-runtimes',
    'codex-primary-runtime',
    'dependencies',
    'python',
    process.platform === 'win32' ? 'python.exe' : 'bin/python3',
  );
  return (
    process.env.MOSHU_PYTHON ||
    (existsSync(bundled)
      ? bundled
      : process.platform === 'win32'
        ? 'python'
        : 'python3')
  );
}
export function worker(input, onProgress = () => {}, onObservation = () => {}) {
  const adapter = codingAdapter();
  if (input.op === 'status' && adapter.id === 'cline') return Promise.resolve({ ready: !!(input.provider?.baseUrl && input.provider?.model && adapter.installed),
    installed: adapter.installed, engine: adapter.engine, version: adapter.version, message: adapter.installed ? 'Cline 编码内核已就绪，任务将在受控工作副本中运行。' : 'Cline 编码内核依赖尚未安装。' });
  return new Promise((resolve, reject) => {
    let result,
      err = '',
      remainder = '';
    const proc = spawn(
      python(),
      [
        '-u',
        codingWorkerFile(input),
      ],
      {
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
        env: codingWorkerEnvironment(),
      },
    );
    const timer = setTimeout(() => {
      proc.kill();
      reject(Error('编码任务等待超时，已保留项目文件。'));
    }, 23 * 60000);
    function receive(line) {
      if (!line.trim()) return;
      try {
        const row = JSON.parse(line);
        if (row.progress) onProgress(String(row.progress));
        if (row.modelObservation) onObservation(row.modelObservation);
        if (row.result !== undefined) result = row.result;
        if (row.error) err = String(row.error);
      } catch {}
    }
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (data) => {
      const lines = (remainder + data).split('\n');
      remainder = lines.pop();
      lines.forEach(receive);
    });
    let log = '';
    proc.stderr.on('data', (chunk) => {
      log = (log + chunk.toString()).slice(-1100);
    });
    proc.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    proc.on('close', (code) => {
      clearTimeout(timer);
      receive(remainder);
      if (!err && code === 0 && result !== undefined) resolve(input.op === 'test' && adapter.id === 'cline' ? { ...result, engine: adapter.engine, version: adapter.version, installed: adapter.installed } : result);
      else
        reject(
          Error(
            err ||
              '编码服务退出 ' +
                code +
                ' ' +
                log.replace(/sk-[\w-]+/g, '[已隐藏]').slice(-220),
          ),
        );
    });
    proc.stdin.on('error', () => {});
    proc.stdin.end(JSON.stringify(input) + '\n');
  });
}
