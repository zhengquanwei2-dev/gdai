const escape = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[c]);

const kinds = {
  image: {
    name: '图片创作',
    icon: 'image',
    view: 'image',
    link: '打开图像工作台',
    runningHint: '小枢正在构图绘制，成图将实时呈现在这里',
  },
  comfy: {
    name: '工作流',
    icon: 'workflow',
    view: 'workflow',
    link: '查看工作流',
    runningHint: '工作流画布正在按节点执行，成图将显示在这里',
  },
  code: {
    name: '编程任务',
    icon: 'code-xml',
    view: 'code',
    link: '进入编程工作区',
    runningHint: '小枢正在编写与校验项目文件',
  },
  speech: {
    name: '语音回复',
    icon: 'audio-lines',
    view: 'speech',
    link: '打开配音工作台',
    runningHint: '小枢正在合成自然语音',
  },
};

const statuses = {
  queued: '排队中',
  running: '生成中',
  done: '已完成',
  failed: '未完成',
  stopped: '已停止',
  cancelled: '已取消',
  uncertain: '需要核对',
};

const waveHeights = [7, 13, 21, 11, 26, 17, 9, 23, 15, 28, 12, 19, 25, 10, 16, 22, 13, 27, 18, 11, 20, 14];

function localAssetUrl(value) {
  return typeof value === 'string' && /^\/api\/projects\/[^/]+\/assets\//.test(value) && !/[\r\n]/.test(value)
    ? value
    : '';
}

function formatClock(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function fileExtBadge(filePath) {
  const clean = String(filePath || '').trim();
  const base = clean.split('/').pop() || clean;
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) return { ext: 'FILE', tone: 'neutral', name: base, dir: '' };
  const ext = base.slice(dot + 1).toUpperCase().slice(0, 5);
  const dir = clean.includes('/') ? clean.slice(0, clean.lastIndexOf('/')) : '';
  const tone =
    ext === 'HTML' || ext === 'HTM'
      ? 'html'
      : ext === 'CSS' || ext === 'SCSS'
        ? 'css'
        : ext === 'JS' || ext === 'MJS' || ext === 'JSX'
          ? 'js'
          : ext === 'TS' || ext === 'TSX'
            ? 'ts'
            : ext === 'JSON'
              ? 'json'
              : 'neutral';
  return { ext, tone, name: base, dir };
}

