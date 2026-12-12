import { randomBytes, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import {validateInpaint} from './inpaint.mjs';
import {imageSize} from 'image-size';
import {watchComfy} from './comfy-events.mjs';
import { AsyncLocalStorage } from 'node:async_hooks';
import { fetch, ProxyAgent, Agent, FormData } from 'undici';
import { translateComfyuiValidationError } from '../../public/workflow-bindings.js';
import { isImageOutput, imageOutputIssue } from '../../public/workflow-audit.js';

const scope = new AsyncLocalStorage();
export const withImageSettings = (options, fn) => scope.run(options, fn);
export function imageSettings() {
  const options = scope.getStore() || {};
  const url = options.comfyUrl ?? process.env.MOSHU_COMFY_URL ?? '';
  return {
    comfyUrl: url.replace(/\/$/, ''),
    comfyProxy:
      options.proxyUrl ??
      process.env.MOSHU_COMFY_PROXY ??
      'http://127.0.0.1:7897',
    provider: (options.baseUrl ?? 'https://image.fushengyunsuan.cn/v1').replace(
      /\/$/,
      '',
    ),
    model: options.model ?? 'gpt-image-2.6',
    modelProxy: options.modelProxyUrl ?? process.env.MOSHU_IMAGE_PROXY ?? '',
  };
}
const timeout = 15 * 60 * 1000;
const direct = new Agent({ headersTimeout: timeout, bodyTimeout: timeout });
const proxies = new Map();
function agentFor(proxy) {
  if (!proxy) return direct;
  if (!proxies.has(proxy))
    proxies.set(
      proxy,
      new ProxyAgent({
        uri: proxy,
        headersTimeout: timeout,
        bodyTimeout: timeout,
      }),
    );
  return proxies.get(proxy);
}
const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
export function imageType(bytes) {
  if (bytes.subarray(0, 8).equals(png)) return ['image/png', 'png'];
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)
    return ['image/jpeg', 'jpg'];
  if (
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  )
    return ['image/webp', 'webp'];
  throw new Error('接口返回的内容不是 PNG、JPEG 或 WebP 图片。');
}
function result(buffer, metadata) {
  const [mime, ext] = imageType(buffer);
  const dimensions = {};
  try {const size=imageSize(buffer);dimensions.width=size.width;dimensions.height=size.height;}catch {}
  return {
    buffer,
    mime,
    name: metadata.engine + '-' + randomUUID().slice(0, 8) + '.' + ext,
    metadata: { ...metadata, ...dimensions },
  };
}
async function json(response, title, secret = '') {
  let body;
  const raw = await response.text();
  try {
    body = JSON.parse(raw);
  } catch {
    if (response.status === 403 && raw.includes('工作空间已停止'))
      throw new Error(
        'Cloud Studio 工作空间已停止，请通过原应用入口重新打开。',
      );
    throw new Error(
      title + ' 返回 HTTP ' + response.status + '，响应不是 JSON。',
    );
  }
  if (!response.ok || body.error) {
    if (
      title === '提交工作流' &&
      body.node_errors &&
      Object.keys(body.node_errors).length
    ) {
      throw Object.assign(new Error(
        translateComfyuiValidationError(JSON.stringify(body.node_errors))
          .split('原始错误:')[0]
          .trim()
          .slice(0, 1300),
      ),{nodeId:Object.keys(body.node_errors)[0]});
    }
    const reason =
      body.error?.message ||
      (typeof body.error === 'string' ? body.error : body.message) ||
      'HTTP ' + response.status;
    const clean = secret
      ? String(reason).split(secret).join('[已隐藏]')
      : String(reason);
    throw new Error(title + '：' + clean.slice(0, 500));
  }
  return body;
}
function bounded(value, fallback, min, max, integer = false) {
  if (value === undefined || value === null || value === '') return fallback;
  const num = Number(value);
  if (
    !Number.isFinite(num) ||
    num < min ||
    num > max ||
    (integer && !Number.isInteger(num))
  )
    throw new Error('参数超出范围 ' + min + ' 至 ' + max + '。');
  return num;
}
export async function comfy(path, options = {}) {
  const { comfyUrl, comfyProxy } = imageSettings();
  if (!comfyUrl) throw new Error('请先设置 ComfyUI 服务地址。');
  if (!path.startsWith('/') || path.startsWith('//'))
    throw new Error('无效的 ComfyUI 路径。');
  return fetch(comfyUrl + path, {
    dispatcher: agentFor(comfyProxy),
    ...options,
    redirect: 'manual',
    signal: options.signal || AbortSignal.timeout(25000),
  });
}
let cache;
export async function catalog(signal, { refresh = false } = {}) {
  const { comfyUrl, comfyProxy } = imageSettings(),
    cacheKey = JSON.stringify([comfyUrl, comfyProxy]);
  if (!refresh && cache && cache.key === cacheKey && Date.now() - cache.at < 60000)
    return cache.value;
  const info = await json(
    await comfy('/object_info', { signal }),
    '工作流节点',
  );
  const choices =
    info.CheckpointLoaderSimple?.input?.required?.ckpt_name?.[0] || [];
  const supported = choices.filter((n) =>
    /illustrious|sdxl|sd_xl|pony|dreamshaper|realvis|juggernaut|v1[-_]5|sd15/i.test(
      n,
    ),
  );
  const checkpoint = process.env.MOSHU_COMFY_CHECKPOINT || supported[0];
  const missing = [
    'CLIPTextEncode',
    'EmptyLatentImage',
    'LoadImage',
    'ImageScale',
    'VAEEncode',
    'KSampler',
    'VAEDecode',
    'SaveImage',
  ].filter(key => !info[key]);
  const sampler = info.KSampler?.input?.required || {};
  let templateError = '';
  if (!checkpoint || !choices.includes(checkpoint)) templateError = '内置模板需要 SDXL 或 SD1.5 整合模型。';
  else if (missing.length) templateError = '内置模板缺少节点 ' + missing.join('、');
  else if (!sampler.sampler_name?.[0]?.includes('euler') || !sampler.scheduler?.[0]?.includes('normal')) templateError = '内置模板缺少所需的采样器。';
  cache = {
    key: cacheKey,
    value: { checkpoint: templateError ? null : checkpoint, checkpoints: choices, nodeTypes: Object.keys(info), templateError },
    at: Date.now(),
  };
  return cache.value;
}
export function graph(params, checkpoint, uploaded = '') {
  const {
    prompt,
    negativePrompt = '',
    width,
    height,
    seed,
    steps,
    denoise,
  } = params;
  const node = (class_type, inputs, title) => ({
    class_type,
    inputs,
    _meta: { title },
  });
  const nodes = {
    1: node('CheckpointLoaderSimple', { ckpt_name: checkpoint }, '模型'),
    2: node('CLIPTextEncode', { text: prompt, clip: ['1', 1] }, '正向提示词'),
    3: node(
      'CLIPTextEncode',
      { text: negativePrompt, clip: ['1', 1] },
      '负向提示词',
    ),
    4: uploaded
      ? node('VAEEncode', { pixels: ['9', 0], vae: ['1', 2] }, '编码参考图')
      : node('EmptyLatentImage', { width, height, batch_size: 1 }, '图像尺寸'),
    5: node(
      'KSampler',
      {
        model: ['1', 0],
        positive: ['2', 0],
        negative: ['3', 0],
        latent_image: ['4', 0],
        seed,
        steps,
        cfg: 6,
        sampler_name: 'euler',
        scheduler: 'normal',
        denoise: uploaded ? denoise : 1,
      },
      '采样',
    ),
    6: node('VAEDecode', { samples: ['5', 0], vae: ['1', 2] }, '解码'),
    7: node(
      'SaveImage',
      { images: ['6', 0], filename_prefix: 'Moshu/image' },
      '保存到作品库',
    ),
  };
  if (uploaded) {
    nodes[8] = node('LoadImage', { image: uploaded }, '参考图');
    nodes[9] = node(
      'ImageScale',
      {
        image: ['8', 0],
        upscale_method: 'lanczos',
        width,
        height,
        crop: 'center',
      },
      '调整参考图尺寸',
    );
  }
  return nodes;
}
function validateRef(ref) {
  const buffer = Buffer.from(ref.buffer || []);
  if (buffer.length > 32 * 1024 * 1024) throw new Error('参考图超过 32 MB。');
  const [mime, ext] = imageType(buffer);
  return { buffer, mime, ext };
}
async function uploadComfyReference(source, signal) {
  const ref = validateRef(source);
  const form = new FormData();
  form.set(
    'image',
    new Blob([ref.buffer], { type: ref.mime }),
    'moshu-' + randomUUID() + '.' + ref.ext,
  );
  const file = await json(
    await comfy('/upload/image', { method: 'POST', body: form, signal }),
    '参考图上传',
  );
  if (!file.name) throw new Error('远端没有返回参考图名称。');
  return [file.subfolder, file.name].filter(Boolean).join('/');
}

