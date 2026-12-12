import React from 'react';
import { RefreshCw } from 'lucide-react';

interface HumanChallengeFieldProps {
  id?: string;
  question: string;
  answer: string;
  loading: boolean;
  loadError: string;
  onAnswer: (answer: string) => void;
  onRefresh: () => void;
}

export function HumanChallengeField({
  id = 'auth-human-challenge',
  question,
  answer,
  loading,
  loadError,
  onAnswer,
  onRefresh,
}: HumanChallengeFieldProps) {
  return (
    <div className="ms-field">
      <label className="ms-label" htmlFor={id}>
        人机验证 · {question || (loading ? '正在获取校验题…' : '暂时无法获取校验题')}
      </label>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 8 }}>
        <input
          id={id}
          className="ms-input"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          pattern="[0-9]{1,2}"
          maxLength={2}
          required
          disabled={loading || !question}
          value={answer}
          onChange={(event) => onAnswer(event.target.value.replace(/\D/g, '').slice(0, 2))}
          placeholder="请输入计算结果"
          aria-describedby={`${id}-help`}
        />
        <button
          type="button"
          className="ms-btn ms-btn-secondary ms-btn-icon"
          onClick={onRefresh}
          disabled={loading}
          aria-label="刷新人机验证题目"
          title="刷新题目"
        >
          <RefreshCw size={16} aria-hidden="true" />
        </button>
      </div>
      <span id={`${id}-help`} className="ms-hint" style={{ color: 'var(--ink-primary)' }} aria-live="polite">
        {loadError || '请完成一次性算术校验以减少自动化滥用；它不能识别所有自动化请求。'}
      </span>
    </div>
  );
}
