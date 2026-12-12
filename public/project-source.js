const safe = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        character
      ],
  );

export async function showProjectSource(
  area,
  project,
  api,
  draft = false,
  version = null,
) {
  const key =
    project.id +
    ':' +
    (version?.id || draft) +
    ':' +
    (draft ? project.codeDraft?.updatedAt : '') +
    ':' +
    (version
      ? ''
      : project.sourceRevision ||
        (project.tasks || []).filter((t) => t.state === 'done').at(-1)?.id ||
        '');
  if (area.dataset.source === key) return;
  area.dataset.source = key;
  delete area.dataset.rendered;
  const base =
    '/api/projects/' +
    encodeURIComponent(project.id) +
    (version
      ? '/versions/' + encodeURIComponent(version.id) + '/source'
      : draft
        ? '/draft-source'
        : '/source');
  const controls = version
    ? '<div class="preview-controls"><strong>版本 ' +
      safe(version.number) +
      ' 的源码</strong><button class="text-btn" data-action="versions-tab">返回版本列表</button></div>'
    : project.codeDraft
      ? '<div class="preview-controls"><strong>' +
        (draft ? '未完成草稿源码' : '已完成版本源码') +
        '</strong><button class="text-btn" data-action="switch-source" data-draft="' +
        !draft +
        '">' +
        (draft ? '查看正式源码' : '查看草稿源码') +
        '</button></div>'
      : '';
  area.innerHTML = '<p class="source-status">正在读取源码…</p>';
  const active = () => area.isConnected && area.dataset.source === key;
  try {
    const { files } = await api(base);
    if (!active()) return;
    const textFiles = files.filter((file) => file.text);
    if (!textFiles.length) {
      area.innerHTML =
        controls +
        '<div class="empty"><strong>还没有可查看的源码</strong><p>告诉小枢想做什么，生成的文件会显示在这里。</p></div>';
      return;
    }
    area.innerHTML =
      controls +
      '<div class="source-picker-bar"><label class="source-picker">项目文件<select aria-label="查看源码文件">' +
      textFiles
        .map(
          (file) =>
            '<option value="' +
            safe(file.path) +
            '">' +
            safe(file.path) +
            '</option>',
        )
        .join('') +
      '</select></label><button type="button" class="button source-copy-btn">复制源码</button></div><pre class="project-source" tabindex="0" aria-label="文件内容"></pre>';
    const select = area.querySelector('select'),
      content = area.querySelector('pre'),
      copyBtn = area.querySelector('.source-copy-btn');
    copyBtn?.addEventListener('click', () => {
      navigator.clipboard?.writeText(content.textContent || '').then(() => {
        copyBtn.textContent = '已复制 ✓';
        setTimeout(() => { copyBtn.textContent = '复制源码'; }, 1400);
      }).catch(() => {});
    });
    const main = textFiles.find(
      (file) => file.path === (version?.entry || project.preview),
    );
    if (main) select.value = main.path;
    let seq = 0;
    async function read() {
      const token = ++seq;
      content.textContent = '正在读取…';
      try {
        const file = await api(
          base +
            '/' +
            select.value.split('/').map(encodeURIComponent).join('/'),
        );
        if (active() && token === seq) content.textContent = file.content;
      } catch (error) {
        if (active() && token === seq) content.textContent = error.message;
      }
    }
    select.addEventListener('change', read);
    await read();
  } catch (error) {
    if (active()) {
      area.textContent = error.message;
      delete area.dataset.source;
    }
  }
}
