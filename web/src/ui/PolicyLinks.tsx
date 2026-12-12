import React from 'react';

type PolicyLinksProps = {
  registering: boolean;
  accepted?: boolean;
  onAcceptedChange?: (accepted: boolean) => void;
};

export function PolicyLinks({ registering, accepted = false, onAcceptedChange }: PolicyLinksProps) {
  return (
    <div style={{ display: 'grid', gap: 8, fontSize: '0.78rem', lineHeight: 1.6, color: 'var(--ink-muted)' }}>
      {registering ? (
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, color: 'var(--ink-secondary)' }}>
          <input
            type="checkbox"
            required
            checked={accepted}
            onChange={(event) => onAcceptedChange?.(event.target.checked)}
            style={{ marginTop: 4, accentColor: 'var(--brand)', flex: '0 0 auto' }}
          />
          <span>
            我已阅读并同意<a href="/terms" target="_blank" rel="noopener">《使用条款》</a>，并已阅读
            <a href="/privacy" target="_blank" rel="noopener">《隐私说明》</a>及<a href="/ai-disclaimer" target="_blank" rel="noopener">《AI 内容免责声明》</a>。
          </span>
        </label>
      ) : (
        <p style={{ margin: 0, textAlign: 'center' }}>
          使用服务前，请查阅下方的账号、隐私与 AI 内容说明。
        </p>
      )}
      <nav aria-label="法律与隐私信息" style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '4px 12px' }}>
        <a href="/terms" target="_blank" rel="noopener">使用条款</a>
        <a href="/privacy" target="_blank" rel="noopener">隐私说明</a>
        <a href="/ai-disclaimer" target="_blank" rel="noopener">AI 内容免责声明</a>
        <a href="mailto:811665429@qq.com">联系客服</a>
      </nav>
    </div>
  );
}
