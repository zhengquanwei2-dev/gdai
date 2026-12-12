import React from 'react';
import { Button } from './Primitives';
import { JellyMascotMark } from './JellyMascotMark';
import { copyText } from '../core/clipboard';
import { isChunkLoadError } from '../core/lazyWithRetry';

interface State {
  error: Error | null;
  copyStatus: 'idle' | 'copied' | 'failed';
}

function sanitizeDiagnosticText(input: string): string {
  return input
    .replace(/(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, '$1[REDACTED]')
    .replace(
      /\b(sk-[A-Za-z0-9_-]{8,}|api[_-]?key[=:]\s*\S+|token[=:]\s*\S+|password[=:]\s*\S+|secret[=:]\s*\S+)/gi,
      '[REDACTED]',
    )
    .replace(/([?&](?:token|key|api_key|apikey|passcode|password|secret|auth)=)[^&\s]+/gi, '$1[REDACTED]');
}

function clearLocalDraftCache(): void {
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && (key.startsWith('gdai:draft:') || key.startsWith('gdai:v2:draft:') || key.startsWith('moshu:draft:') || key.startsWith('moshu:v2:draft:'))) {
        toRemove.push(key);
      }
    }
    for (const key of toRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage unavailability errors
  }
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null, copyStatus: 'idle' };

  static getDerivedStateFromError(error: Error): State {
    return { error, copyStatus: 'idle' };
  }

  private handleCopyDiagnostics = async () => {
    const err = this.state.error;
    if (!err) return;
    const summary = [
      `Route: ${window.location.pathname}`,
      `Timestamp: ${new Date().toISOString()}`,
      `Error: ${err.name || 'Error'}: ${sanitizeDiagnosticText(err.message || 'Unknown error')}`,
    ].join('\n');
    const ok = await copyText(summary);
    this.setState({ copyStatus: ok ? 'copied' : 'failed' });
  };

  private handleClearDraftsAndReload = () => {
    clearLocalDraftCache();
    window.location.reload();
  };

  render() {
    if (this.state.error) {
      const chunkErr = isChunkLoadError(this.state.error);
      const safeMessage = sanitizeDiagnosticText(this.state.error.message || 'Unknown error');
      return (
        <div className="ms-page">
          <div
            className="ms-card ms-card-pad"
            role="alert"
            style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 540, margin: '48px auto' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <JellyMascotMark size={52} mood={chunkErr ? 'happy' : 'alert'} label="小果冻状态提示" />
              <h1 style={{ margin: 0, fontSize: '1.18rem' }}>
                {chunkErr ? '果冻AI 已发布新版本，需要刷新载入' : '页面遇到了一点小意外'}
              </h1>
            </div>
            <p className="ms-hint" style={{ margin: 0, lineHeight: 1.65 }}>
              {chunkErr
                ? '检测到模块文件已更新或网络瞬断。点击下方按钮刷新页面即可无缝恢复，您的项目数据不会丢失。'
                : '当前界面模块渲染中断，您可以刷新页面、清理本地草稿缓存，或复制诊断摘要反馈给支持团队。'}
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Button variant="primary" onClick={() => window.location.reload()}>
                立即刷新恢复
              </Button>
              {!chunkErr && (
                <Button variant="secondary" onClick={() => this.setState({ error: null, copyStatus: 'idle' })}>
                  重试渲染
                </Button>
              )}
              <Button variant="secondary" onClick={this.handleCopyDiagnostics}>
                {this.state.copyStatus === 'copied'
                  ? '已复制诊断摘要'
                  : this.state.copyStatus === 'failed'
                    ? '复制失败，请手动复制'
                    : '复制诊断摘要'}
              </Button>
              <Button variant="secondary" onClick={this.handleClearDraftsAndReload}>
                清理本地草稿缓存并重试
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  window.location.href = '/';
                }}
              >
                返回首页
              </Button>
            </div>
            <details style={{ fontSize: '0.78rem', color: 'var(--ink-subtle)' }}>
              <summary style={{ cursor: 'pointer', userSelect: 'none' }}>查看技术诊断信息</summary>
              <pre
                style={{
                  margin: '8px 0 0',
                  padding: 10,
                  borderRadius: 8,
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-subtle)',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.72rem',
                }}
              >
                {safeMessage}
              </pre>
            </details>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
