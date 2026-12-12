export function imageRecipe(project, image) {
  const meta = image.metadata || {},
    source = meta.source || {};
  const task =
    project.tasks.find((t) => t.id === source.taskId) ??
    project.tasks.find((t) => t.assetIds?.includes(image.id));
  const request = task?.imageRequest || {};
  const editor = request.editor || {};
  return {
    workflowTaskId:
      meta.engine === 'comfy' && request.hasWorkflow ? task.id : null,
    prompt: editor.prompt ?? meta.prompt ?? request.prompt ?? '',
    fixed: editor.fixed || '',
    negative: editor.negative || '',
    refs: source.referenceIds ?? request.references ?? [],
    model: source.model || meta.model || meta.checkpoint || '',
    width: source.requested?.width || request.width,
    height: source.requested?.height || request.height,
    quantity: request.quantity,
    workflowName: source.workflowName || request.workflowName,
    actualWidth: meta.width,
    actualHeight: meta.height,
  };
}
export function compareImages(stage, output, references) {
  const wrap = document.createElement('div');
  wrap.className = 'im-comparison-tools';
  const frame = document.createElement('div');
  frame.className = 'im-compare';
  frame.style.setProperty('--split', '50%');
  const make = (asset, alt, cls) => {
    const img = document.createElement('img');
    img.src = asset.url;
    img.alt = alt;
    img.draggable = false;
    if (cls) img.className = cls;
    return img;
  };
  const result = make(output, '生成结果', 'im-compare-result'),
    original = make(references[0], '参考原图', 'im-compare-original');
  const tagBefore = document.createElement('span');
  tagBefore.className = 'im-compare-tag is-before';
  tagBefore.textContent = '参考原图';
  const tagAfter = document.createElement('span');
  tagAfter.className = 'im-compare-tag is-after';
  tagAfter.textContent = '生成结果';
  const handle = document.createElement('div');
  handle.className = 'im-compare-handle';
  handle.setAttribute('aria-hidden', 'true');
  handle.innerHTML = '<span>‹ ›</span>';
  frame.append(result, original, tagBefore, tagAfter, handle);

  const select = document.createElement('select');
  select.setAttribute('aria-label', '选择对照原图');
  references.forEach((a, i) => select.add(new Option(a.name, i)));
  select.onchange = () => {
    original.src = references[Number(select.value)].url;
  };
  const label = document.createElement('label');
  label.className = 'im-compare-select';
  label.append('原图', select);

  const range = document.createElement('input');
  range.type = 'range';
  range.min = '0';
  range.max = '100';
  range.value = '50';
  range.setAttribute('aria-label', '原图显示比例');
  const setSplit = (pct) => {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    range.value = String(clamped);
    frame.style.setProperty('--split', clamped + '%');
  };
  range.oninput = () => frame.style.setProperty('--split', range.value + '%');
  let dragging = false;
  const updateFromClientX = (clientX) => {
    const rect = frame.getBoundingClientRect();
    if (!rect.width) return;
    setSplit(((clientX - rect.left) / rect.width) * 100);
  };
  frame.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    dragging = true;
    frame.classList.add('is-dragging');
    frame.setPointerCapture?.(e.pointerId);
    updateFromClientX(e.clientX);
  });
  frame.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  });
  const stopDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    frame.classList.remove('is-dragging');
    if (e.pointerId !== undefined && frame.hasPointerCapture?.(e.pointerId)) {
      frame.releasePointerCapture(e.pointerId);
    }
  };
  frame.addEventListener('pointerup', stopDrag);
  frame.addEventListener('pointercancel', stopDrag);

  const slider = document.createElement('label');
  slider.className = 'im-compare-slider';
  slider.append('原图', range, '改图');

  const bar = document.createElement('div');
  bar.className = 'im-compare-bar';
  bar.append(label, slider);

  wrap.append(frame, bar);
  stage.replaceChildren(wrap);
}
