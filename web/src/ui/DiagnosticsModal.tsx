import React, { useCallback, useEffect, useState } from 'react';
import { Activity, CheckCircle2, Copy, HelpCircle, RefreshCw, ShieldAlert, Trash2, Wifi, WifiOff } from 'lucide-react';
import {
  CLIENT_CONTRACT_VERSION,
  api,
  clearDiagnostics,
  getRecentDiagnostics,
  type ApiDiagnosticEntry,
} from '../core/api';
import { useCapabilities, useToast } from '../core/store';
import { useRouter } from '../core/router';
import { Modal } from './Modal';
import { Badge, Button, formatRelativeTime } from './Primitives';

type HealthState =
  | { status: 'checking' }
  | { status: 'ok'; checkedAt: string; latencyMs: number }
  | { status: 'degraded'; checkedAt: string; detail: string }
  | { status: 'error'; checkedAt: string; detail: string };

function formatClock(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function DiagnosticsModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { online } = useCapabilities();
  const { notify } = useToast();
  const { navigate } = useRouter();
  const [health, setHealth] = useState<HealthState>({ status: 'checking' });
  const [entries, setEntries] = useState<ApiDiagnosticEntry[]>([]);

  const runProbe = useCallback(async () => {
    setHealth({ status: 'checking' });
    const started = performance.now();
    try {
      const res = await api.health();
      const latencyMs = Math.max(1, Math.round(performance.now() - started));
      if (res.ok) {
        setHealth({ status: 'ok', checkedAt: formatClock(), latencyMs });
      } else {
        setHealth({ status: 'degraded', checkedAt: formatClock(), detail: '核心服务返回降级状态，请稍后重试。' });
      }
    } catch (err) {
      setHealth({
        status: 'error',
        checkedAt: formatClock(),
        detail: (err as Error)?.message || '无法连接到服务端健康接口。',
      });
    } finally {
      setEntries(getRecentDiagnostics());
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setEntries(getRecentDiagnostics());
    runProbe();
  }, [open, runProbe]);

  const copySummary = async () => {
    const lines = [
      `果冻AI 自助排障摘要（已脱敏）`,
      `前端版本：${CLIENT_CONTRACT_VERSION}`,
      `网络状态：${online ? '在线' : '离线'}`,
      `服务健康：${
        health.status === 'ok'
          ? `正常（${health.latencyMs}ms，检测于 ${health.checkedAt}）`
          : health.status === 'checking'
            ? '检测中'
            : `${health.detail}（检测于 ${health.checkedAt}）`
      }`,
      `最近请求编号：`,
      ...(entries.length > 0
        ? entries.slice(0, 6).map((e) => `- ${e.id} | ${e.category} | HTTP ${e.status || 'NET'} | ${e.summary}`)
        : ['- 暂无异常请求记录']),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      notify({ tone: 'success', title: '已复制脱敏排障摘要（不含任何凭据或私钥）' });
    } catch {
      notify({ tone: 'warning', title: '浏览器阻止了剪贴板写入，请手动选中复制' });
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="服务状态与自助排障"
      description="实时检测核心服务连通性，并查看已脱敏的最近请求编号（绝不包含密钥、令牌或内部路径）。"
      footer={
        <>
          <Button
            variant="ghost"
            onClick={() => {
              onOpenChange(false);
              navigate({ page: 'support' });
            }}
          >
            <HelpCircle size={15} /> 前往支持工单
          </Button>
          <Button variant="secondary" onClick={copySummary}>
            <Copy size={15} /> 复制排障摘要
          </Button>
          <Button variant="primary" onClick={runProbe} disabled={health.status === 'checking'}>
            <RefreshCw size={15} /> {health.status === 'checking' ? '检测中…' : '重新检测'}
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          className="ms-card"
          style={{
            padding: 14,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="ms-hint">核心服务健康</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {health.status === 'ok' ? (
                <Badge tone="success">
                  <CheckCircle2 size={13} /> 运行正常 · {health.latencyMs}ms
                </Badge>
              ) : health.status === 'checking' ? (
                <Badge tone="brand">
                  <Activity size={13} /> 正在检测…
                </Badge>
              ) : (
                <Badge tone="danger">
                  <ShieldAlert size={13} /> {health.status === 'degraded' ? '服务降级' : '检测异常'}
                </Badge>
              )}
            </div>
            {'checkedAt' in health && (
              <span className="ms-hint" style={{ fontVariantNumeric: 'tabular-nums' }}>
                最近检测：{health.checkedAt}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="ms-hint">本地网络与客户端</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {online ? (
                <Badge tone="success">
                  <Wifi size={13} /> 网络在线
                </Badge>
              ) : (
                <Badge tone="warning">
                  <WifiOff size={13} /> 当前离线
                </Badge>
              )}
              <Badge>{CLIENT_CONTRACT_VERSION}</Badge>
            </div>
            <span className="ms-hint">仅记录脱敏请求编号，不保存凭据</span>
          </div>
        </div>

        {(health.status === 'error' || health.status === 'degraded') && (
          <div
            role="alert"
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--danger-soft)',
              color: 'var(--danger)',
              fontSize: '0.84rem',
              fontWeight: 600,
            }}
          >
            {health.detail}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <strong style={{ fontSize: '0.9rem' }}>最近请求记录（已脱敏）</strong>
            {entries.length > 0 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  clearDiagnostics();
                  setEntries([]);
                }}
              >
                <Trash2 size={13} /> 清空记录
              </Button>
            )}
          </div>

          {entries.length === 0 ? (
            <div className="ms-card" style={{ padding: 14 }}>
              <span className="ms-hint">当前会话暂无异常请求记录。</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 240, overflowY: 'auto' }}>
              {entries.map((item) => (
                <div
                  key={`${item.id}-${item.time}`}
                  className="ms-card"
                  style={{
                    padding: '10px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <code style={{ fontSize: '0.78rem', fontWeight: 700 }}>{item.id}</code>
                      <Badge tone={item.ok ? 'success' : 'danger'}>
                        {item.status ? `HTTP ${item.status}` : '网络异常'}
                      </Badge>
                      <span className="ms-hint">{item.category}</span>
                    </div>
                    <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>{item.summary}</span>
                  </div>
                  <span className="ms-hint" style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {formatRelativeTime(item.time)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
