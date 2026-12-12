import { useCallback, useEffect, useRef, useState } from 'react';
import { invalidateApiCache, request } from '../core/api';
import { useSseStatus, useSseStream } from '../core/sse';
import { useBilling } from '../core/store';

export type Job = {
  taskId: string;
  requestId: string;
  role: string;
  state: string;
  message: string;
  text?: string;
  assetId?: string;
  revision: number;
  matchesScript?: boolean;
};

export const running = (job: Job) => ['running', 'queued'].includes(job.state);

export function useProductionJobs(projectId: string, online: boolean) {
  const [jobs, setList] = useState<Job[]>([]);
  const [delayed, setDelayed] = useState(false);
  const { refreshBilling } = useBilling();
  const status = useSseStatus();
  const active = jobs.some(running);
  const sync = useRef<() => void>(() => {});
  const current = useRef<Job[]>([]);
  const requestIds = useRef(new Map<string, string>());
  const endpoint = `/api/production/${projectId}`;

  const setJobs = useCallback((list: Job[]) => {
    // A POST may have succeeded even if its response was lost. A snapshot is also an acknowledgement.
    for (const job of list) {
      const key = `${job.revision}:${job.role}`;
      if (requestIds.current.get(key) === job.requestId) requestIds.current.delete(key);
    }
    current.current = list;
    setList(list);
    setDelayed(false);
  }, []);

  const updateBilling = useCallback(() => {
    invalidateApiCache('/api/billing');
    void refreshBilling();
  }, [refreshBilling]);

  async function mutate(action: 'jobs' | 'stop', body: unknown) {
    try {
      const list = await request<Job[]>(`${endpoint}/${action}`, { method: 'POST', body });
      setJobs(list);
    } catch (error) {
      sync.current();
      throw error;
    } finally {
      updateBilling();
    }
  }

  function submitJob(role: string, expected: number, cost: number) {
    const key = `${expected}:${role}`;
    const requestId = requestIds.current.get(key) || crypto.randomUUID();
    requestIds.current.set(key, requestId);
    return mutate('jobs', { requestId, role, expected, cost });
  }

  useSseStream(
    projectId && online && active ? `/api/projects/${projectId}/events` : null,
    (event) => {
      // Speech events send a project snapshot. Completed tasks need their full result from /jobs.
      if (event.kind === 'snapshot') return sync.current();
      if (event.kind !== 'task') return;
      const task = event.task as { id: string; state: string; message?: string } | null;
      const list = current.current;
      const job = list.find((item) => item.taskId === (task?.id || event.taskId));
      if (!job || !running(job)) return;
      if (!task || !['running', 'queued'].includes(task.state)) return sync.current();
      const updated = list.map((item) => item === job
        ? { ...job, state: task.state, message: task.message || job.message }
        : item);
      current.current = updated;
      setList(updated);
    },
    () => sync.current(),
  );

  useEffect(() => {
    if (!projectId || !online) return;
    const controller = new AbortController();
    let timer = 0;
    let loading = false;
    let pending = false;
    async function refresh() {
      if (document.hidden || controller.signal.aborted) return;
      if (loading) {
        pending = true;
        return;
      }
      loading = true;
      const before = current.current;
      try {
        const next = await request<Job[]>(`${endpoint}/jobs`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        // A late read must never remove a newly submitted job or undo a stop.
        if (current.current !== before) {
          pending = true;
          return;
        }
        setJobs(next);
        if (next.some((job) => !before.some((old) => old.taskId === job.taskId && old.state === job.state))) {
          updateBilling();
        }
      } catch {
        if (!controller.signal.aborted) setDelayed(true);
      } finally {
        loading = false;
        if (pending && !controller.signal.aborted) schedule();
        pending = false;
      }
    }
    function schedule() {
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, 180);
    }
    sync.current = schedule;
    // Catch tasks that completed before the event stream opened or while this tab was offline.
    if (active || requestIds.current.size) schedule();
    const interval = active ? window.setInterval(refresh, status === 'connected' ? 45000 : 6500) : undefined;
    document.addEventListener('visibilitychange', schedule);
    return () => {
      sync.current = () => {};
      window.clearInterval(interval);
      window.clearTimeout(timer);
      controller.abort();
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [projectId, endpoint, active, status, online, setJobs, updateBilling]);

  return {
    jobs,
    setJobs,
    submitJob,
    stopJob: (taskId: string) => mutate('stop', { taskId }),
    syncJobs: () => sync.current(),
    reconnecting: delayed || (active && status !== 'connected'),
  };
}
