const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
const seconds = (ms) =>
  Number.isFinite(ms)
    ? ms < 1000
      ? Math.round(ms) + ' ms'
      : (ms / 1000).toFixed(2) + ' 秒'
    : '未提供';
const int = (n) => n.toLocaleString('zh-CN');
const stateText = {
  done: '已完成',
  failed: '未完成',
  stopped: '已停止',
  content_filter: '内容过滤',
  running: '处理中',
  queued: '排队中',
  uncertain: '待核对',
  interrupted: '已中断',
  stop: '正常结束',
  length: '达到长度上限',
  tool_calls: '调用工具',
};
const latestLabel = (task) =>
  task.modelObservation.rounds.filter((x) => x.model).at(-1)?.model ||
  task.modelObservation.requestedModel ||
  '模型';
function usage(rounds, key) {
  const values = rounds.map((r) => r.usage?.[key]).filter(Number.isSafeInteger);
  if (!values.length) return '未提供';
  const total = values.reduce((a, b) => a + b, 0);
  return int(total) + (values.length < rounds.length ? '（部分）' : '');
}
function metric(label, value, note) {
  return (
    '<div class="model-stat"><dt>' +
    esc(label) +
    '</dt><dd>' +
    esc(value) +
    '</dd>' +
    (note ? '<small>' + esc(note) + '</small>' : '') +
    '</div>'
  );
}
export function observationDetails(task) {
  const trace = task.modelObservation,
    rounds = trace.rounds || [];
  const streaming = rounds.filter((r) => r.delivery === 'stream'),
    batch = rounds.filter((r) => r.delivery === 'batch');
  const first = streaming.find((r) => Number.isFinite(r.firstTextAt));
  const totalTime =
    trace.finishedAt && task.state !== 'running'
      ? trace.finishedAt - trace.startedAt
      : null;
  const last = rounds.at(-1);
  const rateRound = [...streaming]
    .reverse()
    .find(
      (r) =>
        Number.isSafeInteger(r.usage?.output) &&
        Number.isFinite(r.elapsedMs) &&
        r.elapsedMs > 0,
    );
  const tools = (task.steps || []).filter(
    (s) =>
      s.time >= new Date(trace.startedAt).toISOString() &&
      /^(正在调用 |工具已完成 |工具返回错误 |插件「)/.test(s.label),
  );
  const steps = [
    {
      label: '准备对话',
      detail: '读取项目上下文与所选工具。',
      time: trace.startedAt,
    },
    ...rounds.map((r, i) => ({
      label:
        (r.phase === 'routing' ? '选择任务模式' : '请求模型') +
        ' · 第 ' +
        (i + 1) +
        ' 轮',
      detail:
        r.delivery === 'stream'
          ? '流式返回'
          : r.delivery === 'batch'
            ? '整段返回'
            : r.status === 'running'
              ? '等待响应'
              : '未收到响应',
      time: r.startedAt,
    })),
    ...tools.map((s) => ({ label: s.label, time: Date.parse(s.time) })),
    ...(first ? [{ label: '收到首段文字', time: first.firstTextAt }] : []),
    ...(trace.finishedAt && !['queued', 'running'].includes(task.state)
      ? [{ label: stateText[task.state] || task.state, time: trace.finishedAt }]
      : []),
  ].sort((a, b) => a.time - b.time);
  const summaries = rounds.filter((r) => r.summary).map((r) => r.summary);
  const mode =
    streaming.length && batch.length
      ? '混合'
      : streaming.length
        ? '流式'
        : batch.length
          ? '整段返回'
          : '尚未收到';
  const mixed = rounds.some((r) => r.usage) && rounds.some((r) => !r.usage);
  return (
    '<div class="model-report"><header><strong>' +
    esc(latestLabel(task)) +
    '</strong><span>' +
    esc(stateText[task.state] || task.state) +
    '</span></header>' +
    '<p class="model-report-sub">对话模型 · ' +
    rounds.length +
    ' 轮模型请求 · ' +
    mode +
    '</p>' +
    '<dl class="model-stat-grid">' +
    metric(
      '首字延迟',
      first
        ? seconds(first.firstTextAt - trace.startedAt)
        : batch.length && !streaming.length
          ? '不适用'
          : '未测得',
      '从准备对话到首段可见文字',
    ) +
    metric(
      '总耗时',
      totalTime == null
        ? task.state === 'running'
          ? '进行中'
          : '未记录'
        : seconds(totalTime),
      '包含插件等待',
    ) +
    metric('输入 Tokens', usage(rounds, 'input')) +
    metric('输出 Tokens', usage(rounds, 'output')) +
    metric('总 Tokens', usage(rounds, 'total')) +
    metric(
      '整体输出速度',
      rateRound
        ? ((rateRound.usage.output * 1000) / rateRound.elapsedMs).toFixed(1) +
            ' tok/s'
        : '未提供',
      '最近有统计的流式轮，含等待',
    ) +
    metric('生成阶段速度', rateRound?.firstTextAt && rateRound?.finishedAt > rateRound.firstTextAt
      ? ((rateRound.usage.output * 1000)/(rateRound.finishedAt-rateRound.firstTextAt)).toFixed(1)+' tok/s' : '未测得', '首段文字至结束；服务上报输出 Tokens') +
    metric('实际请求次数', String(rounds.reduce((n,r)=>n+(r.attempts?.length || 1),0)), '包含协议兼容重试') +
    '</dl>' +
    '<dl class="model-notes"><div><dt>配置模型</dt><dd>' +
    esc(trace.requestedModel || '未配置') +
    '</dd></div><div><dt>响应模型</dt><dd>' +
    esc(
      [...new Set(rounds.map((r) => r.model).filter(Boolean))].join('、') ||
        '未提供',
    ) +
    '</dd></div>' +
    '<div><dt>推理 Tokens</dt><dd>' +
    usage(rounds, 'reasoning') +
    '</dd></div><div><dt>缓存命中 Tokens</dt><dd>' +
    usage(rounds, 'cached') +
    '</dd></div><div><dt>结束原因</dt><dd>' +
    esc(stateText[last?.finishReason] || last?.finishReason || '未提供') +
    '</dd></div></dl>' +
    (mixed
      ? '<p class="model-report-sub">部分轮次未返回用量；标注「部分」的数字仅含已上报轮次。</p>'
      : '') +
    '<section><h3>思考摘要</h3>' +
    (summaries.length
      ? summaries
          .map((s) => '<p class="model-summary">' + esc(s) + '</p>')
          .join('')
      : '<p class="model-report-sub">服务未提供可展示的思考摘要。以下是实际执行步骤。</p>') +
    '</section>' +
    (task.context ? '<section><h3>本次读取范围</h3><p class="model-report-sub">历史消息 '+task.context.history.selectedMessages+' / '+task.context.history.totalMessages+' 条。'+(task.context.history.complete?'':'按本地文字预算选取，未把全部历史交给模型。')+'</p>'+(task.context.sources||[]).map(source=>'<p class="model-report-sub"><button class="text-btn" data-action="asset" data-id="'+esc(source.assetId)+'">'+esc(source.name)+'</button> · '+(source.complete?'已读取提取正文':'已选取 '+source.selectedCharacters+' / '+source.totalCharacters+' 字')+' · '+source.ranges.map(range=>'第 '+range.from+'–'+range.to+' 行').join('、')+'</p>').join('')+'</section>':'') +
    '<section><h3>执行过程</h3><ol class="model-timeline">' +
    steps
      .map(
        (s) =>
          '<li><span>' +
          esc(s.label) +
          (s.detail ? '<small>' + esc(s.detail) + '</small>' : '') +
          '</span><time>+' +
          seconds(Math.max(0, s.time - trace.startedAt)) +
          '</time></li>',
      )
      .join('') +
    '</ol></section></div>'
  );
}
export function showModelInspector(
  area,
  project,
  selected,
  onSelect,
  conversationId,
) {
  const entries = [...(project.tasks || [])]
    .reverse()
    .filter(
      (t) =>
        t.modelObservation &&
        (!conversationId ||
          (t.conversationId ?? project.id) === conversationId),
    );
  if (!entries.length) {
    area.innerHTML =
      '<div class="empty"><strong>还没有模型记录</strong><p>发起新对话后，这里会显示执行步骤、首字延迟和模型返回的 Token 用量。</p></div>';
    return;
  }
  if (!area.querySelector('.model-inspector')) {
    area.innerHTML =
      '<section class="model-inspector"><label class="model-picker"><span></span><select aria-label="查看模型记录"></select></label><div class="model-details"></div></section>';
    area.querySelector('select').onchange = (e) => onSelect(e.target.value);
  }
  const picker = area.querySelector('select');
  picker.previousElementSibling.textContent = conversationId
    ? '当前对话中的回复'
    : '项目中的对话回复';
  const prompts = new Map(
    (project.messages || [])
      .filter((m) => m.role === 'user')
      .map((m) => [m.taskId, m.content]),
  );
  const options = entries.map((t) => [
    t.id,
    (prompts.get(t.id) || latestLabel(t)).slice(0, 60),
  ]);
  const key = JSON.stringify(options);
  if (picker.dataset.ids !== key) {
    picker.replaceChildren(new Option('自动跟随最新对话', ''));
    for (const [id, label] of options) picker.add(new Option(label, id));
    picker.dataset.ids = key;
  }
  const chosen = entries.find((t) => t.id === selected);
  picker.value = chosen?.id || '';
  const details = area.querySelector('.model-details'),
    html = observationDetails(chosen || entries[0]);
  if (details.dataset.signature !== html) {
    details.innerHTML = html;
    details.dataset.signature = html;
  }
}