async function runComfy(params, options) {
  const { signal, receipt } = options;
  if (receipt) return observeComfy(receipt, options);
  if (params.workflow) {
    const prompt = structuredClone(params.workflow);
    const nodes = Object.entries(prompt);
    if (
      !nodes.length ||
      nodes.length > 400 ||
      nodes.some(
        ([id, n]) =>
          !/^[a-zA-Z0-9_.:-]{1,120}$/.test(id) ||
          !n ||
          typeof n.class_type !== 'string' ||
          !n.inputs ||
          typeof n.inputs !== 'object' ||
          Array.isArray(n.inputs),
      )
    )
      throw new Error('无效的 ComfyUI API 工作流。');
    for (const [id, node] of nodes) {
      const issue = imageOutputIssue(node);
      if (issue) throw new Error('节点 #' + id + '：' + issue);
    }
    const saveNodes = nodes
      .filter(([, n]) => isImageOutput(n))
      .map(([id]) => id);
    if (!saveNodes.length)
      throw new Error(
        '此工作流需要有 SaveImage、PreviewImage、Image Saver Simple 或标为 output_image 的图片输出节点。',
      );
    const references = params.references || [];
    validateInpaint(prompt,params.referenceNodes,references);
    const uploaded = new Map();
    for (const [id, assetId] of Object.entries(params.referenceNodes || {})) {
      const source = references.find((a) => a.id === assetId);
      if (
        !source ||
        !['LoadImage', 'LoadImageMask'].includes(prompt[id]?.class_type)
      )
        throw new Error('工作流的参考图与项目素材不匹配。');
      if (!uploaded.has(assetId))
        uploaded.set(assetId, await uploadComfyReference(source, signal));
      prompt[id].inputs.image = uploaded.get(assetId);
    }
    return submitComfy(
      prompt,
      {
        engine: 'comfy',
        mode: uploaded.size ? 'edit' : 'generate',
        source: 'infinite-canvas',
        outputNodes: saveNodes,
      },
      options,
    );
  }
  const { checkpoint, templateError } = await catalog(signal);
  if (!checkpoint) throw Error(templateError);
  const width = bounded(params.width, 768, 256, 2048, true),
    height = bounded(params.height, 768, 256, 2048, true);
  if (width % 8 || height % 8) throw new Error('图片宽高需要是 8 的倍数。');
  const steps = bounded(params.steps, 20, 1, 100, true),
    seed = bounded(
      params.seed,
      randomBytes(4).readUInt32BE(),
      0,
      Number.MAX_SAFE_INTEGER,
      true,
    );
  const denoise = bounded(params.denoise, 0.6, 0.01, 1);
  const uploaded = params.reference
    ? await uploadComfyReference(params.reference, signal)
    : '';
  const prompt = graph(
    { ...params, width, height, steps, seed, denoise },
    checkpoint,
    uploaded,
  );
  return submitComfy(
    prompt,
    {
      engine: 'comfy',
      mode: uploaded ? 'edit' : 'generate',
      model: checkpoint,
      width,
      height,
      steps,
      seed,
      denoise: uploaded ? denoise : 1,
    },
    options,
  );
}

