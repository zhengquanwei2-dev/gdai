import React, { useEffect, useId, useRef } from 'react';
import { JellyMascotMark } from './JellyMascotMark';

export function formatBytes(bytes: number | null | undefined): string {
  const b = Number(bytes || 0);
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatRelativeTime(iso?: string | null): string {
  if (!iso) return '刚刚';
  const diff = Date.now() - Date.parse(iso);
  if (!Number.isFinite(diff) || diff < 60_000) return '刚刚';
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)} 小时前`;
  if (diff < 7 * 86400_000) return `${Math.floor(diff / 86400_000)} 天前`;
  return iso.slice(0, 10);
}

export function formatShortDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const s = iso.replace('T', ' ');
  return s.length >= 16 ? s.slice(5, 16) : s;
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg' | 'icon';
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  const sizeClass =
    size === 'sm' ? 'ms-btn-sm' : size === 'lg' ? 'ms-btn-lg' : size === 'icon' ? 'ms-btn-icon' : '';
  return (
    <button
      type={type}
      className={`ms-btn ms-btn-${variant} ${sizeClass} ${className}`.trim()}
      {...rest}
    />
  );
}

export function Badge({
  tone = 'neutral',
  children,
  className = '',
  style,
}: {
  tone?: 'neutral' | 'brand' | 'bronze' | 'success' | 'warning' | 'danger' | 'info';
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const cls = tone === 'neutral' ? 'ms-badge' : `ms-badge ms-badge-${tone}`;
  return (
    <span className={`${cls} ${className}`.trim()} style={style}>
      {children}
    </span>
  );
}

export function Switch({
  checked,
  onCheckedChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onCheckedChange: (val: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
      <div>
        <label htmlFor={id} style={{ fontWeight: 600, fontSize: '0.9rem', cursor: 'pointer', display: 'block' }}>
          {label}
        </label>
        {description && <div className="ms-hint">{description}</div>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        disabled={disabled}
        className="ms-switch"
        onClick={() => onCheckedChange(!checked)}
      >
        <span className="ms-switch-thumb" />
      </button>
    </div>
  );
}

export interface TabOption<T extends string> {
  value: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
  live?: boolean;
  dot?: boolean;
}

export function SegmentedTabs<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  onPreload,
}: {
  value: T;
  onChange: (next: T) => void;
  options: TabOption<T>[];
  ariaLabel: string;
  onPreload?: (value: T) => void;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const selected = list.querySelector<HTMLElement>('[aria-selected="true"]');
    if (selected && typeof selected.scrollIntoView === 'function') {
      selected.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    }
  }, [value]);

  return (
    <div ref={listRef} className="ms-tabs" role="tablist" aria-label={ariaLabel}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="tab"
          className="ms-tab"
          aria-selected={value === opt.value}
          onClick={() => onChange(opt.value)}
          onMouseEnter={onPreload ? () => onPreload(opt.value) : undefined}
          onFocus={onPreload ? () => onPreload(opt.value) : undefined}
        >
          {opt.icon}
          <span>{opt.label}</span>
          {opt.live && <span className="ms-tab-live-dot" aria-hidden="true" />}
          {!opt.live && opt.dot && <span className="ms-tab-ready-dot" aria-hidden="true" />}
          {opt.count !== undefined && (
            <span
              className={`ms-badge ${opt.live ? 'ms-badge-brand' : ''}`}
              style={{ padding: '1px 7px', fontSize: '0.72rem', fontVariantNumeric: 'tabular-nums' }}
            >
              {opt.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  headingAs = 'h2',
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  headingAs?: 'h2' | 'h3';
}) {
  const Heading = headingAs;
  return (
    <div className="ms-empty">
      <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
        <JellyMascotMark size={56} mood="empty" />
        {icon && (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              right: -6,
              bottom: -2,
              width: 24,
              height: 24,
              borderRadius: '999px',
              background: 'var(--bg-panel)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--brand)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'var(--shadow-xs)',
            }}
          >
            <span style={{ display: 'inline-flex', transform: 'scale(0.55)' }}>{icon}</span>
          </span>
        )}
      </div>
      <Heading>{title}</Heading>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
}) {
  return (
    <div className="ms-kpi">
      <div className="ms-kpi-label">{label}</div>
      <div className="ms-kpi-value">{value}</div>
      {sub && <div className="ms-kpi-sub">{sub}</div>}
    </div>
  );
}

export function TrendChart({
  title,
  points,
  unit = '',
}: {
  title: string;
  points: Array<{ label: string; value: number }>;
  unit?: string;
}) {
  const actualMax = points.length ? Math.max(...points.map((p) => p.value)) : 0;
  const max = Math.max(1, actualMax);
  const w = 520;
  const h = 140;
  const padX = 14;
  const padY = 16;
  const stepX = points.length > 1 ? (w - padX * 2) / (points.length - 1) : 0;

  const coords = points.map((p, i) => ({
    x: padX + i * stepX,
    y: h - padY - (p.value / max) * (h - padY * 2),
    ...p,
  }));

  const poly = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const area = coords.length
    ? `${padX},${h - padY} ${poly} ${coords[coords.length - 1].x.toFixed(1)},${h - padY}`
    : '';

  return (
    <figure className="ms-card ms-card-pad" style={{ margin: 0 }}>
      <figcaption
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 12,
          fontSize: '0.88rem',
          fontWeight: 700,
        }}
      >
        <span>{title}</span>
        <span className="ms-hint">
          {actualMax === 0 ? '暂无消耗记录' : `峰值 ${actualMax}${unit}`}
        </span>
      </figcaption>
      {points.length === 0 || actualMax === 0 ? (
        <div
          className="ms-hint"
          style={{
            padding: '28px 12px',
            textAlign: 'center',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-subtle)',
            border: '1px dashed var(--border-strong)',
          }}
        >
          {points.length === 0 ? '暂无时序统计数据' : '近 14 日尚无积分消耗，发起创作任务后将在此生成趋势曲线'}
        </div>
      ) : (
        <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={title} style={{ width: '100%', height: 140 }}>
          <line x1={padX} y1={h - padY} x2={w - padX} y2={h - padY} stroke="var(--border-strong)" />
          <line x1={padX} y1={h / 2} x2={w - padX} y2={h / 2} stroke="var(--border-hairline)" strokeDasharray="3 4" />
          <line x1={padX} y1={padY} x2={w - padX} y2={padY} stroke="var(--border-strong)" strokeDasharray="3 3" />
          {area && <polygon points={area} fill="var(--brand)" opacity="0.22" />}
          {poly && (
            <polyline
              points={poly}
              fill="none"
              stroke="var(--brand)"
              strokeWidth="2.6"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {coords.map((c, idx) => (
            <circle key={idx} cx={c.x} cy={c.y} r="3.5" fill="var(--brand)" stroke="var(--bg-surface)" strokeWidth="1.5">
              <title>{`${c.label}: ${c.value}${unit}`}</title>
            </circle>
          ))}
        </svg>
      )}
    </figure>
  );
}
