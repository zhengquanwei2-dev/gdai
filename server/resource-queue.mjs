import PQueue from 'p-queue';
const MAX_CONCURRENCY = Math.max(2, Math.min(128, Number(process.env.MOSHU_MAX_CONCURRENCY) || 12));
const queue = new PQueue({ concurrency: MAX_CONCURRENCY });
const pending = [], transitions = [], active = new Set(), scheduled = new Map(), userLaunching = new Map();
let launching = 0;
function userBusy(entry) {
  return Boolean(entry.userId && entry.userLimit > 0 && (userLaunching.get(entry.userId) || 0) >= entry.userLimit);
}
function transition(entry, resources, {signal, onWaiting} = {}) {
  signal?.throwIfAborted();
  // Preserve this conversation's order while releasing the planning provider.
  // No other resource is held while waiting, so provider swaps cannot deadlock.
  const next = [...new Set(resources)];
  for (const resource of entry.resources) if (!resource.startsWith('conversation:') || !next.includes(resource)) active.delete(resource);
  entry.resources = entry.resources.filter(resource=>resource.startsWith('conversation:') && next.includes(resource));
  return new Promise((resolve, reject)=>{
    const waiting = {entry,next,resolve,reject,cleanup:()=>signal?.removeEventListener('abort',abort)};
    const abort = () => {
      const index = transitions.indexOf(waiting);
      if(index >= 0) transitions.splice(index,1);
      waiting.cleanup();reject(signal.reason);drain();
    };
    transitions.push(waiting);signal?.addEventListener('abort',abort,{once:true});
    if(next.some(resource=>active.has(resource)&&!entry.resources.includes(resource)))onWaiting?.();
    drain();
  });
}
function drain() {
  for(let index=0;index<transitions.length;) {
    const waiting=transitions[index];
    if(waiting.next.some(resource=>active.has(resource)&&!waiting.entry.resources.includes(resource))){index++;continue;}
    transitions.splice(index,1);waiting.cleanup();
    waiting.entry.resources=waiting.next;
    waiting.next.forEach(resource=>active.add(resource));waiting.resolve();
  }
  for (let index=0; index<pending.length && launching<MAX_CONCURRENCY;) {
    const entry=pending[index];
    if (entry.resources.some(resource=>active.has(resource)) || userBusy(entry)) { index++; continue; }
    pending.splice(index,1); launching++;
    if (entry.userId) userLaunching.set(entry.userId, (userLaunching.get(entry.userId) || 0) + 1);
    entry.resources.forEach(resource=>active.add(resource));
    const settle = (resolve, value) => {
      // Awaiting the public promise must mean the ID and resources are already
      // released. Otherwise an immediate retry silently reuses this old run.
      launching--;
      if (entry.userId) {
        const nextCount = Math.max(0, (userLaunching.get(entry.userId) || 1) - 1);
        if (nextCount > 0) userLaunching.set(entry.userId, nextCount);
        else userLaunching.delete(entry.userId);
      }
      entry.resources.forEach(resource=>active.delete(resource)); scheduled.delete(entry.id);
      resolve(value); drain();
    };
    queue.add(()=>entry.run({transition:(resources,options)=>transition(entry,resources,options)}))
      .then(value=>settle(entry.resolve,value),error=>settle(entry.reject,error));
  }
  pending.forEach((entry,index)=>entry.onQueued?.({
    position:index+1,
    reason:userBusy(entry)
      ? '已达当前套餐并发上限，排队等待中'
      : entry.resources.some(resource=>active.has(resource))
        ? '等待相同资源的任务完成'
        : '等待空闲执行位置',
  }));
}
export function scheduleResource(id, resources, run, onQueued, options = {}) {
  if (scheduled.has(id)) return scheduled.get(id);
  let resolve,reject;
  const promise=new Promise((ok,no)=>{resolve=ok;reject=no;});
  scheduled.set(id,promise);
  const userId = options?.userId ? String(options.userId) : '';
  const userLimit = Number(options?.userLimit) > 0 ? Math.floor(Number(options.userLimit)) : 0;
  pending.push({id,resources:[...new Set(resources)],run,onQueued,userId,userLimit,resolve,reject});
  drain(); return promise;
}
export function cancelQueuedResource(id) {
  const index = pending.findIndex(entry => entry.id === id);
  if (index < 0) return false;
  const [entry] = pending.splice(index, 1);
  scheduled.delete(id);
  // Nothing has started and no resources belong to this entry. Resolve its
  // scheduling promise so caller cleanup runs, without reporting a task error.
  entry.resolve();
  drain();
  return true;
}
export function schedulerState() { return {running:launching,queued:pending.length,limit:MAX_CONCURRENCY}; }
