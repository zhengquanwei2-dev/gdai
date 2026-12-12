import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function codingAdapter() {
  if (process.env.MOSHU_CODING_ENGINE === 'legacy') return { id: 'legacy', engine: 'OpenHands Agent Server',
    worker: fileURLToPath(new URL('../integrations/coding/worker.py', import.meta.url)), installed: true };
  const installed = existsSync(fileURLToPath(new URL('../integrations/coding-runtime/node_modules/@cline/sdk/package.json', import.meta.url)));
  return { id: 'cline', engine: 'Cline SDK 0.2.2', version: '0.2.2', installed,
    worker: fileURLToPath(new URL('../integrations/coding-runtime/worker.py', import.meta.url)) };
}
export function codingWorkerFile(input) {
  if (input.op !== 'run') return fileURLToPath(new URL('../integrations/coding/worker.py', import.meta.url));
  const adapter = codingAdapter();
  if (!adapter.installed) throw Error('Cline 编码内核依赖尚未安装，请在 integrations/coding-runtime 运行 npm ci。');
  return adapter.worker;
}
export function codingWorkerEnvironment() {
  const names = ['SystemRoot', 'WINDIR', 'COMSPEC', 'TEMP', 'TMP', 'PATH', 'PATHEXT', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'LANG', 'MOSHU_AGENT_TEMP'];
  return { ...Object.fromEntries(names.filter(name => process.env[name] !== undefined).map(name => [name, process.env[name]])),
    MOSHU_NODE: process.execPath, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1', DO_NOT_TRACK: '1' };
}
