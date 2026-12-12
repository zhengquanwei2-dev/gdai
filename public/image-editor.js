import { imageRecipe, compareImages } from './image-inspect.js';
import { openAssetPicker } from './fusion/fusion.js';
export function mountImageEditor(root, ctx) {
  const examples = [
    ['青瓷静物', '一只哑光天青色陶瓷茶杯，置于温润浅灰石台上，晨间柔和窗光斜照，细腻釉面质感，极简东方静物摄影。'],
    ['品牌海报', '为一家独立精品咖啡馆设计横版品牌海报，墨翠绿与暖玉白配色，手工棉纸纹理，咖啡豆与手冲壶精致构图，上方留白。'],
    ['故事插画', '温暖安静的夜晚，小机器人坐在屋顶仰望星空，远方城市灯火柔和闪烁，电影级光影层次，治愈绘本插画。'],
    ['宋式空间', '宋代极简木构茶室，原木长案配一枝枯荷青瓷瓶，宣纸格栅透出柔和日光，空气静谧通透，建筑室内摄影。'],
    ['微距光影', '晨露凝结在翠绿茶芽上的极近微距特写，浅景深金色散景光斑，晶莹水珠折射微光，高级商业广告质感。'],
    ['电影人像', '雨夜霓虹街角电影感肖像，柔和青金双色轮廓光，胶片颗粒克制细腻，浅景深背景虚化，故事氛围浓郁。'],
  ];
  const projectId = ctx.project.id;
  const base = '/api/projects/' + encodeURIComponent(projectId);
  const realm = (name) =>
    '/studio/model/api/' + name + '?project=' + encodeURIComponent(projectId);
  const localKey = 'moshu.image-editor.v1.' + projectId;
  const dimensions = {
    square: [1024, 1024],
    wide: [1536, 1024],
    tall: [1024, 1536],
  };
  const esc = (value) =>
    String(value ?? '').replace(
      /[&<>"']/g,
      (c) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        })[c],
    );
  const ico = (name) =>
    `<svg class="icon" aria-hidden="true"><use href="/vendor/lucide/icons.svg#${name}"></use></svg>`;
  const by = (name) => root.querySelector('[data-img="' + name + '"]');
  const pressed = (yes) => (yes ? 'true' : 'false');
  const api = ctx.api;
  const controller = new AbortController();
  const signal = controller.signal;
  let project = ctx.project;
  let templates = [],
    sessions = [],
    timer,
    progressTimer,
    genStartedAt = 0,
    uploading = false,
    submitting = false,
    libraryBusy = false,
    busy = false;
  let fillUndo = null;
  const editableKeys = ['prompt', 'fixed', 'negative', 'count', 'size', 'refs', 'edit'];
  let draft = {};
  let previousDraft = null;
  try {
    if (!ctx.draft?.data)
      previousDraft = JSON.parse(sessionStorage.getItem(localKey));
    draft = structuredClone(ctx.draft?.data ?? previousDraft ?? {});
  } catch {}
  if (!draft.prompt && ctx.initialPrompt) draft.prompt = ctx.initialPrompt;
  if (!Object.hasOwn(dimensions, draft.size)) draft.size = 'square';
  if (![1, 2, 4].includes(draft.count)) draft.count = 1;
  draft.refs = Array.isArray(draft.refs) ? draft.refs : [];
  draft.edit = !!draft.edit;
  const incoming = ctx.initialAsset?.id || ctx.initialAssetId;
  if (incoming) {
    draft.refs = [incoming];
    draft.edit = true;
  }
  let comparing = '';
  let galleryLimit = 40;
  let stageTone = 'atelier';
  try {
    const savedTone = localStorage.getItem('moshu:image-stage-tone');
    if (['atelier', 'darkroom', 'checker'].includes(savedTone)) stageTone = savedTone;
  } catch {}
  let selected = incoming || draft.selected || '';
  const isImage = (a) => a && /^image\/(?:png|jpeg|webp)$/i.test(a.mime);
  const images = () => (project.assets || []).filter(isImage);
  const asset = (id) => images().find((a) => a.id === id);
  const save = () => {
    const snapshot = { ...draft, selected };
    ctx.saveDraft?.(snapshot);
    try {
      sessionStorage.setItem(localKey, JSON.stringify(snapshot));
    } catch {}
  };
  const errorText = (e) => e?.message || '操作未完成，请重试。';
  const status = (value, error = false) => {
    if (signal.aborted) return;
    by('status').textContent = value;
    by('status').classList.toggle('error', error);
  };
  const nameOf = (a) =>
    a.metadata?.prompt?.split('\n')[0] || a.name || '项目图片';
  const sourceOf = (a) =>
    ['comfy', 'model'].includes(a.metadata?.engine)
      ? a.metadata.engine === 'comfy'
        ? '工作流生成'
        : '模型生成'
      : '项目素材';
  const filterMode = (a) =>
    draft.filter === '生成'
      ? !!a.metadata?.engine
      : draft.filter === '上传'
        ? !a.metadata?.engine
        : true;
  const latest = () =>
    [...images()].reverse().find((a) => a.metadata?.engine) || images().at(-1);
  const busyTask = () =>
    (project.tasks || []).find((t) => ['running', 'queued'].includes(t.state) && (t.requestedMode==='image'||t.step==='image'));
  const waitingForAssets = (t) =>
    t?.state === 'done' && t.assetIds?.some((id) => !asset(id));
  const incompleteBatch = () => {
    const batch =
      project.tasks.find((t) => t.id === draft.taskId) ||
      [...project.tasks].reverse().find((t) => t.imageBatch);
    return batch?.imageBatch &&
      ['failed', 'uncertain', 'stopped'].includes(batch.state) &&
      batch.id !== draft.skippedBatch
      ? batch
      : null;
  };
  const removeEvents = () => {
    clearTimeout(timer);
    clearInterval(progressTimer);
    controller.abort();
  };
  ctx.signal?.addEventListener('abort', removeEvents, { once: true });
  root.innerHTML = `<section class="im-editor">
    <form class="im-controls" data-img="form">
      <div class="im-control-heading">
        <div class="im-title-stack">
          <span class="fusion-eyebrow">IMAGE ATELIER</span>
          <div class="im-title-row"><span class="im-heading-icon">${ico('wand-sparkles')}</span><h1>图像创作</h1></div>
        </div>
        <div class="im-character-slot" data-character-slot></div>
      </div>
      <div class="im-modes" role="group" aria-label="创作方式">
        <button type="button" data-imact="generate-mode">${ico('sparkles')}文生图</button>
        <button type="button" data-imact="edit-mode">${ico('replace')}参考图编辑</button>
      </div>
      <label class="im-field im-model-field"><span class="im-field-label">${ico('cpu')}生图模型</span><select data-img="provider-model" aria-label="本次生图模型"><option value="">使用项目 / 全局默认</option></select></label>
      <div class="im-field im-reference" data-img="ref-block" hidden>
        <div class="im-line"><strong>参考图</strong><small data-img="ref-count"></small></div>
        <div class="im-ref-dropzone" data-img="dropzone">
          <div class="im-ref-list" data-img="refs"></div>
          <p class="im-ref-hint" data-img="ref-hint">拖入图片到此处，或从项目资源库选取（最多 8 张）</p>
          <div class="im-ref-actions"><button type="button" data-imact="refs">${ico('images')}从资源库选取</button><button type="button" data-imact="upload">${ico('upload')}上传图片</button></div>
        </div>
        <input type="file" accept="image/png,image/jpeg,image/webp" multiple data-img="file" hidden>
        <div class="im-picker" data-img="picker" hidden></div>
      </div>
      <div class="im-field im-prompt-field">
        <div class="im-line">
          <label for="im-prompt-${esc(projectId)}"><strong data-img="prompt-label">画面描述</strong></label>
          <div class="im-prompt-meta"><small data-img="prompt-count">0 字</small><button type="button" class="im-clear-btn" data-imact="clear-prompt" title="清空描述" aria-label="清空画面描述" hidden>${ico('x')}清空</button></div>
        </div>
        <textarea id="im-prompt-${esc(projectId)}" data-img="prompt" rows="7" maxlength="28000"></textarea>
      </div>
      <div class="im-example-prompts" aria-label="描述示例"><span class="im-example-lead">灵感词条</span>${examples.map(([label],index)=>`<button type="button" data-imact="example" data-index="${index}">${esc(label)}</button>`).join('')}</div>
      <div class="im-fill-notice" data-img="fill-notice" hidden><span data-img="fill-message" role="status"></span><button type="button" data-imact="undo-fill">撤销填入</button></div>
      <div class="im-field">
        <div class="im-line"><strong>画幅比例</strong><small data-img="size-readout">1024 × 1024</small></div>
        <div class="im-ratios" role="group" aria-label="画幅">
        ${[
          ['square', '方形', '1:1'],
          ['wide', '横幅', '3:2'],
          ['tall', '竖幅', '2:3'],
        ]
          .map(
            ([key, label, ratio]) =>
              `<button type="button" data-imact="size" data-value="${key}" aria-label="${label} ${ratio}"><i class="im-ratio-box ${key}"></i><span>${label}<small>${ratio}</small></span></button>`,
          )
          .join('')}
        </div>
      </div>
      <details class="im-extra"><summary>${ico('sliders-horizontal')}更多设置${ico('chevron-down')}</summary>
        <div class="im-extra-inner">
          <div class="im-extra-grid">
            <label class="im-field"><strong>生成张数</strong><select data-img="count"><option value="1">1 张</option><option value="2">2 张</option><option value="4">4 张</option></select></label>
            <label class="im-field"><strong>项目模板</strong><select data-img="templates"></select></label>
          </div>
          <label class="im-field"><strong>固定提示词</strong><textarea data-img="fixed" rows="4" maxlength="1500" placeholder="每次生成都使用的风格或要求"></textarea></label>
          <label class="im-field"><strong>排除内容</strong><textarea data-img="negative" rows="4" maxlength="1500" placeholder="希望避免的画面元素"></textarea></label>
          <div data-img="save-template" class="im-save-template" hidden><input data-img="template-name" maxlength="80" placeholder="模板名称" aria-label="模板名称"><button type="button" data-imact="confirm-template">保存</button></div>
          <button class="im-link" data-imact="save-template" type="button">${ico('book-marked')}将当前描述存为模板</button>
          <div data-img="legacy" hidden><label class="im-field"><strong>以前的生图记录</strong><select data-img="sessions"></select></label><div data-img="history"></div></div>
        </div>
      </details>
      <div class="im-submit-wrap">
        <button class="im-submit" type="submit" data-img="submit" aria-describedby="im-submit-help-${esc(projectId)}"></button>
        <p class="im-submit-help" data-img="submit-help" id="im-submit-help-${esc(projectId)}" role="status"></p>
        <p class="im-status" data-img="status" role="status" aria-live="polite"></p>
      </div>
      <div data-img="recovery" class="im-recovery" hidden>
        <p data-img="batch-info"></p>
        <div class="im-ref-actions">
          <button type="button" data-imact="import-result">导入已生成的原图</button>
          <button type="button" data-imact="check-missing">核对生成结果</button>
          <button type="button" data-imact="new-batch">另开一批</button>
        </div>
        <div data-img="confirm-result" hidden>
          <p>请先查看模型服务的生成记录。如果这张图已生成，请导入原图；确认没有生成，可以继续剩余张数。</p>
          <button type="button" class="button" data-imact="confirmed-missing">已核对未生成，继续本批</button>
        </div>
        <input type="file" accept="image/png,image/jpeg,image/webp" data-img="recovered-file" hidden>
      </div>
    </form>
    <div class="im-visual">
      <div class="im-preview-heading">
        <div class="im-preview-title">
          <span class="fusion-eyebrow">EXHIBITION STAGE</span>
          <div class="im-preview-title-row"><h2>图像预览</h2><span class="im-stage-index" data-img="stage-index" hidden></span></div>
        </div>
        <div class="im-preview-controls">
          <span class="im-model-pill" data-img="model"></span>
          <div class="im-stage-tones" role="group" aria-label="预览舞台背景">
            <button type="button" data-imact="stage-tone" data-tone="atelier" aria-pressed="${pressed(stageTone === 'atelier')}" title="展厅柔和底色">展厅</button>
            <button type="button" data-imact="stage-tone" data-tone="darkroom" aria-pressed="${pressed(stageTone === 'darkroom')}" title="暗房高对比底色">暗房</button>
            <button type="button" data-imact="stage-tone" data-tone="checker" aria-pressed="${pressed(stageTone === 'checker')}" title="透明棋盘底色">棋盘</button>
          </div>
        </div>
      </div>
      <div class="im-stage-shell">
        <button type="button" class="im-stage-nav im-stage-prev" data-imact="prev-image" aria-label="上一张图片" title="上一张 (←)" hidden>${ico('arrow-left')}</button>
        <div class="im-stage" data-img="stage" data-tone="${esc(stageTone)}"></div>
        <button type="button" class="im-stage-nav im-stage-next" data-imact="next-image" aria-label="下一张图片" title="下一张 (→)" hidden>${ico('arrow-right')}</button>
      </div>
      <div data-img="asset-tools" class="im-asset-tools"></div>
      <section class="im-gallery">
        <div class="im-gallery-heading">
          <div class="im-gallery-title"><h3>项目图片 <small data-img="image-count"></small></h3></div>
          <div class="im-gallery-controls">
            <div class="im-filter-pills" role="group" aria-label="快捷筛选图片">
              <button type="button" data-imact="filter-pill" data-value="全部" aria-pressed="true">全部</button>
              <button type="button" data-imact="filter-pill" data-value="生成" aria-pressed="false">生成</button>
              <button type="button" data-imact="filter-pill" data-value="上传" aria-pressed="false">上传</button>
            </div>
            <select class="sr-only-select" aria-label="筛选项目图片" data-img="filter" tabindex="-1"><option>全部</option><option>生成</option><option>上传</option></select>
          </div>
        </div>
        <div class="im-thumbs" data-img="thumbs"></div>
        <button type="button" class="button im-load-more" data-img="gallery-more" data-imact="gallery-more" hidden>加载更多图片</button>
      </section>
    </div>
  </section>`;

  root.dispatchEvent(new Event('moshu-character-slot-ready',{bubbles:true}));
  void import('./fusion/uploads.js').catch(() => {});
  function rememberFill(message) {
    fillUndo = {
      values: Object.fromEntries(editableKeys.map((key) => [key, structuredClone(draft[key])])),
      selected,
    };
    by('fill-message').textContent = message;
    by('fill-notice').hidden = false;
  }
  function submitHelp(message) {
    by('submit-help').textContent = message;
  }
  function enableSubmit() {
    const active = busyTask();
    const button = by('submit');
    const batch = incompleteBatch();
    const recovery = by('recovery');
    const busyHint = uploading ? '正在上传参考图，完成后即可生成。'
      : submitting ? '正在提交，请稍候。'
        : active ? '当前项目还有任务进行中，请等待完成。' : '';
    recovery.hidden = !batch;
    if (batch) {
      const quantity = batch.imageBatch?.quantity || draft.count;
      const saved = batch.assetIds.length,
        remaining = Math.max(0, quantity - saved);
      const unsure = batch.state === 'uncertain';
      const prompt =
        project.messages.find((m) => m.taskId === batch.id && m.role === 'user')
          ?.content || '';
      by('batch-info').textContent =
        (batch.state === 'stopped'
          ? '本批已停止，已保存 '
          : '上次任务已保存 ') +
        saved +
        '/' +
        quantity +
        ' 张。' +
        (unsure
          ? '请核对下一张是否已生成。'
          : '继续将使用原来的提示词和素材。') +
        (prompt ? '「' + prompt.slice(0, 90) + '」' : '');
      for (const action of ['import-result', 'check-missing'])
        root.querySelector('[data-imact="' + action + '"]').hidden = !unsure;
      if (!unsure) by('confirm-result').hidden = true;
      button.disabled = submitting || uploading || !!active || unsure;
      button.textContent = unsure
        ? '等待核对生成结果'
        : remaining
          ? '继续剩余 ' + remaining + ' 张'
          : '完成本批任务';
      submitHelp(busyHint || (unsure ? '请先核对上次任务的生成结果，再继续本批。' : ''));
      return;
    }
    by('confirm-result').hidden = true;
    if (waitingForAssets(project.tasks.find((t) => t.id === draft.taskId))) {
      button.disabled = true;
      button.textContent = '正在载入成品';
      submitHelp('图片已生成，正在载入成品。');
      return;
    }
    button.disabled =
      submitting ||
      uploading ||
      !!active ||
      (!draft.prompt?.trim() && !draft.fixed?.trim()) ||
      (draft.edit && !draft.refs.length);
    button.innerHTML =
      active || submitting
        ? `${ico('loader-circle')}任务进行中`
        : `${ico('sparkles')}${draft.edit ? '生成修改后的图片' : '生成图片'}${draft.count > 1 ? ' · ' + draft.count + ' 张' : ''}`;
    submitHelp(busyHint || (!draft.prompt?.trim() && !draft.fixed?.trim()
      ? '请先填写画面描述或固定提示词。'
      : draft.edit && !draft.refs.length ? '请添加至少一张参考图。' : ''));
  }
  function editorFields() {
    by('prompt').value = draft.prompt || '';
    by('fixed').value = draft.fixed || '';
    by('negative').value = draft.negative || '';
    by('count').value = String(draft.count);
    by('ref-block').hidden = !draft.edit;
    by('prompt-label').textContent = draft.edit ? '修改要求' : '画面描述';
    by('prompt').placeholder = draft.edit
      ? '想保留哪些细节，改动哪些地方？'
      : '描述画面中的主体、环境、光线和风格…';
    const len = (draft.prompt || '').trim().length;
    const countEl = by('prompt-count');
    if (countEl) countEl.textContent = len + ' 字';
    const clearBtn = root.querySelector('[data-imact="clear-prompt"]');
    if (clearBtn) clearBtn.hidden = len === 0;
    const dim = dimensions[draft.size] || dimensions.square;
    const readout = by('size-readout');
    if (readout) readout.textContent = `${dim[0]} × ${dim[1]} px`;
    for (const mode of ['generate-mode', 'edit-mode']) {
      root
        .querySelector(`[data-imact="${mode}"]`)
        .setAttribute(
          'aria-pressed',
          pressed(draft.edit === (mode === 'edit-mode')),
        );
    }
    for (const b of root.querySelectorAll('[data-imact="size"]'))
      b.setAttribute('aria-pressed', pressed(b.dataset.value === draft.size));
    updateReferences();
    enableSubmit();
  }
  function updateReferences() {
    draft.refs = draft.refs.filter((id) => asset(id));
    by('ref-count').textContent = draft.refs.length
      ? draft.refs.length + ' / 8'
      : '最多 8 张';
    const hint = by('ref-hint');
    if (hint) hint.hidden = draft.refs.length > 0;
    by('refs').innerHTML = draft.refs
      .map((id, idx) => {
        const a = asset(id);
        return `<div class="im-ref"><span class="im-ref-index">${idx + 1}</span><img src="${esc(a.url)}" alt="${esc(a.name)}"><button type="button" data-imact="remove-ref" data-id="${esc(id)}" aria-label="移除参考图 ${esc(a.name)}">${ico('x')}</button></div>`;
      })
      .join('');
    if (!by('picker').hidden) {
      by('picker').innerHTML =
        [...images()]
          .reverse()
          .map(
            (a) =>
              `<button type="button" data-imact="pick-ref" data-id="${esc(a.id)}" aria-label="${esc(a.name)}" aria-pressed="${pressed(draft.refs.includes(a.id))}"><img src="${esc(a.url)}" alt="" loading="lazy"><span>${esc(a.name)}</span></button>`,
          )
          .join('') || '<p>项目中还没有图片，可上传第一张参考图。</p>';
    }
  }
  function activeGenTask() {
    const running = busyTask();
    if (running) return running;
    const tracked = project.tasks.find((t) => t.id === draft.taskId);
    return waitingForAssets(tracked) ? tracked : null;
  }
  function imageProgressInfo() {
    const task = activeGenTask();
    const size = dimensions[draft.size];
    const qty = task?.imageBatch?.quantity || draft.count || 1;
    const saved = task?.assetIds?.length || 0;
    const startedMs =
      Date.parse(task?.startedAt || task?.createdAt || '') ||
      genStartedAt ||
      Date.now();
    const elapsedSec = Math.max(0, (Date.now() - startedMs) / 1000);
    const mins = Math.floor(elapsedSec / 60);
    const secs = Math.floor(elapsedSec % 60);
    const clock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    let pct = 6;
    let heading = draft.edit ? '正在编辑参考图' : '正在生成图片';
    let detail = '正在提交生图请求…';

    if (task && waitingForAssets(task)) {
      pct = 96;
      heading = '即将呈现成品';
      detail = '图像已生成，正在写入项目并载入预览…';
    } else if (task?.state === 'queued') {
      pct = Math.min(16, Math.round(10 + Math.min(6, elapsedSec * 0.8)));
      heading = '任务已进入队列';
      detail = task.message || '正在等待模型调度响应…';
    } else if (task?.state === 'running') {
      if (qty > 1) {
        const basePct = (saved / qty) * 86;
        const perSlot = (1 / qty) * 86 * (1 - Math.exp(-elapsedSec / 16));
        pct = Math.max(14, Math.min(93, Math.round(8 + basePct + perSlot)));
        heading = `正在生成第 ${Math.min(qty, saved + 1)} / ${qty} 张`;
      } else {
        pct = Math.max(16, Math.min(93, Math.round(16 + 77 * (1 - Math.exp(-elapsedSec / 18)))));
      }
      const backendMsg = (task.message || '').trim();
      const generic = !backendMsg || /^(进行中|正在生成图片|正在运行|已发送图片生成请求|queued|running)$/i.test(backendMsg);
      if (!generic) {
        detail = backendMsg;
      } else if (pct < 34) {
        detail = draft.edit ? '正在分析参考图结构与修改要求…' : '正在理解画面描述与构图布局…';
      } else if (pct < 64) {
        detail = '模型正在绘制主体细节与色彩层次…';
      } else if (pct < 84) {
        detail = '正在精修光影质感与画面清晰度…';
      } else {
        detail = '绘制接近尾声，正在等待模型返回图像…';
      }
    } else if (submitting) {
      pct = Math.min(12, Math.round(6 + Math.min(6, elapsedSec * 2)));
      detail = '正在提交参数并建立生成任务…';
    }

    return {
      pct,
      heading,
      detail,
      meta: `${size[0]} × ${size[1]} · ${qty} 张 · ${clock}`,
    };
  }
  function syncGeneratingStage() {
    const stage = by('stage');
    if (!stage || stage.dataset.show !== 'generating') return;
    const info = imageProgressInfo();
    const ring = stage.querySelector('[data-gen-ring]');
    if (ring) {
      const circumference = 2 * Math.PI * 44;
      ring.style.strokeDasharray = String(circumference);
      ring.style.strokeDashoffset = String(circumference * (1 - info.pct / 100));
    }
    const pctEl = stage.querySelector('[data-gen-pct]');
    if (pctEl) pctEl.textContent = `${info.pct}%`;
    const headEl = stage.querySelector('[data-gen-head]');
    if (headEl) headEl.textContent = info.heading;
    const detailEl = stage.querySelector('[data-gen-detail]');
    if (detailEl) detailEl.textContent = info.detail;
    const barEl = stage.querySelector('[data-gen-bar]');
    if (barEl) barEl.style.width = `${info.pct}%`;
    const metaEl = stage.querySelector('[data-gen-meta]');
    if (metaEl) metaEl.textContent = info.meta;
  }
  function renderArt() {
    const generating = submitting || !!activeGenTask();
    const a = asset(selected) || latest();
    selected = a?.id || '';
    const size = dimensions[draft.size];
    const stage = by('stage');
    const recipe = a ? imageRecipe(project, a) : null;
    const recipeButton = recipe?.workflowTaskId
      ? '<button type="button" data-imact="workflow-recipe">用原工作流再做一张</button>'
      : a?.metadata?.engine && recipe?.prompt
        ? '<button type="button" data-imact="recipe">' +
          (a.metadata.engine === 'comfy'
            ? '将描述带到模型生图'
            : '用这次设置再做一张') +
          '</button>'
        : '';
    const originals = (recipe?.refs || []).map(asset).filter(Boolean);
    if (generating) {
      if (!genStartedAt) genStartedAt = Date.now();
      if (stage.dataset.show !== 'generating') {
        stage.dataset.show = 'generating';
        stage.innerHTML = `<div class="im-generating-stage" style="--ratio:${size[0]}/${size[1]}" role="status" aria-live="polite">
          <div class="im-gen-aurora" aria-hidden="true"></div>
          <div class="im-gen-card">
            <div class="im-gen-dial">
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle class="im-gen-track" cx="50" cy="50" r="44"></circle>
                <circle class="im-gen-ring" data-gen-ring cx="50" cy="50" r="44"></circle>
              </svg>
              <div class="im-gen-pct" data-gen-pct>6%</div>
            </div>
            <strong class="im-gen-head" data-gen-head>正在生成图片</strong>
            <p class="im-gen-detail" data-gen-detail>正在提交生图请求…</p>
            <div class="im-gen-bar" aria-hidden="true"><span data-gen-bar style="width:6%"></span></div>
            <small class="im-gen-meta" data-gen-meta></small>
          </div>
        </div>`;
      }
      syncGeneratingStage();
      if (!progressTimer) {
        progressTimer = setInterval(() => {
          if (signal.aborted || (!submitting && !activeGenTask())) {
            clearInterval(progressTimer);
            progressTimer = null;
            return;
          }
          syncGeneratingStage();
        }, 300);
      }
    } else {
      genStartedAt = 0;
      clearInterval(progressTimer);
      progressTimer = null;
      const key =
        (selected || draft.size) +
        (comparing === selected && selected ? ':compare' : '');
      if (stage.dataset.show !== key) {
        stage.dataset.show = key;
        const ratioTag = draft.size === 'wide' ? '3:2' : draft.size === 'tall' ? '2:3' : '1:1';
        stage.innerHTML = a
          ? `<button class="im-full" type="button" data-imact="open" aria-label="查看原图 ${esc(a.name)}"><img data-reveal="decoded" src="${esc(a.url)}" alt="${esc(nameOf(a))}"></button>`
          : `<div class="im-empty-canvas"><div class="im-empty-sheet" style="--ratio:${size[0]}/${size[1]}"><span class="im-crop-mark tl"></span><span class="im-crop-mark tr"></span><span class="im-crop-mark bl"></span><span class="im-crop-mark br"></span><span class="im-empty-emblem">${ico('image')}</span><span class="im-empty-ratio">${ratioTag}</span><small>${size[0]} × ${size[1]} px</small></div><div class="im-empty-copy"><strong>画布已就绪，静候起稿</strong><p class="im-empty-caption">描述你想生成的画面，或点左侧灵感词条一键填入</p></div></div>`;
        if (a && comparing === selected && originals.length)
          compareImages(stage, a, originals);
      }
    }
    by('asset-tools').innerHTML = !a
      ? ''
      : `<div class="im-asset-card"><div class="im-asset-top"><div class="im-art-title"><strong title="${esc(nameOf(a))}">${esc(nameOf(a))}</strong><div class="im-art-badges"><span class="im-source-badge">${sourceOf(a)}</span>${a.metadata?.width && a.metadata?.height ? '<span class="im-dim-badge">' + esc(a.metadata.width) + ' × ' + esc(a.metadata.height) + '</span>' : ''}</div></div><div class="im-tool-row im-primary-tools">
      <button type="button" data-imact="open">${ico('maximize-2')}放大查看</button><button data-imact="edit" type="button" class="im-tool-accent">${ico('wand-sparkles')}继续改图</button><a href="${esc(a.url)}" download="${esc(a.name)}" aria-label="下载原图" title="下载原图">${ico('download')}下载</a><button type="button" data-imact="delete" class="asset-danger">${ico('trash-2')}删除</button></div></div><div class="im-tool-row im-secondary-tools"><span class="im-tools-label">继续使用</span>${recipeButton}${originals.length ? '<button type="button" data-imact="compare">' + (comparing === selected ? '返回成品' : '对照原图') + '</button>' : ''}<button type="button" data-imact="inpaint">${ico('palette')}局部重绘</button><button data-imact="chat" type="button">${ico('message-circle')}用于对话</button><button data-imact="code" type="button">${ico('code-xml')}用于编程</button><button data-imact="workflow" type="button">${ico('workflow')}用于工作流</button></div><details class="im-origin"><summary><span>图片来源与参数</span>${recipe.prompt ? '<button type="button" class="im-copy-prompt" data-imact="copy-recipe-prompt" title="复制这条提示词">' + ico('copy') + '复制提示词</button>' : ''}</summary><p class="im-origin-prompt">${esc(recipe.prompt || '未记录提示词')}</p><div class="im-origin-meta"><span>模型：${esc(recipe.model || '未记录')}</span><span>请求画幅：${esc(recipe.width && recipe.height ? recipe.width + ' × ' + recipe.height : '未记录')}</span><span>成品：<b data-actual-size>${esc(recipe.actualWidth && recipe.actualHeight ? recipe.actualWidth + ' × ' + recipe.actualHeight : '读取中')}</b></span><span>张数：${esc(recipe.quantity || '未记录')}</span></div><p class="im-origin-refs">参考图：${esc(originals.map((x) => x.name).join('、') || '无记录')}${recipe.workflowName ? ' · ' + esc(recipe.workflowName) : ''}</p></details></div>`;
    if (a && !recipe.actualWidth) {
      const img = new Image();
      img.onload = () => {
        if (selected === a.id && root.isConnected) {
          const label = root.querySelector('[data-actual-size]');
          if (label)
            label.textContent = img.naturalWidth + ' × ' + img.naturalHeight;
        }
      };
      img.src = a.url;
    }
    const currentFilter = draft.filter || '全部';
    by('image-count').textContent = images().length;
    by('filter').value = currentFilter;
    for (const pill of root.querySelectorAll('[data-imact="filter-pill"]')) {
      pill.setAttribute('aria-pressed', pressed(pill.dataset.value === currentFilter));
    }
    const gallery = [...images()].reverse().filter(filterMode);
    const activeIndex = a ? gallery.findIndex((item) => item.id === a.id) : -1;
    const indexBadge = by('stage-index');
    if (indexBadge) {
      indexBadge.hidden = !(activeIndex >= 0 && gallery.length > 0);
      if (!indexBadge.hidden) indexBadge.textContent = `第 ${activeIndex + 1} / ${gallery.length} 张`;
    }
    const showNav = !generating && comparing !== selected && gallery.length > 1 && activeIndex >= 0;
    const prevBtn = root.querySelector('[data-imact="prev-image"]');
    const nextBtn = root.querySelector('[data-imact="next-image"]');
    if (prevBtn) prevBtn.hidden = !showNav;
    if (nextBtn) nextBtn.hidden = !showNav;
    by('gallery-more').hidden = gallery.length <= galleryLimit;
    by('gallery-more').textContent = `加载更多图片 · 已显示 ${Math.min(galleryLimit, gallery.length)} / ${gallery.length}`;
    by('thumbs').innerHTML =
      gallery.slice(0, galleryLimit)
        .map(
          (item) =>
            `<article class="im-thumb-card ${item.id === selected ? 'is-selected' : ''}"><button type="button" class="im-thumb-select" data-imact="select" data-id="${esc(item.id)}" aria-label="${esc(item.name)}" title="${esc(nameOf(item))}" aria-pressed="${pressed(item.id === selected)}"><img src="${esc(item.url)}" alt="" loading="lazy"></button><div class="im-thumb-actions"><button type="button" data-imact="open" data-id="${esc(item.id)}" title="放大查看" aria-label="放大查看 ${esc(item.name)}">${ico('maximize-2')}</button><a href="${esc(item.url)}" download="${esc(item.name)}" title="下载" aria-label="下载 ${esc(item.name)}">${ico('download')}</a><button type="button" data-imact="delete" data-id="${esc(item.id)}" class="asset-danger" title="删除" aria-label="删除 ${esc(item.name)}">${ico('trash-2')}</button></div></article>`,
        )
        .join('') ||
      `<div class="im-gallery-empty"><span class="im-gallery-empty-icon">${ico('images')}</span><div class="im-gallery-empty-text"><strong>${images().length ? '暂无符合条件的图片' : '还没有项目图片'}</strong><span>${images().length ? '切换上方筛选项可查看其他图片' : '生成成品或上传参考图后，将自动收录到此处'}</span></div></div>`;
  }
  async function reload(incomingDoc) {
    const p = incomingDoc || (await ctx.refreshProject());
    if (signal.aborted || p?.id !== projectId) return;
    const changed =
      project.assets?.length !== p.assets?.length ||
      project.assets?.some((a, i) => a.id !== p.assets[i]?.id);
    const wasGenerating = by('stage')?.dataset.show === 'generating';
    project = p;
    if (changed || wasGenerating !== (submitting || !!activeGenTask())) {
      renderArt();
      updateReferences();
    } else if (wasGenerating) {
      syncGeneratingStage();
    }
    enableSubmit();
  }
  async function poll(incomingDoc) {
    clearTimeout(timer);
    if (signal.aborted) return;
    try {
      await reload(incomingDoc);
      if (signal.aborted) return;
      const t = project.tasks.find(
        (t) =>
          t.id === draft.taskId ||
          (draft.pending && t.requestId === draft.pending.id),
      );
      if (t) {
        draft.taskId = t.id;
        delete draft.pending;
        if (['running', 'queued'].includes(t.state)) {
          status(t.message || '正在生成图片…');
        } else if (waitingForAssets(t)) {
          // Task events can arrive before the refreshed project includes its new files.
          status('图片已生成，正在载入成品…');
          enableSubmit();
        } else {
          if (t.state === 'done' && t.assetIds?.length) {
            selected = t.assetIds.at(-1);
            const stageRect = by('stage')?.getBoundingClientRect();
            if (stageRect) {
              window.__moshuFx?.sparkle?.(
                stageRect.left + stageRect.width / 2,
                stageRect.top + stageRect.height / 2,
                18,
              );
            }
          }
          status(
            t.state === 'done'
              ? '图片已保存到当前项目。'
              : t.message || '任务未完成。',
            t.state !== 'done',
          );
          if (t.state === 'done') delete draft.taskId;
          renderArt();
          enableSubmit();
        }
        save();
      } else if (busyTask()) status(busyTask().message);
      else if (busy) {
        status('');
      }
      busy = !!busyTask();
      if (ctx.subscribeProject) return;
      if (busy) timer = setTimeout(poll, 1400);
      else if (!draft.pending) timer = setTimeout(poll, 6500);
    } catch (e) {
      if (!signal.aborted) {
        status(errorText(e), true);
        timer = setTimeout(poll, 5000);
      }
    }
  }
  async function submit() {
    if (
      submitting ||
      uploading ||
      busyTask() ||
      waitingForAssets(project.tasks.find((t) => t.id === draft.taskId))
    )
      return;
    const batch = incompleteBatch();
    if (batch) {
      if (batch.state === 'failed' || batch.state === 'stopped')
        await resumeBatch(batch);
      return;
    }
    const content = [
      draft.fixed?.trim(),
      draft.prompt?.trim(),
      draft.negative?.trim() ? '避免：' + draft.negative.trim() : '',
    ]
      .filter(Boolean)
      .join('\n');
    if (!content || (draft.edit && !draft.refs.length)) return;
    const [width, height] = dimensions[draft.size];
    const body = {
      mode: 'image',
      content,
      assetIds: draft.edit ? draft.refs : [],
      options: {
        imageEditor: true,
        ...(draft.modelSelection ? {modelSelection: {image:draft.modelSelection}} : {}),
        width,
        height,
        quantity: draft.count,
        editor: {
          prompt: draft.prompt || '',
          fixed: draft.fixed || '',
          negative: draft.negative || '',
        },
      },
    };
    const key = JSON.stringify(body);
    if (draft.pending && key !== draft.pending.key) {
      await reload();
      if (project.tasks.some((t) => t.requestId === draft.pending.id)) {
        await poll();
        return;
      }
    }
    const requestId =
      draft.pending?.key === key ? draft.pending.id : crypto.randomUUID();
    draft.pending = { id: requestId, key };
    save();
    submitting = true;
    genStartedAt = Date.now();
    enableSubmit();
    renderArt();
    status('正在提交…');
    try {
      const t = await api(base + '/messages', {
        method: 'POST',
        body: { ...body, requestId },
      });
      draft.taskId = t.id;
      delete draft.pending;
      save();
      if (!signal.aborted) await poll();
    } catch (e) {
      if (!signal.aborted) {
        status(errorText(e), true);
        // A dropped response can still mean the server accepted this request.
        try {
          await reload();
          if (project.tasks.some((t) => t.requestId === requestId))
            await poll();
        } catch {}
      }
    } finally {
      submitting = false;
      if (!signal.aborted) {
        enableSubmit();
        renderArt();
      }
    }
  }
  async function resumeBatch(batch, body = {}) {
    if (submitting || busyTask()) return;
    submitting = true;
    genStartedAt = Date.now();
    enableSubmit();
    renderArt();
    try {
      const task = await api(
        base + '/tasks/' + encodeURIComponent(batch.id) + '/retry',
        { method: 'POST', body },
      );
      draft.taskId = task.id;
      delete draft.pending;
      save();
      if (!signal.aborted) {
        by('confirm-result').hidden = true;
        await poll();
      }
    } finally {
      submitting = false;
      if (!signal.aborted) {
        enableSubmit();
        renderArt();
      }
    }
  }
  async function upload(files) {
    if (uploading) return;
    const available = 8 - draft.refs.length;
    if (files.length > available) {
      status('每次最多使用 8 张参考图。', true);
      return;
    }
    uploading = true;
    enableSubmit();
    try {
      for (const file of files) {
        if (!isImage({ mime: file.type }) || file.size > 32 * 1024 * 1024)
          throw Error('参考图需为 32 MB 以内的 PNG、JPEG 或 WebP 文件。');
        const a = await api(base + '/uploads', {
          method: 'POST',
          headers: {
            'Content-Type': file.type,
            'X-Filename': encodeURIComponent(file.name),
          },
          body: file,
        });
        if (signal.aborted) return;
        project.assets = project.assets.filter((x) => x.id !== a.id).concat(a);
        draft.edit = true;
        draft.refs.push(a.id);
        save();
        editorFields();
        renderArt();
      }
      await reload();
      status('');
    } finally {
      uploading = false;
      if (!signal.aborted) enableSubmit();
    }
  }
  function renderLibrary() {
    by('templates').innerHTML =
      '<option value="">选择提示词模板</option>' +
      templates
        .map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`)
        .join('');
    by('legacy').hidden = !sessions.length;
    by('sessions').innerHTML =
      '<option value="">选择创作记录</option>' +
      sessions
        .map((s) => `<option value="${esc(s.id)}">${esc(s.title)}</option>`)
        .join('');
  }
  async function loadHistory(id, apply = false) {
    if (!id) {
      by('history').replaceChildren();
      return;
    }
    const { conversation } = await api(
      realm('conversations/' + encodeURIComponent(id)),
      { signal },
    );
    if (signal.aborted || by('sessions').value !== id) return;
    const tasks = [...(conversation.tasks || [])].reverse();
    const applyTask = async (t) => {
      const refIds = [];
      for (const ref of t.referenceImages || []) {
        const a =
          asset(ref.id) ||
          (await api(
            realm('source-images/' + encodeURIComponent(ref.id) + '/import'),
            {
              method: 'POST',
              body: {},
              signal,
            },
          ));
        refIds.push(a.id);
      }
      if (refIds.length) await reload();
      if (signal.aborted) return;
      rememberFill('已填入历史描述和参数。');
      draft.prompt = t.prompt || '';
      draft.negative = t.negativePrompt || '';
      draft.fixed = conversation.fixedPromptEnabled
        ? conversation.fixedPrompt || ''
        : '';
      draft.count = [1, 2, 4].includes(t.quantity) ? t.quantity : 1;
      draft.size = /banner|horizontal|wechat/.test(t.size)
        ? 'wide'
        : /vertical|poster|douyin|xhs|long/.test(t.size)
          ? 'tall'
          : 'square';
      draft.refs = refIds;
      draft.edit = !!refIds.length;
      const prev = t.images?.find((i) => asset(i.id));
      if (prev) selected = prev.id;
      editorFields();
      renderArt();
      save();
    };
    const box = by('history');
    box.replaceChildren();
    for (const task of tasks) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'im-history-entry';
      b.textContent = task.prompt || '生图记录';
      b.title = '复用这次创作的描述和参数';
      b.addEventListener(
        'click',
        () => applyTask(task).catch((e) => status(errorText(e), true)),
        {
          signal,
        },
      );
      box.append(b);
    }
    if (apply && tasks[0]) await applyTask(tasks[0]);
  }
  async function handleClick(b) {
    const act = b.dataset.imact;
    const a = asset(b.dataset.id || selected);
    switch (act) {
      case 'gallery-more':
        galleryLimit += 40;
        renderArt();
        return;
      case 'clear-prompt':
        if (!draft.prompt) return;
        rememberFill('已清空画面描述，可随时撤销。');
        draft.prompt = '';
        save();
        editorFields();
        by('prompt').focus();
        return;
      case 'stage-tone': {
        const nextTone = b.dataset.tone;
        if (!['atelier', 'darkroom', 'checker'].includes(nextTone)) return;
        stageTone = nextTone;
        try { localStorage.setItem('moshu:image-stage-tone', stageTone); } catch {}
        by('stage').dataset.tone = stageTone;
        for (const btn of root.querySelectorAll('[data-imact="stage-tone"]')) {
          btn.setAttribute('aria-pressed', pressed(btn.dataset.tone === stageTone));
        }
        return;
      }
      case 'prev-image':
      case 'next-image': {
        const gallery = [...images()].reverse().filter(filterMode);
        if (gallery.length < 2) return;
        const idx = gallery.findIndex((item) => item.id === selected);
        if (idx < 0) return;
        const next = gallery[(idx + (act === 'next-image' ? 1 : -1) + gallery.length) % gallery.length];
        if (next) {
          selected = next.id;
          comparing = '';
          renderArt();
          save();
        }
        return;
      }
      case 'filter-pill':
        draft.filter = b.dataset.value || '全部';
        galleryLimit = 40;
        save();
        renderArt();
        return;
      case 'copy-recipe-prompt': {
        const promptText = a ? imageRecipe(project, a)?.prompt : '';
        if (!promptText) return;
        navigator.clipboard?.writeText(promptText).then(() => {
          b.classList.add('is-copied');
          b.innerHTML = `${ico('check')}已复制`;
          const r = b.getBoundingClientRect();
          window.__moshuFx?.sparkle?.(r.left + r.width / 2, r.top + r.height / 2, 8);
          setTimeout(() => {
            if (b.isConnected) {
              b.classList.remove('is-copied');
              b.innerHTML = `${ico('copy')}复制提示词`;
            }
          }, 1500);
        }).catch(() => {});
        return;
      }
      case 'example': {
        const example=examples[Number(b.dataset.index)];if(!example)return;
        rememberFill('已填入描述示例，可继续修改。');draft.prompt=example[1];save();editorFields();by('prompt').focus();return;
      }
      case 'undo-fill':
        if (fillUndo) {
          Object.assign(draft, fillUndo.values);
          selected = fillUndo.selected;
          fillUndo = null;
          by('fill-notice').hidden = true;
          by('templates').value = '';
          editorFields();
          renderArt();
          save();
          by('prompt').focus();
        }
        return;
      case 'check-missing':
        by('confirm-result').hidden = !by('confirm-result').hidden;
        return;
      case 'confirmed-missing': {
        const task = incompleteBatch();
        if (task?.state === 'uncertain')
          await resumeBatch(task, { confirmedMissing: true });
        return;
      }
      case 'import-result':
        by('recovered-file').click();
        return;
      case 'new-batch': {
        const task = incompleteBatch();
        if (!task || submitting || uploading || busyTask()) return;
        if (
          task.state === 'uncertain' &&
          !window.confirm(
            '这次任务的上游结果尚未确认。另开一批可能再次计费，仍要另开一批吗？',
          )
        )
          return;
        draft.skippedBatch = task.id;
        delete draft.taskId;
        delete draft.pending;
        status('');
        save();
        enableSubmit();
        return;
      }
      case 'workflow-recipe': {
        const id = a && imageRecipe(project, a).workflowTaskId;
        if (id) {
          save();
          ctx.workflowRecipe(id);
        }
        return;
      }
      case 'recipe': {
        if (!a) return;
        const q = imageRecipe(project, a);
        rememberFill('已填入这张图片的描述和参数。');
        draft.prompt = q.prompt;
        draft.fixed = q.fixed;
        draft.negative = q.negative;
        draft.refs = q.refs.filter((id) => asset(id)).slice(0, 8);
        draft.edit = !!draft.refs.length;
        draft.size =
          q.width && q.height
            ? q.width > q.height
              ? 'wide'
              : q.width < q.height
                ? 'tall'
                : 'square'
            : 'square';
        draft.count = [1, 2, 4].includes(q.quantity) ? q.quantity : 1;
        editorFields();
        save();
        status(
          q.model && q.model !== ctx.settings?.image?.model
            ? '已填入参数。原模型为 ' +
                q.model +
                '，当前使用 ' +
                ctx.settings?.image?.model +
                '。'
            : '参数已填入，可以调整后生成。',
        );
        return;
      }
      case 'compare':
        comparing = comparing === selected ? '' : selected;
        renderArt();
        return;
      case 'inpaint':
        if (a) ctx.inpaint?.(a);
        return;
      case 'edit-mode':
      case 'generate-mode':
        draft.edit = act === 'edit-mode';
        editorFields();
        break;
      case 'size':
        draft.size = b.dataset.value;
        editorFields();
        renderArt();
        break;
      case 'refs':
        if(draft.refs.length>=8) { status('每次最多使用 8 张参考图，请先移除不需要的图片。',true); break; }
        openAssetPicker({api,projectId,type:'image',max:8-draft.refs.length,signal,onSelect:async items=>{
          await reload(); if(signal.aborted)return;
          draft.refs=[...new Set([...draft.refs,...items.map(a=>a.id)])].slice(0,8);
          updateReferences();enableSubmit();save();
        }});
        break;
      case 'remove-ref':
      case 'pick-ref':
        if (draft.refs.includes(a?.id))
          draft.refs = draft.refs.filter((id) => id !== a.id);
        else if (a && draft.refs.length < 8) draft.refs.push(a.id);
        else status('每次最多使用 8 张参考图。', true);
        updateReferences();
        enableSubmit();
        break;
      case 'upload':
        by('file').click();
        break;
      case 'select':
        if (a) {
          selected = a.id;
          renderArt();
        }
        break;
      case 'open':
        if (a) (ctx.inspectAsset || ctx.openAsset)(a);
        break;
      case 'delete':
        if (a && await ctx.deleteAsset?.(a)) {
          if (signal.aborted) return;
          if (comparing === a.id) comparing = '';
          if (selected === a.id) selected = '';
          draft.refs = draft.refs.filter(id => id !== a.id);
          fillUndo = null;
          by('fill-notice').hidden = true;
          await reload();
          save();
          status('图片已删除。');
        }
        break;
      case 'edit':
        if (a) {
          draft.refs = [a.id];
          draft.edit = true;
          editorFields();
          by('prompt').focus();
        }
        break;
      case 'chat':
      case 'workflow':
      case 'code':
        if (a) {
          save();
          ctx.useAsset(a, act);
        }
        return;
      case 'save-template':
        by('save-template').hidden = !by('save-template').hidden;
        if (!by('save-template').hidden) by('template-name').focus();
        break;
      case 'confirm-template': {
        if (libraryBusy) return;
        const name = by('template-name').value.trim(),
          prompt = draft.prompt?.trim() || draft.fixed?.trim();
        if (!name || !prompt) {
          status('请填写模板名称和画面描述。', true);
          return;
        }
        libraryBusy = true;
        b.disabled = true;
        b.textContent = '保存中…';
        try {
          const { template } = await api(realm('templates/from-prompt'), {
            method: 'POST',
            body: { name, prompt },
            signal,
          });
          if (signal.aborted) return;
          templates.push(template);
          renderLibrary();
          by('save-template').hidden = true;
          by('template-name').value = '';
          status('模板已保存。');
          root.querySelector('[data-imact="save-template"]').focus();
        } finally {
          libraryBusy = false;
          if (!signal.aborted) {
            b.disabled = false;
            b.textContent = '保存';
          }
        }
        break;
      }
    }
    save();
  }
  by('template-name').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.stopPropagation();
    if (e.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    const saveButton = root.querySelector('[data-imact="confirm-template"]');
    void handleClick(saveButton).catch((error) => status(errorText(error), true));
  }, { signal });
  by('form').addEventListener(
    'submit',
    (e) => {
      e.preventDefault();
      // A template-name edit must never submit the generation form, including IME commits.
      if (document.activeElement === by('template-name')) return;
      void submit().catch((e) => status(errorText(e), true));
    },
    { signal },
  );
  root.addEventListener(
    'click',
    (e) => {
      const b = e.target.closest('[data-imact]');
      if (b && root.contains(b)) {
        if (b.dataset.imact === 'copy-recipe-prompt') {
          e.preventDefault();
          e.stopPropagation();
        }
        handleClick(b).catch((e) => status(errorText(e), true));
      }
    },
    { signal },
  );
  for (const key of ['prompt', 'fixed', 'negative'])
    by(key).addEventListener(
      'input',
      () => {
        draft[key] = by(key).value;
        if (key === 'prompt') {
          const len = draft.prompt.trim().length;
          const countEl = by('prompt-count');
          if (countEl) countEl.textContent = len + ' 字';
          const clearBtn = root.querySelector('[data-imact="clear-prompt"]');
          if (clearBtn) clearBtn.hidden = len === 0;
        }
        save();
        enableSubmit();
      },
      { signal },
    );
  const dropzone = by('dropzone');
  if (dropzone) {
    dropzone.addEventListener('dragover', (e) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      e.preventDefault();
      dropzone.classList.add('is-drag-over');
    }, { signal });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-drag-over'), { signal });
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('is-drag-over');
      const files = Array.from(e.dataTransfer?.files || []).filter((f) => isImage({ mime: f.type }));
      if (files.length) upload(files).catch((err) => status(errorText(err), true));
    }, { signal });
  }
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
    const tag = document.activeElement?.tagName;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || document.activeElement?.isContentEditable) return;
    const btn = root.querySelector(e.key === 'ArrowLeft' ? '[data-imact="prev-image"]' : '[data-imact="next-image"]');
    if (btn && !btn.hidden) {
      e.preventDefault();
      btn.click();
    }
  }, { signal });
  by('count').addEventListener(
    'change',
    () => {
      draft.count = Number(by('count').value);
      save();
      enableSubmit();
    },
    { signal },
  );
  by('filter').addEventListener(
    'change',
    () => {
      draft.filter = by('filter').value;
      galleryLimit = 40;
      save();
      renderArt();
    },
    { signal },
  );
  by('file').addEventListener(
    'change',
    () => {
      const files = Array.from(by('file').files);
      by('file').value = '';
      upload(files).catch((e) => status(errorText(e), true));
    },
    { signal },
  );
  by('recovered-file').addEventListener(
    'change',
    async () => {
      const input = by('recovered-file'),
        file = input.files[0],
        task = incompleteBatch();
      input.value = '';
      if (!file || task?.state !== 'uncertain' || uploading || submitting)
        return;
      uploading = true;
      enableSubmit();
      try {
        if (!isImage({ mime: file.type }) || file.size > 32 * 1024 * 1024)
          throw Error('请选择 32 MB 以内的 PNG、JPEG 或 WebP 图片。');
        const a = await api(base + '/uploads', {
          method: 'POST',
          body: file,
          headers: {
            'Content-Type': file.type,
            'X-Filename': encodeURIComponent(file.name),
          },
        });
        await resumeBatch(task, { assetId: a.id });
      } catch (e) {
        status(errorText(e), true);
      } finally {
        uploading = false;
        if (!signal.aborted) enableSubmit();
      }
    },
    { signal },
  );
  by('templates').addEventListener(
    'change',
    () => {
      const t = templates.find((t) => t.id === by('templates').value);
      if (t) {
        rememberFill('已填入模板描述。');
        draft.prompt = t.defaultPrompt;
        draft.negative = t.defaultNegativePrompt;
        editorFields();
        save();
        by('templates').value = '';
      }
    },
    { signal },
  );
  by('sessions').addEventListener(
    'change',
    () =>
      loadHistory(by('sessions').value).catch((e) =>
        status(errorText(e), true),
      ),
    { signal },
  );
  by('model').textContent = draft.modelSelection?.modelId || ctx.project.modelSelection?.image?.modelId || ctx.settings?.image?.model || '';
  const providerSelect=by('provider-model');
  providerSelect.addEventListener('change',()=>{
    draft.modelSelection=providerSelect.value?JSON.parse(providerSelect.value):null;
    by('model').textContent=draft.modelSelection?.modelId||ctx.project.modelSelection?.image?.modelId||ctx.settings?.image?.model||'';
    save();
  },{signal});
  api('/api/providers',{signal}).then(({providers=[]})=>{
    if(signal.aborted)return;
    for(const provider of providers.filter(p=>p.enabled!==false)) {
      const models=(provider.models||[]).filter(m=>m.capabilities?.includes('image'));
      if(!models.length)continue;
      const group=document.createElement('optgroup');group.label=provider.name;
      for(const model of models){const option=document.createElement('option');option.value=JSON.stringify({providerId:provider.id,modelId:model.id});option.textContent=model.name||model.id;group.append(option);}
      providerSelect.append(group);
    }
    providerSelect.value=draft.modelSelection?JSON.stringify(draft.modelSelection):'';
  }).catch(error=>{if(!signal.aborted)status('模型目录读取失败，可使用默认模型。'+error.message,true);});
  if (previousDraft || incoming || ctx.initialPrompt) save();
  editorFields();
  renderArt();
  renderLibrary();
  const params =
    ctx.query || new URLSearchParams(location.hash.split('?')[1] || '');
  (async () => {
    const [library, previous] = await Promise.all([
      api(realm('templates'), { signal }),
      api(realm('conversations'), { signal }),
    ]);
    if (signal.aborted) return;
    templates = library.templates || [];
    sessions = previous.conversations || [];
    renderLibrary();
    if (
      params.get('conversationId') &&
      sessions.some((s) => s.id === params.get('conversationId'))
    ) {
      by('sessions').value = params.get('conversationId');
      root.querySelector('.im-extra').open = true;
      await loadHistory(by('sessions').value, true);
    }
    const source = params.get('sourceImageId');
    if (source && /^[\w-]+$/.test(source)) {
      const a =
        asset(source) ||
        (await api(
          realm('source-images/' + encodeURIComponent(source) + '/import'),
          {
            method: 'POST',
            body: {},
            signal,
          },
        ));
      await reload();
      if (signal.aborted) return;
      draft.refs = [a.id];
      draft.edit = true;
      save();
      editorFields();
    }
  })().catch((e) => {
    if (!signal.aborted)
      status('读取模板或生图记录失败。' + errorText(e), true);
  });
  if (ctx.subscribeProject) {
    const unsub = ctx.subscribeProject((doc) => void poll(doc));
    signal.addEventListener('abort', unsub, { once: true });
    void poll(ctx.project);
  } else void poll();
  return removeEvents;
}