async function submitComfy(prompt, metadata, { signal, onQueued, onProgress }) {
  const { comfyUrl, comfyProxy } = imageSettings();
  const clientId = randomUUID();
  const nodeIds = Object.keys(prompt);
  // Subscribe first: small or cached workflows can finish before POST /prompt returns.
  const close = watchComfy({ url: comfyUrl, proxy: comfyProxy, clientId, nodeIds, signal, onProgress });
  try {
    await close.ready;
    signal?.throwIfAborted();
    return await queueComfy(prompt, { ...metadata, nodeIds }, { signal, onQueued, onProgress, clientId, close });
  } finally { close(); }
}
async function queueComfy(prompt, metadata, { signal, onQueued, onProgress, clientId, close }) {
  let reply;
  try {
    reply = await comfy('/prompt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, client_id: clientId }),
      signal,
    });
  } catch {
    throw Object.assign(new Error('工作流的提交状态未知，请先核对远端队列。'), {
      code: 'SUBMISSION_UNKNOWN',
    });
  }
  if (reply.status >= 500)
    throw Object.assign(
      new Error('远端队列返回 HTTP ' + reply.status + '，请先核对工作流记录。'),
      { code: 'SUBMISSION_UNKNOWN' },
    );
  let queued;
  try {
    queued = await json(reply, '提交工作流');
  } catch (error) {
    if(error.nodeId)onProgress?.({phase:'failed',nodeId:String(error.nodeId),percent:0,message:'节点 '+error.nodeId+' 参数不符合要求'});
    if (reply.ok) error.code = 'SUBMISSION_UNKNOWN';
    throw error;
  }
  const id = queued.prompt_id;
  if (!id)
    throw Object.assign(new Error('ComfyUI 没有返回任务编号。'), {
      code: 'SUBMISSION_UNKNOWN',
    });
  const submitted = { ...metadata, promptId: id, clientId };
  onQueued?.(submitted);
  close.bindPrompt(id);
  return readComfyOutput(submitted, signal, onProgress, close.accept);
}
async function observeComfy(receipt,{signal,onProgress,progress}) {
  const {comfyUrl,comfyProxy}=imageSettings();
  const close=watchComfy({url:comfyUrl,proxy:comfyProxy,clientId:receipt.clientId,promptId:receipt.promptId,nodeIds:receipt.nodeIds,initial:progress ? {...progress,nodeId:'',current:null,total:null,phase:'running'} : undefined,signal,onProgress});
  try { return await readComfyOutput(receipt,signal,onProgress,close.accept); } finally {close();}
}
async function readComfyOutput(receipt, signal,onProgress,accept) {
  const id = receipt.promptId;
  let readFailures = 0;
  while (true) {
    await delay(1400, undefined, { signal });
    let history;
    try {
      history = await json(
        await comfy('/history/' + encodeURIComponent(id), { signal }),
        '获取生成记录',
      );
      readFailures = 0;
    } catch (error) {
      if (++readFailures >= 4 || signal.aborted) throw error;
      continue;
    }
    const item = history[id];
    if (!item) continue;
    const failure = item.status?.messages?.find(
      ([event]) =>
        event === 'execution_error' || event === 'execution_interrupted',
    );
    if (failure) accept?.({type:failure[0],data:{...failure[1],prompt_id:id}});
    if (failure || item.status?.status_str === 'error')
      throw Object.assign(
        new Error(
          'ComfyUI：' +
            String(failure?.[1]?.exception_message || '工作流执行失败').slice(
              0,
              400,
            ),
        ),
        { code: 'COMFY_EXECUTION_FAILED' },
      );
    const images = receipt.outputNodes
      ? receipt.outputNodes.flatMap(
          (node) => item.outputs?.[node]?.images || [],
        )
      : (item.outputs?.['7']?.images || []).slice(0, 1);
    if (!images.length) {
      if (item.status?.completed) throw new Error('工作流完成但没有输出图片。');
      continue;
    }
    accept?.({type:'execution_success',data:{prompt_id:id}});
    const results = [];
    for (const image of images) {
      const view = await comfy(
        '/view?' +
          new URLSearchParams({
            filename: image.filename,
            subfolder: image.subfolder || '',
            type: image.type || 'output',
          }),
        { signal },
      );
      if (!view.ok) throw new Error('获取成品失败，HTTP ' + view.status);
      results.push(result(Buffer.from(await view.arrayBuffer()), receipt));
    }
    const [first, ...additionalImages] = results;
    return { ...first, additionalImages };
  }
}
async function runModel(params, { apiKey, signal, onProgress }) {
  const { provider, model, modelProxy } = imageSettings(), modelAgent = agentFor(modelProxy);
  if (!apiKey) throw new Error('当前生图接口未填写密钥，请在模型设置中补充该接口的 API Key。');
  const refs = (
    params.references?.length
      ? params.references
      : params.reference
        ? [params.reference]
        : []
  ).map(validateRef);
  const width = bounded(params.width, 1024, 256, 4096, true),
    height = bounded(params.height, 1024, 256, 4096, true);
  const size =
    width > height ? '1536x1024' : width < height ? '1024x1536' : '1024x1024';
  const values = { model, prompt: params.prompt, n: 1, size };
  const headers = { Authorization: 'Bearer ' + apiKey };
  let body;
  if (refs.length) {
    body = new FormData();
    for (const [k, v] of Object.entries(values)) body.set(k, String(v));
    for (const ref of refs)
      body.append(
        'image',
        new Blob([ref.buffer], { type: ref.mime }),
        'reference-' + randomUUID() + '.' + ref.ext,
      );
  } else {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(values);
  }
  onProgress?.(refs.length ? '已发送参考图编辑请求' : '已发送图片生成请求');
  let response;
  try {
    response = await fetch(
      provider + '/images/' + (refs.length ? 'edits' : 'generations'),
      {
        method: 'POST',
        headers,
        body,
        signal,
        dispatcher: modelAgent,
        redirect: 'error',
      },
    );
  } catch {
    throw Object.assign(
      new Error('图片请求的提交状态未知，请核对上游记录后再决定是否重试。'),
      { code: 'SUBMISSION_UNKNOWN' },
    );
  }
  if (response.status >= 500)
    throw Object.assign(
      new Error(
        '图片服务返回 HTTP ' +
          response.status +
          '，请核对上游记录后再决定是否重试。',
      ),
      { code: 'SUBMISSION_UNKNOWN' },
    );
  if (!response.ok) await json(response, '浮生云算', apiKey);
  try {
    const payload = await json(response, '浮生云算', apiKey);
    const item = payload.data?.[0];
    let buffer;
    if (item?.b64_json)
      buffer = Buffer.from(
        item.b64_json.replace(/^data:image\/[\w+.-]+;base64,/, ''),
        'base64',
      );
    else if (item?.url) {
      const url = new URL(item.url);
      if (url.protocol !== 'https:')
        throw new Error('图片下载地址需要 HTTPS。');
      const res = await fetch(url, {
        signal,
        dispatcher: modelAgent,
        redirect: 'error',
      });
      if (!res.ok) throw new Error('下载模型成品失败，HTTP ' + res.status);
      buffer = Buffer.from(await res.arrayBuffer());
    } else throw new Error('图片接口没有返回可下载的成品。');
    return result(buffer, {
      engine: 'model',
      model,
      mode: refs.length ? 'edit' : 'generate',
      size,
      requestId: response.headers.get('x-request-id'),
    });
  } catch (error) {
    error.code = 'SUBMISSION_UNKNOWN';
    throw error;
  }
}
export async function runImage(params, options = {}) {
  if (typeof params.prompt !== 'string' || !params.prompt.trim())
    throw new Error('请输入图片描述。');
  const deadline = AbortSignal.timeout(timeout);
  const signal = options.signal
    ? AbortSignal.any([options.signal, deadline])
    : deadline;
  if (params.engine === 'model')
    return withImageSettings(options, () =>
      runModel(params, { ...options, signal }),
    );
  if (params.engine === 'comfy')
    return withImageSettings(options, () =>
      runComfy(params, { ...options, signal }),
    );
  throw new Error('未知的图片引擎。');
}
export async function imageStatus(options = {}) {
  return withImageSettings(options, async () => {
    const { provider, model, modelProxy } = imageSettings(), modelAgent = agentFor(modelProxy),
      apiKey = options.apiKey;
    const state = {
      configured: !!apiKey,
      model,
      baseUrl: provider,
      available: false,
    };
    const providerCheck = async () => {
      if (!apiKey) return state;
      try {
        const resp = await fetch(provider + '/models', {
          headers: { Authorization: 'Bearer ' + apiKey },
          dispatcher: modelAgent,
          signal: AbortSignal.timeout(12000),
          redirect: 'error',
        });
        const body = await json(resp, '模型目录', apiKey);
        state.available =
          Array.isArray(body.data) && body.data.some((m) => m.id === model);
        if (!state.available) state.error = '模型目录没有返回指定模型。';
      } catch (error) {
        state.error = error.message;
      }
      return state;
    };
    const comfyCheck = async () => {
      try {
        return {
          available: true,
          ...(await catalog(AbortSignal.timeout(10000), {refresh:true})),
        };
      } catch (error) {
        return { available: false, error: error.message };
      }
    };
    const [providerState, comfyState] = await Promise.all([
      providerCheck(),
      comfyCheck(),
    ]);
    return { model: providerState, comfy: comfyState };
  });
}
