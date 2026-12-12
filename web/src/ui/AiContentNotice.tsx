import React from 'react';

export function AiContentNotice() {
  return (
    <p className="ms-hint" style={{ margin: '6px 0 0', textAlign: 'center', fontSize: '0.75rem', lineHeight: 1.6 }}>
      AI 生成内容可能有误，请核实重要信息。{' '}
      <a href="/ai-disclaimer" target="_blank" rel="noopener">查看内容说明</a>
    </p>
  );
}
