import { stopTask } from './tasks.mjs';
import { subscribe } from './task-events.mjs';
import { discoverPlugin } from './providers.mjs';
import { settings, fail, single } from './store.mjs';
import { assertProjectAccess, isAdmin } from './security/tenant.mjs';

export async function handleTaskApi(req, res, { path, method, json, user = null }) {
  const recipe = path.match(
    /^\/api\/projects\/([a-f\d-]{36})\/tasks\/([a-f\d-]{36})\/workflow-recipe$/,
  );
  if (recipe && method === 'GET') {
    if (user) assertProjectAccess(user, recipe[1]);
    const task = single('tasks', recipe[2]);
    if (!task || task.projectId !== recipe[1])
      fail('项目中找不到这个任务', 404);
    const { mode, options } = JSON.parse(task.params);
    const { chatWorkflow } = JSON.parse(task.checkpoint);
    // Automatic chat dispatch freezes the selected workflow in the checkpoint.
    // Reusing its output must restore that exact graph, even if the library has
    // since changed or the original library entry has been removed.
    const workflow = chatWorkflow?.graph || (mode === 'comfy' && options?.workflow);
    if (
      !workflow ||
      typeof workflow !== 'object' ||
      Array.isArray(workflow)
    )
      fail('这次生成没有保存原工作流', 404);
    json(res, {
      workflow,
      referenceNodes: chatWorkflow?.bindings || options?.referenceNodes || {},
      workflowName: chatWorkflow?.name || options?.workflowName || '原工作流',
    });
    return true;
  }
  const route = path.match(
    /^\/api\/projects\/([a-f\d-]{36})\/(events|tasks\/([a-f\d-]{36})\/stop)$/,
  );
  if (route && method === 'GET' && route[2] === 'events') {
    if (user) assertProjectAccess(user, route[1]);
    subscribe(req, res, route[1], user?.id || '');
    return true;
  }
  if (route && method === 'POST' && route[3]) {
    if (user) assertProjectAccess(user, route[1]);
    json(res, stopTask(route[1], route[3]));
    return true;
  }
  const match = path.match(/^\/api\/plugins\/([\w-]+)\/discover$/);
  if (match && method === 'POST') {
    if (user && !isAdmin(user)) fail('仅管理员可探测外部插件接口', 403);
    const plugin = settings().plugins.find((p) => p.id === match[1]);
    if (!plugin) fail('插件不存在', 404);
    json(res, await discoverPlugin(plugin));
    return true;
  }
  return false;
}
