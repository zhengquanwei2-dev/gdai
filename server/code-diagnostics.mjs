import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname, resolve, relative, extname, sep } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
const execute = promisify(execFile);

// Syntax checks parse untrusted source; they never import or execute it.
export async function inspectSource(root) {
  const checkedAt = new Date().toISOString(), checks = [], issues = [], files = [];
  const hash = createHash('sha256');
  function walk(dir) {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      if (item.isSymbolicLink() || item.name.startsWith('.') || ['node_modules','__pycache__'].includes(item.name)) continue;
      const file = join(dir, item.name);
      if (item.isDirectory()) walk(file);
      else if (item.isFile()) files.push(file);
    }
  }
  if (existsSync(root) && !lstatSync(root).isSymbolicLink()) walk(root);
  for (const file of files.sort()) {
    const path = relative(root, file).split(sep).join('/'), stat = lstatSync(file);
    hash.update(path + ':' + stat.size + ':' + stat.mtimeMs);
    if (!['.js','.mjs','.cjs','.json','.html','.htm'].includes(extname(path).toLowerCase())) continue;
    if (stat.size > 1024*1024) { checks.push({name:path,status:'skipped',message:'文件大于 1 MiB，请使用项目工具进一步检查。'}); continue; }
    const source = readFileSync(file,'utf8');
    let status = 'passed', message = '检查通过', command;
    if (/\.(?:mjs|cjs|js)$/.test(path)) {
      command = 'node --check';
      try { await execute(process.execPath, ['--check',file], { timeout:8000, windowsHide:true, maxBuffer:16000, env:{...process.env,NODE_OPTIONS:''} }); }
      catch(error) {
        status='failed'; const output=String(error.stderr || error.message);
        const line=Number(output.match(/:(\d+)\r?\n/)?.[1]) || 1;
        message=output.match(/(?:SyntaxError|Error):[^\r\n]+/)?.[0] || '语法检查未完成';
        issues.push({path,line,message,severity:'error',source:'JavaScript 语法'});
      }
    } else if (path.endsWith('.json')) {
      try { JSON.parse(source); } catch(error) { status='failed';message=error.message;issues.push({path,line:Number(message.match(/line (\d+)/)?.[1])||1,message,severity:'error',source:'JSON 语法'}); }
    } else {
      message='本地文件引用检查通过（不包含浏览器运行测试）';
      for (const match of source.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
        const url=match[1];
        if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#|\?)/i.test(url) || !/\.[\w]+(?:[?#]|$)/.test(url)) continue;
        let clean; try { clean=decodeURIComponent(url.split(/[?#]/)[0]); } catch { continue; }
        const target=resolve(clean.startsWith('/') ? root : dirname(file),clean.replace(/^\//,''));
        const rel=relative(root,target);
        if (rel.startsWith('..') || !existsSync(target)) {
          status='failed';message='存在找不到的本地文件引用';
          issues.push({path,line:source.slice(0,match.index).split('\n').length,message:'找不到引用文件：'+url,severity:'error',source:'HTML 文件引用'});
        }
      }
    }
    checks.push({name:path,status,message,command,checkedAt});
  }
  if (!checks.length) checks.push({name:'源码检查',status:'skipped',message:'暂无可检查的 JavaScript、JSON 或 HTML 文件。',checkedAt});
  return {checks,issues,checkedAt,revision:hash.digest('hex'),scopeNote:'静态检查不代表页面功能测试已通过。'};
}
