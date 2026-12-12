const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels = {passed:'通过',failed:'未通过',skipped:'未检查',running:'检查中'};

export function diagnosticSummary(value) {
  const checks = Array.isArray(value?.checks) ? value.checks : [];
  const issues = Array.isArray(value?.issues) ? value.issues : [];
  return {
    checks, issues,
    failed: checks.filter(check => check.status === 'failed').length,
    passed: checks.filter(check => check.status === 'passed').length,
    skipped: checks.filter(check => !['passed','failed'].includes(check.status)).length,
    checkedAt: value?.checkedAt || '',
  };
}

export function mountCodingDelivery(root, {api, signal, reveal, repair, icon}) {
  const box = document.createElement('section'); box.className = 'desk-delivery'; box.setAttribute('aria-label','本轮改动与检查');
  const tabs = root.querySelector('.inspector > .panel-tabs');
  if (tabs) tabs.after(box);
  else root.querySelector('.desk-workspace').prepend(box);
  let project, diagnostics, requested = 0, busy = false, signature = '', lastFiles = [], lastScope = 'source';
  const scope = () => root.querySelector('#desk-branch')?.value === 'draft' ? 'draft-source' : 'source';
  function render() {
    const summary = diagnosticSummary(diagnostics), tasks = (project?.tasks || []).filter(t => t.requestedMode === 'code' || t.versionId), latest = tasks.at(-1);
    lastFiles = [...new Set(latest?.changedFiles || [])];
    const hasProjectCode = Boolean(lastFiles.length || diagnostics || project?.preview || project?.codeDraft || project?.sourceRevision);
    box.classList.toggle('is-empty-delivery', !hasProjectCode);
    const status = !diagnostics ? '尚未运行本地检查' : summary.failed || summary.issues.length ? `${summary.issues.length || summary.failed} 项需要处理` : summary.passed ? `${summary.passed} 项检查通过` : '尚无可验证的检查结果';
    const stateClass = summary.failed || summary.issues.length ? 'has-errors' : summary.passed ? 'is-passed' : '';
    const html = `<details ${summary.failed || summary.issues.length ? 'open' : ''}><summary><span>${icon('clipboard-check')}本轮交付 <b>${lastFiles.length ? lastFiles.length + ' 个文件有改动' : '尚无文件改动'}</b></span><span class="desk-check-status ${stateClass}">${escape(status)}</span></summary><div class="desk-delivery-content"><div class="desk-delivery-actions"><label>检查范围<select data-diagnostic-scope aria-label="检查源码范围"><option value="source" ${lastScope === 'source' ? 'selected' : ''}>正式版本</option>${project?.codeDraft ? `<option value="draft-source" ${lastScope === 'draft-source' ? 'selected' : ''}>未完成草稿</option>` : ''}</select></label><button type="button" data-diagnostic-check ${busy ? 'disabled' : ''}>${icon('refresh-cw')}${busy ? '检查中…' : '重新检查'}</button><small>本地静态检查，不代表浏览器或业务测试通过。</small></div><div class="desk-changed-files">${lastFiles.map((path,index) => `<button type="button" data-changed-file="${index}">${icon('file-code')} ${escape(path)}</button>`).join('')}</div>${diagnostics?.error ? `<p role="alert">${escape(diagnostics.error)}</p>` : ''}${summary.checks.length ? `<ul class="desk-check-list">${summary.checks.map(check => `<li data-check-state="${escape(check.status)}"><strong>${escape(labels[check.status] || '未检查')}</strong><span>${escape(check.name || check.command || '检查')}${check.message ? `<small>${escape(check.message)}</small>` : ''}</span></li>`).join('')}</ul>` : '<p class="desk-check-empty">任务完成与检查通过分别记录。小枢的文字说明不会自动计为测试结果。</p>'}${summary.issues.length ? `<ol class="desk-issue-list">${summary.issues.map((issue,index) => `<li><div><button type="button" data-diagnostic-locate="${index}">${escape(issue.path || '项目')}${issue.line ? ':' + escape(issue.line) : ''}</button><p>${escape(issue.message)}</p></div><button type="button" data-diagnostic-repair="${index}">${icon('message-circle')}交给小枢修复</button></li>`).join('')}</ol>` : ''}${summary.checkedAt ? `<p class="desk-check-time">检查时间：${escape(new Date(summary.checkedAt).toLocaleString('zh-CN'))}</p>` : ''}</div></details>`;
    if (box.dataset.rendered === html) return;
    const opened = box.querySelector('details')?.open;
    const focus = document.activeElement?.closest('[data-diagnostic-check]') ? 'check' : null;
    box.innerHTML = html; box.dataset.rendered = html;
    if (opened != null) box.querySelector('details').open = opened;
    if (focus) box.querySelector('[data-diagnostic-check]')?.focus({preventScroll:true});
  }
  async function check() {
    if (busy || !project) return;
    busy = true; const token = ++requested, id = project.id; render();
    try {
      const data = await api(`/api/projects/${encodeURIComponent(id)}/diagnostics?scope=${encodeURIComponent(lastScope)}`,{signal});
      if (signal.aborted || token !== requested || project.id !== id) return;
      diagnostics = data;
    } catch(error) { if (!signal.aborted && token === requested) diagnostics = {error:error.message}; }
    finally { if (!signal.aborted && token === requested) {busy=false; render(); box.querySelector('details').open=true;} }
  }
  box.addEventListener('change',event => {if(event.target.matches('[data-diagnostic-scope]')) {lastScope=event.target.value;diagnostics=null;render();}}, {signal});
  box.addEventListener('click',event => {
    const button=event.target.closest('button');if(!button)return;
    if(button.hasAttribute('data-diagnostic-check')){void check();return;}
    if(button.hasAttribute('data-changed-file')){void reveal(lastFiles[Number(button.dataset.changedFile)],1,lastScope);return;}
    const issue=diagnosticSummary(diagnostics).issues[Number(button.dataset.diagnosticLocate ?? button.dataset.diagnosticRepair)];
    if(!issue)return;
    if(button.hasAttribute('data-diagnostic-locate'))void reveal(issue.path,issue.line || 1,lastScope);
    if(button.hasAttribute('data-diagnostic-repair'))repair(issue,lastScope);
  },{signal});
  return {update(next) {
    project=next;
    const revision=[next.id,next.sourceRevision,next.codeDraft?.updatedAt].join(':');
    if(revision!==signature){signature=revision;requested++;busy=false;diagnostics=null;lastScope=scope();}
    if(!diagnostics){
      const verified=[...(next.tasks||[])].reverse().find(task=>task.diagnostics && (task.diagnostics.scope||'source')===lastScope &&
        (lastScope==='draft-source'?next.codeDraft?.taskId===task.id:task.versionId&&task.versionId===next.sourceRevision));
      if(verified)diagnostics=verified.diagnostics;
    }
    render();
  }};
}