export function renderChatAction(task, project, { icon = () => '', playback = {} } = {}) {
  const steps = task.actionKinds?.length
    ? task.actionKinds
    : [task.requestedMode].filter((k) => kinds[k]);
  if (!steps.length) return '';
  const kind = kinds[task.step] ? task.step : steps.at(-1);
  const info = kinds[kind];
  if (!info) return '';

  const active = ['queued', 'running'].includes(task.state);
  const assets = (task.assetIds || [])
    .map((aid) => (project.assets || []).find((a) => a.id === aid))
    .filter(Boolean);
  const images = assets.filter((a) => a.mime?.startsWith('image/'));
  const pid = encodeURIComponent(project.id);
  const id = escape(task.id);
  const speech = task.speechTask;
  const latestStep = task.steps?.length ? String(task.steps.at(-1)?.label || '').trim() : '';

  const href =
    '#/project/' +
    pid +
    '/' +
    info.view +
    (kind === 'comfy'
      ? '?task=' +
        encodeURIComponent(task.id) +
        (task.workflow?.id ? '&library=' + encodeURIComponent(task.workflow.id) : '')
      : '');
  const nav = `<a class="ca-jump" href="${escape(href)}"><span>${info.link}</span>${icon('arrow-up-right')}</a>`;

  let body = '';
  let extraFooterActions = '';

  if (kind === 'speech') {
    const available = !!speech && speech.state === 'done' && assets.some((a) => a.mime?.startsWith('audio/'));
    const isCurrentTrack = !!speech?.id && playback.taskId === speech.id;
    const playing = isCurrentTrack && ['playing', 'buffering'].includes(playback.state);
    const buffering = isCurrentTrack && playback.state === 'buffering';
    const ratio =
      isCurrentTrack && Number.isFinite(playback.duration) && playback.duration > 0
        ? Math.max(0, Math.min(1, (playback.currentTime || 0) / playback.duration))
        : 0;
    const timeLabel =
      isCurrentTrack && Number.isFinite(playback.duration) && playback.duration > 0
        ? `${formatClock(playback.currentTime || 0)} / ${formatClock(playback.duration)}`
        : available
          ? '点击试听语音'
          : active
            ? '声线合成中…'
            : '语音暂不可用';
    const primaryLabel = available
      ? buffering
        ? '缓冲中'
        : playing
          ? '暂停'
          : '播放语音'
      : active
        ? '正在合成语音'
        : '语音未就绪';

    const bars = waveHeights
      .map((h, i) => {
        const played = ratio > 0 && i / waveHeights.length <= ratio;
        return `<i class="${played ? 'is-played' : ''}" style="--bar:${h}px;--delay:${(i % 10) * 55}ms"></i>`;
      })
      .join('');

    const transcriptText = speech?.text || '';
    const charCount = transcriptText ? transcriptText.trim().length : 0;

    body = `<div class="ca-voice ${playing ? 'is-playing' : ''} ${active ? 'is-synthesizing' : ''}">
      <button type="button" class="ca-voice-play ${playing ? 'is-playing' : ''}" data-action="chat-play-speech" data-id="${id}" title="${playing ? '暂停语音' : '播放语音'}" ${available ? '' : 'disabled'}>
        <span class="ca-voice-orb">${icon(playing ? 'pause' : active || buffering ? 'loader-circle' : 'play')}</span>
        <span class="ca-voice-meta">
          <strong data-ca-voice-label>${primaryLabel}</strong>
          <small data-ca-voice-time>${escape(timeLabel)}</small>
        </span>
        <span class="ca-wave ${playing ? 'is-playing' : ''} ${active ? 'is-synthesizing' : ''}" data-ca-wave aria-hidden="true">${bars}</span>
      </button>
      <div class="ca-voice-tools">
        ${available ? `<a class="ca-icon-btn ca-download" href="/api/projects/${pid}/speech/${encodeURIComponent(speech.id)}/audio" download="小枢语音.mp3" aria-label="下载语音" title="下载语音">${icon('download')}</a>` : ''}
        ${transcriptText ? `<button type="button" class="ca-icon-btn" data-action="copy-chat-transcript" data-id="${id}" aria-label="复制配音文案" title="复制配音文案">${icon('copy')}</button>` : ''}
      </div>
    </div>${transcriptText ? `<details class="ca-transcript"><summary><span>查看配音文案</span><em>${charCount} 字</em></summary><p>${escape(transcriptText)}</p></details>` : ''}`;
  } else if (kind === 'code') {
    const files = (task.changedFiles || []).filter((f) => typeof f === 'string');
    const shownFiles = files.slice(0, 8);
    const overflowCount = Math.max(0, files.length - shownFiles.length);
    const headingText = active
      ? '正在编写项目文件'
      : files.length
        ? `已更新 ${files.length} 个文件`
        : task.state === 'done'
          ? '代码任务已完成'
          : '项目代码';

    const skeleton =
      active && !files.length
        ? `<div class="ca-code-lines" aria-hidden="true">
            <div class="ca-code-line"><span></span><i></i></div>
            <div class="ca-code-line"><span></span><i class="is-mid"></i><b class="ca-caret"></b></div>
            <div class="ca-code-line"><span></span><i class="is-short"></i></div>
          </div>`
        : '';

    const fileList = shownFiles.length
      ? `<ul class="ca-file-list">${shownFiles
          .map((file) => {
            const meta = fileExtBadge(file);
            return `<li><button type="button" class="ca-file-chip" data-action="open-code-file" data-path="${escape(file)}" title="在编程工作区打开 ${escape(file)}"><span class="ca-file-ext is-${meta.tone}">${escape(meta.ext)}</span><span class="ca-file-path"><strong>${escape(meta.name)}</strong>${meta.dir ? `<small>${escape(meta.dir)}</small>` : ''}</span>${icon('arrow-up-right')}</button></li>`;
          })
          .join('')}${overflowCount ? `<li class="ca-file-more">+ 其余 ${overflowCount} 个文件</li>` : ''}</ul>`
      : '';

    const liveTicker =
      active && latestStep
        ? `<div class="ca-live-ticker"><span class="ca-pulse-dot" aria-hidden="true"></span><span>${escape(latestStep)}</span></div>`
        : '';

    body = `<div class="ca-code-body ${active ? 'is-running' : ''}">
      <div class="ca-code-chrome">
        <span class="ca-win-dots" aria-hidden="true"><i></i><i></i><i></i></span>
        <div class="ca-code-top">${icon('terminal')}<span>${escape(headingText)}</span></div>
        ${files.length ? `<span class="ca-code-count">${files.length} 文件</span>` : active ? '<span class="ca-code-live">LIVE</span>' : ''}
      </div>
      ${skeleton}
      ${fileList}
      ${liveTicker}
    </div>`;

    if (task.versionId) {
      extraFooterActions += `<button type="button" class="ca-pill-btn is-primary" data-action="open-version" data-id="${escape(task.versionId)}">${icon('eye')}<span>预览作品</span></button>`;
    } else if (project.codeDraft?.taskId === task.id && project.draftPreviewUrl) {
      extraFooterActions += `<button type="button" class="ca-pill-btn" data-action="view-draft">${icon('eye')}<span>查看草稿</span></button>`;
    }
  } else {
    const firstImg = images[0];
    if (images.length) {
      const gridClass = images.length === 1 ? 'is-single' : 'is-grid';
      const thumbs = images
        .map(
          (asset) => `<div class="ca-image-frame">
            <button type="button" class="ca-image-open" data-action="inspect-asset" data-id="${escape(asset.id)}" aria-label="查看生成图片 ${escape(asset.name)}">
              <img src="${escape(localAssetUrl(asset.url))}" alt="${escape(asset.name || '生成结果')}" loading="lazy">
              <span class="ca-image-hover-hint" aria-hidden="true">${icon('maximize-2')}<span>放大查看</span></span>
            </button>
          </div>`,
        )
        .join('');
      const quickBar = firstImg
        ? `<div class="ca-media-actions">
            <button type="button" class="ca-mini-btn" data-action="inspect-asset" data-id="${escape(firstImg.id)}">${icon('maximize-2')}<span>放大</span></button>
            <button type="button" class="ca-mini-btn" data-action="reuse" data-view="image" data-id="${escape(firstImg.id)}">${icon('wand-sparkles')}<span>继续改图</span></button>
            <button type="button" class="ca-mini-btn" data-action="reuse" data-view="workflow" data-id="${escape(firstImg.id)}">${icon('workflow')}<span>用于工作流</span></button>
            ${localAssetUrl(firstImg.url) ? `<a class="ca-mini-btn" href="${escape(localAssetUrl(firstImg.url))}" download="${escape(firstImg.name || 'moshu-image.png')}">${icon('download')}<span>下载</span></a>` : ''}
          </div>`
        : '';
      body = `<div class="ca-images ${gridClass}">${thumbs}</div>${quickBar}`;
    } else if (active) {
      const subText =
        kind === 'comfy' && task.progress?.nodeId
          ? `正在执行节点 #${task.progress.nodeId}`
          : latestStep || info.runningHint;
      body = `<div class="ca-image-placeholder" role="status">
        <div class="ca-easel-aurora" aria-hidden="true"></div>
        <div class="ca-easel-orb" aria-hidden="true">
          <span class="ca-easel-ring"></span>
          ${icon(kind === 'comfy' ? 'workflow' : 'sparkles')}
        </div>
        <strong class="ca-easel-title">${kind === 'comfy' ? '工作流画布运行中…' : '正在绘制作品…'}</strong>
        <span class="ca-easel-sub">${escape(subText)}</span>
      </div>`;
    }
    if (task.workflow?.name) {
      body = `<div class="ca-workflow-banner">${icon('workflow')}<p class="ca-workflow-name">${escape(task.workflow.name)}</p></div>` + body;
    }
  }

  const pct =
    typeof task.progress?.percent === 'number' && Number.isFinite(task.progress.percent)
      ? Math.max(0, Math.min(100, task.progress.percent))
      : null;

  const progress = active
    ? `<div class="ca-progress-wrap">
        <div class="ca-progress" role="progressbar" aria-label="${info.name}进度" ${pct !== null ? `aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"` : ''}>
          <i ${pct !== null ? `style="width:${pct}%"` : 'class="is-indeterminate"'}></i>
        </div>
        ${pct !== null ? `<div class="ca-progress-meta"><span>${task.progress?.estimated ? '节点完成比例' : '当前进度'}${task.progress?.nodeId ? ' · 节点 ' + escape(task.progress.nodeId) : ''}</span><strong>${Math.round(pct)}%</strong></div>` : ''}
      </div>`
    : '';

  const controls = active
    ? `<button type="button" class="ca-pill-btn is-stop" data-action="stop-task" data-id="${id}" ${task.stopping ? 'disabled' : ''}>${icon('square')}<span>${task.stopping ? '正在停止…' : '停止任务'}</span></button>`
    : ['failed', 'stopped', 'cancelled'].includes(task.state)
      ? `<button type="button" class="ca-pill-btn is-retry" data-action="retry" data-id="${id}">${icon('rotate-cw')}<span>重试任务</span></button>`
      : task.state === 'uncertain'
        ? `<button type="button" class="ca-pill-btn is-warn" data-action="recover-image" data-id="${id}">${icon('sparkles')}<span>核对并找回结果</span></button>`
        : '';

  const stepItems = task.steps?.length ? task.steps.slice(-12) : [];
  const history = stepItems.length
    ? `<details class="ca-history"><summary><span>执行记录</span><em>${stepItems.length} 步</em></summary><ol>${stepItems
        .map(
          (step, idx) =>
            `<li class="${active && idx === stepItems.length - 1 ? 'is-current' : 'is-done'}">${escape(step.label)}</li>`,
        )
        .join('')}</ol></details>`
    : '';

  const activeIdx = steps.indexOf(kind);
  const pipeline =
    steps.length > 1
      ? `<div class="ca-pipeline" aria-label="多阶段协作流程">${steps
          .map((s, idx) => {
            const st =
              task.state === 'done' || (activeIdx >= 0 && idx < activeIdx)
                ? 'is-done'
                : idx === activeIdx && active
                  ? 'is-active'
                  : '';
            const label = kinds[s]?.name || s;
            return `<span class="ca-pipe-step ${st}">${st === 'is-done' ? icon('check') : ''}${escape(label)}</span>${idx < steps.length - 1 ? '<span class="ca-pipe-arrow" aria-hidden="true">→</span>' : ''}`;
          })
          .join('')}</div>`
      : '';

  const statusText = task.stopping ? '正在停止' : statuses[task.state] || task.state;
  const statusIcon = active
    ? '<i class="ca-status-dot" aria-hidden="true"></i>'
    : task.state === 'done'
      ? icon('check')
      : ['failed', 'uncertain'].includes(task.state)
        ? icon('circle-alert')
        : '';

  const cleanMsg = String(task.message || '').trim();
  const showMessage =
    cleanMsg &&
    (task.state === 'failed' ||
      task.state === 'uncertain' ||
      (cleanMsg !== statusText && cleanMsg !== '已完成' && cleanMsg !== '已排队'));

  const speechAttr = kind === 'speech' && speech?.id ? ` data-speech-id="${escape(speech.id)}"` : '';

  return `<section class="chat-action-card ca-${kind}" data-task="${id}" data-state="${escape(task.state)}"${speechAttr} aria-label="${info.name}">
    <header>
      <span class="ca-kind"><span class="ca-kind-badge">${icon(info.icon)}</span><span>${info.name}</span></span>
      <span class="ca-status ${active ? 'is-active' : 'is-' + escape(task.state)}">${statusIcon}<span>${escape(statusText)}</span></span>
    </header>
    ${pipeline}
    ${body}
    ${progress}
    ${showMessage ? `<p class="ca-message" ${task.state === 'failed' ? 'role="alert"' : ''}>${escape(cleanMsg)}</p>` : ''}
    ${history}
    <footer>${nav}<div class="ca-footer-ops">${extraFooterActions}${controls}</div></footer>
  </section>`;
}
