import { useEffect, useState } from 'react';
import { request } from '../core/api';

type Answer = 'none' | 'demand' | 'reused' | null;
type Feedback =
  { eligible: false } | { eligible: true; firstAt: string; canConfirm: boolean; answer: Answer };

const endpoint = '/api/showcase/reuse';

export function ReuseFeedback({ projectId }: { projectId?: string }) {
  const [feedback, setFeedback] = useState<Feedback>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!projectId) return;
    const controller = new AbortController();
    setMessage('');
    setFeedback(undefined);
    request<Feedback>(endpoint, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setFeedback(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setMessage('暂时无法加载使用反馈');
      });
    return () => controller.abort();
  }, [projectId, reload]);

  const confirmedExport = feedback?.eligible && feedback.canConfirm;
  useEffect(() => {
    if (!projectId || saving || confirmedExport) return;
    // The browser handles the ZIP download. Recheck eligibility on the server after the link opens.
    let timer: number;
    function afterDownload(event: MouseEvent) {
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[download]');
      if (!link || link.pathname !== `/api/production/${projectId}/download`) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setReload((value) => value + 1), 1500);
    }
    document.addEventListener('click', afterDownload);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('click', afterDownload);
    };
  }, [projectId, saving, confirmedExport]);

  async function respond(answer: Answer) {
    setSaving(true);
    setMessage('');
    try {
      setFeedback(await request<Feedback>(endpoint, { method: 'POST', body: { answer } }));
      setMessage(answer ? '已记录反馈' : '已撤回反馈');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '提交失败，请重试');
    } finally {
      setSaving(false);
    }
  }

  if (!projectId || feedback?.eligible === false) return null;
  if (!feedback)
    return message ? (
      <div className="pr-row" role="status">
        <small>{message}</small>
        <button type="button" onClick={() => setReload((value) => value + 1)}>
          重新加载
        </button>
      </div>
    ) : null;

  const question = `首次打包导出（${new Date(feedback.firstAt).toLocaleDateString('zh-CN')}）后的 7 天内，你有新的创作需求吗？`;
  const options: [Exclude<Answer, null>, string][] = [
    ['none', '没有新需求'],
    ['demand', feedback.canConfirm ? '有，未复用旧资料' : '有新需求'],
  ];
  if (feedback.canConfirm) options.push(['reused', '有，沿用了旧资料并导出新作品']);
  return (
    <div className="pr-row" role="group" aria-label={question}>
      <small>{question}</small>
      {options.map(([answer, label]) => (
        <button
          type="button"
          key={answer}
          disabled={saving}
          aria-pressed={answer === feedback.answer}
          onClick={() => void respond(answer)}
        >
          {answer === feedback.answer && '✓ '}
          {label}
        </button>
      ))}
      {feedback.answer && (
        <button type="button" disabled={saving} onClick={() => void respond(null)}>
          撤回反馈
        </button>
      )}
      <small role="status">{saving ? '正在保存…' : message}</small>
    </div>
  );
}
