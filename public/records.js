// Project-wide assets remain available while each conversation has its own messages and input draft.
import { openPopoverMenu } from './popover-menu.js';
const labels = { project: '项目', conversation: '对话' };
export function recordControls({
  app,
  text,
  icon,
  api,
  openDialog,
  dialog,
  bootstrap,
  filterProjects,
  route,
  setRoute,
  feed,
  toast,
}) {
  let archivedProjects = false,
    archivedChats = false;
  const key = (id) => 'moshu:conversation:' + id;
  function current(p) {
    if (!p) return '';
    const requested = new URLSearchParams(
      location.hash.split('?')[1] || '',
    ).get('chat');
    let stored;
    try {
      stored = localStorage.getItem(key(p.id));
    } catch {}
    const list = (p.conversations || []).filter((c) => !c.archived);
    return (
      list.find((c) => c.id === requested)?.id ||
      (p.messageScope === 'chat' && list.find(c=>c.id===p.messageConversationId)?.id) ||
      list.find((c) => c.id === stored)?.id ||
      list.find((c) => c.id === p.id)?.id ||
      list[0]?.id ||
      p.id
    );
  }
  function remember(p, id) {
    try {
      localStorage.setItem(key(p.id), id);
    } catch {}
  }
  function act(action, label, attrs = '', cls = 'button') {
    return (
      '<button type="button" class="' +
      cls +
      '" data-action="record-' +
      action +
      '" ' +
      attrs +
      '>' +
      label +
      '</button>'
    );
  }
  const attr = (kind, id) =>
    'data-kind="' + kind + '" data-id="' + text(id) + '"';
  function more(kind, item) {
    const name = '管理' + labels[kind] + ' ' + (item.title || '');
    return act(
      'menu',
      icon('settings'),
      attr(kind, item.id) +
        ' aria-label="' +
        text(name) +
        '" title="' +
        text(name) +
        '"',
      'icon-button record-more',
    );
  }
  function tabs(kind, archived) {
    return (
      '<div class="record-filters" aria-label="' +
      labels[kind] +
      '筛选">' +
      [
        [false, '使用中'],
        [true, '已归档'],
      ]
        .map(([value, label]) =>
          act(
            'filter',
            label,
            'data-kind="' +
              kind +
              '" data-archived="' +
              value +
              '" aria-pressed="' +
              (archived === value) +
              '"',
            'text-btn',
          ),
        )
        .join('') +
      '</div>'
    );
  }
  function projectFilters() {
    return tabs('project', archivedProjects);
  }
  function visible(p) {
    return !!p.archived === archivedProjects;
  }
  function toolbar() {
    return (
      '<div class="chat-record-actions">' +
      act('list', icon('history') + '对话记录', '', 'text-btn') +
      '</div>'
    );
  }
  function showChats() {
    const p = app.project;
    if (!p) return;
    const list = (p.conversations || []).filter(
      (c) => !!c.archived === archivedChats,
    );
    const rows = list
      .map((c) => {
        const title =
          c.firstPrompt && ['项目对话', '新对话'].includes(c.title)
            ? c.firstPrompt
            : c.title;
        return (
          '<div class="record-row">' +
          act(
            'open-chat',
            '<strong>' +
              (c.pinned ? '置顶 · ' : '') +
              text(title) +
              '</strong><small>' +
              c.messageCount +
              ' 条消息' +
              (c.id === current(p) ? ' · 当前对话' : '') +
              '</small>',
            attr('conversation', c.id),
            'record-select',
          ) +
          more('conversation', c) +
          '</div>'
        );
      })
      .join('');
    openDialog(
      '对话记录',
      '<div class="dialog-body"><div class="record-tools">' +
        tabs('conversation', archivedChats) +
        act('new', '新建对话', '', 'button primary') +
        '</div><div class="record-list">' +
        (rows || '<p class="muted">没有已归档的对话。</p>') +
        '</div></div>',
    );
  }
  function showMenu(kind, item, confirm = false, anchorEl = null) {
    const label = labels[kind],
      attrs = attr(kind, item.id),
      title = item.firstPrompt || item.title;
    if (confirm) {
      openDialog(
        '删除' + label + '？',
        '<div class="dialog-body"><p>确定永久删除「' +
          text(title) +
          '」？</p><p class="muted">' +
          (kind === 'project'
            ? '该项目的对话、作品、文件和草稿都会被删除（可从备份与回收站恢复）。'
            : '这段对话的消息和输入草稿将被删除，项目作品和文件会保留。') +
          '</p><div class="dialog-actions">' +
          '<button type="button" class="button" data-action="close-dialog">取消</button>' +
          act('delete', '确认删除' + label, attrs, 'button record-danger') +
          '</div></div>',
      );
      return;
    }
    if (anchorEl && anchorEl.isConnected && !dialog.open) {
      const runFlag = async (flag, value) => {
        const pid = kind === 'project' ? item.id : app.project.id;
        const path = '/api/projects/' + pid + (kind === 'project' ? '/record' : '/conversations/' + item.id);
        try {
          await api(path, { method: 'PATCH', body: { [flag]: value } });
          await bootstrap();
          if (kind === 'project' && app.route === 'projects') {
            filterProjects(document.querySelector('#search-projects')?.value || '');
          }
          toast('已更新' + label);
        } catch (err) {
          toast(err.message);
        }
      };
      const items = [];
      if (kind === 'project') {
        items.push({
          label: '重命名项目',
          icon: 'pencil',
          onSelect() {
            openDialog(
              '重命名项目',
              '<form id="rename-form" class="dialog-body" data-id="' +
                text(item.id) +
                '"><label class="field">项目名称<input name="title" required maxlength="100" autofocus value="' +
                text(item.title || '') +
                '"></label><div class="dialog-actions"><button type="button" class="button" data-action="close-dialog">取消</button><button class="button primary">保存名称</button></div></form>',
            );
          },
        });
      }
      items.push(
        {
          label: item.pinned ? '取消置顶' : '置顶' + label,
          icon: 'arrow-up',
          onSelect: () => void runFlag('pinned', !item.pinned),
        },
        ...(kind === 'project'
          ? [
              {
                label: '备份项目',
                icon: 'archive',
                onSelect: async () => {
                  try {
                    await api('/api/projects/' + encodeURIComponent(item.id) + '/backup', { method: 'POST' });
                    toast('项目备份已保存在本机。');
                  } catch (err) {
                    toast(err.message);
                  }
                },
              },
            ]
          : []),
        {
          label: item.archived ? '恢复' + label : '归档' + label,
          icon: 'folder-closed',
          onSelect: () => void runFlag('archived', !item.archived),
        },
        { type: 'divider' },
        {
          label: '删除' + label,
          icon: 'trash-2',
          danger: true,
          onSelect: () => showMenu(kind, item, true),
        },
      );
      openPopoverMenu(anchorEl, items, { placement: 'right-start', minWidth: 168, iconFn: icon });
      return;
    }
    openDialog(
      '管理' + label,
      '<div class="dialog-body"><strong class="record-title">' +
        text(title) +
        '</strong><div class="record-menu">' +
        (kind === 'project'
          ? '<button type="button" class="button" data-action="rename" data-id="' + text(item.id) + '">' + icon('pencil') + '重命名</button>'
          : '') +
        act(
          'flag',
          item.pinned ? '取消置顶' : '置顶' + label,
          attrs + ' data-flag="pinned" data-value="' + !item.pinned + '"',
        ) +
        act(
          'flag',
          item.archived ? '恢复' + label : '归档' + label,
          attrs + ' data-flag="archived" data-value="' + !item.archived + '"',
        ) +
        act('confirm', '删除' + label, attrs, 'button record-danger') +
        '</div></div>',
    );
  }
  async function selectChat(cid) {
    const p = app.project;
    remember(p, cid);
    dialog.close();
    setRoute('#/project/' + p.id + '?chat=' + encodeURIComponent(cid));
  }
  async function action(el) {
    const a = el.dataset.action.slice(7),
      kind = el.dataset.kind;
    const p = app.project;
    if (a === 'filter') {
      if (kind === 'project') {
        archivedProjects = el.dataset.archived === 'true';
        document.querySelector('#record-project-filters').innerHTML =
          projectFilters();
        filterProjects(document.querySelector('#search-projects')?.value || '');
      } else {
        archivedChats = el.dataset.archived === 'true';
        showChats();
      }
      return;
    }
    if (a === 'list') {
      archivedChats = false;
      showChats();
      return;
    }
    if (a === 'new') {
      openDialog(
        '新建对话',
        '<form id="record-new-chat" class="dialog-body"><label class="field">对话名称<input name="title" required maxlength="100" placeholder="例如：网站文案" value="新对话"></label><div class="dialog-actions"><button class="button primary">创建对话</button></div></form>',
      );
      const form = document.querySelector('#record-new-chat');
      form.elements.title.select();
      form.onsubmit = async (e) => {
        e.preventDefault();
        const button = form.querySelector('button');
        button.disabled = true;
        try {
          const c = await api('/api/projects/' + p.id + '/conversations', {
            method: 'POST',
            body: { title: form.elements.title.value },
          });
          await feed.refresh();
          if (app.project?.id === p.id) await selectChat(c.id);
        } catch (error) {
          toast(error.message);
        } finally {
          button.disabled = false;
        }
      };
      return;
    }
    const item = (kind === 'project' ? app.projects : p?.conversations)?.find(
      (i) => i.id === el.dataset.id,
    );
    if (!item) return;
    if (a === 'menu' || a === 'confirm') {
      showMenu(kind, item, a === 'confirm', el);
      return;
    }
    if (a === 'open-chat') {
      if (item.archived) {
        const token=app.routeToken,limit=Number(el.dataset.limit)||200;
        const preview=await api('/api/projects/'+p.id+'/conversations/'+item.id+'/preview?limit='+limit);
        if(app.routeToken!==token)return;
        const messages=preview.messages;
        openDialog(
          '已归档对话',
          '<div class="dialog-body"><strong>' +
            text(item.title) +
            '</strong><div class="record-list">' +
            messages
              .map(
                (m) =>
                  '<div class="record-excerpt"><small>' +
                  (m.role === 'user' ? '你' : '小枢') +
                  '</small><p>' +
                  text(m.content) +
                  '</p></div>',
              )
              .join('') +
            '</div>' + (messages.length<preview.messageCount?act('open-chat','加载更早记录',attr(kind,item.id)+' data-limit="'+(limit+200)+'"'):'') + '<div class="dialog-actions">' +
            act('list', '返回对话记录') +
            act(
              'flag',
              '恢复对话',
              attr(kind, item.id) + ' data-flag="archived" data-value="false"',
            ) +
            '</div></div>',
        );
      } else await selectChat(item.id);
      return;
    }
    const pid = kind === 'project' ? item.id : p.id;
    const path =
      '/api/projects/' +
      pid +
      (kind === 'project' ? '/record' : '/conversations/' + item.id);
    el.disabled = true;
    try {
      if (a === 'flag')
        await api(path, {
          method: 'PATCH',
          body: { [el.dataset.flag]: el.dataset.value === 'true' },
        });
      else if (a === 'delete')
        await api(path, { method: 'DELETE', body: { confirm: item.id } });
      else return;
      dialog.close();
      await bootstrap();
      if (kind === 'project') {
        if (a === 'delete' && p?.id === pid) setRoute('#/projects');
        else if (app.route === 'projects')
          filterProjects(
            document.querySelector('#search-projects')?.value || '',
          );
      } else if (app.project?.id === pid) {
        await feed.refresh();
        if (
          !app.project?.conversations?.some(
            (c) => c.id === item.id && !c.archived,
          ) &&
          (a === 'delete' || el.dataset.flag === 'archived')
        ) {
          const active = current(app.project);
          remember(app.project, active);
          await selectChat(active);
        } else showChats();
      }
      toast(a === 'delete' ? '已删除' + labels[kind] : '已更新' + labels[kind]);
    } finally {
      el.disabled = false;
    }
  }
  return { current, more, projectFilters, visible, toolbar, action };
}
