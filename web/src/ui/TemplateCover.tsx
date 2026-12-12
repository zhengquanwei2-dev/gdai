import React from 'react';
import type { MarketplaceItem } from '../core/types';
import { JellyMascotMark } from './JellyMascotMark';

/**
 * Bespoke lightweight vector & CSS editorial cover artwork for every Marketplace template.
 * Renders crisp, theme-aware visual previews with zero external network dependencies.
 */
export function TemplateCover({ item }: { item: MarketplaceItem }) {
  const slug = item.slug || '';

  if (item.kind === 'code') {
    const isDashboard = slug.includes('analytics');
    const isPomodoro = slug.includes('pomodoro');
    const isLanding = slug.includes('launch');
    return (
      <div className="ms-tpl-cover" aria-hidden="true">
        <div
          style={{
            height: 22,
            padding: '0 10px',
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            borderBottom: '1px solid var(--border-hairline)',
            background: 'var(--bg-surface)',
          }}
        >
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#f87171' }} />
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#fbbf24' }} />
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#34d399' }} />
          <span
            style={{
              marginLeft: 6,
              fontSize: '0.64rem',
              fontFamily: 'var(--font-mono)',
              color: 'var(--ink-muted)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            gdai.fun/{slug || 'app'}
          </span>
        </div>
        <div
          className="ms-tpl-cover-inner"
          style={{
            padding: 12,
            background: isDashboard
              ? 'linear-gradient(135deg, var(--brand-soft), var(--bg-surface))'
              : isPomodoro
                ? 'radial-gradient(circle at 50% 45%, var(--brand-soft), var(--bg-surface))'
                : isLanding
                  ? 'linear-gradient(125deg, #0e241d 0%, #174637 60%, #0c6b53 100%)'
                  : 'linear-gradient(135deg, #f8faf9 0%, #e7f3ee 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {isDashboard ? (
            <svg width="100%" height="92" viewBox="0 0 260 92">
              <rect x="6" y="4" width="56" height="26" rx="6" fill="var(--bg-surface)" stroke="var(--border-default)" />
              <rect x="68" y="4" width="56" height="26" rx="6" fill="var(--bg-surface)" stroke="var(--border-default)" />
              <rect x="130" y="4" width="56" height="26" rx="6" fill="var(--bg-surface)" stroke="var(--border-default)" />
              <rect x="192" y="4" width="62" height="26" rx="6" fill="var(--bg-surface)" stroke="var(--brand-border)" />
              <path d="M10 82 L46 68 L84 72 L126 50 L166 56 L210 38 L250 32" fill="none" stroke="var(--brand)" strokeWidth="2.6" strokeLinecap="round" />
              <circle cx="250" cy="32" r="4" fill="var(--brand)" />
            </svg>
          ) : isPomodoro ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <svg width="78" height="78" viewBox="0 0 80 80">
                <circle cx="40" cy="40" r="32" fill="none" stroke="var(--border-default)" strokeWidth="6" />
                <circle cx="40" cy="40" r="32" fill="none" stroke="var(--brand)" strokeWidth="6" strokeDasharray="201" strokeDashoffset="48" strokeLinecap="round" transform="rotate(-90 40 40)" />
                <text x="40" y="44" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--ink-primary)">25:00</text>
              </svg>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--brand)' }}>JELLY FOCUS · ✦</span>
                <span style={{ width: 88, height: 6, borderRadius: 4, background: 'var(--border-strong)' }} />
                <span style={{ width: 64, height: 6, borderRadius: 4, background: 'var(--brand)', opacity: 0.45 }} />
              </div>
            </div>
          ) : isLanding ? (
            <div style={{ textAlign: 'center', color: '#ffffff' }}>
              <div style={{ fontSize: '0.62rem', letterSpacing: '0.16em', color: '#8ff0d2', fontWeight: 700 }}>2026 RELEASE</div>
              <div style={{ fontSize: '1.05rem', fontWeight: 800, fontFamily: 'var(--font-serif)', margin: '4px 0 8px' }}>旗舰新品发布页</div>
              <span style={{ display: 'inline-block', padding: '3px 12px', borderRadius: 99, background: '#39be99', color: '#062018', fontSize: '0.68rem', fontWeight: 800 }}>立即预约体验</span>
            </div>
          ) : (
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.14em', color: '#0c6b53' }}>JELLY AI EDITORIAL · ✦</div>
              <div style={{ fontSize: '0.96rem', fontWeight: 800, fontFamily: 'var(--font-serif)', color: '#101916' }}>在留白与秩序之间</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                <span style={{ height: 28, borderRadius: 6, background: '#ffffff', border: '1px solid #d9e4df' }} />
                <span style={{ height: 28, borderRadius: 6, background: '#ffffff', border: '1px solid #d9e4df' }} />
                <span style={{ height: 28, borderRadius: 6, background: '#ffffff', border: '1px solid #d9e4df' }} />
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (item.kind === 'image') {
    const isNeon = slug.includes('neon');
    const isTea = slug.includes('tea-house');
    return (
      <div className="ms-tpl-cover" aria-hidden="true">
        <div
          className="ms-tpl-cover-inner"
          style={{
            background: isNeon
              ? 'radial-gradient(circle at 25% 30%, #2dd4bf 0%, transparent 50%), radial-gradient(circle at 78% 70%, #f59e0b 0%, transparent 52%), #0c171d'
              : isTea
                ? 'linear-gradient(135deg, #ece8df 0%, #d4cab8 52%, #b59d7a 100%)'
                : 'radial-gradient(circle at 30% 25%, #ffffff 0%, #dcebe5 48%, #9ec5b6 100%)',
            display: 'grid',
            placeItems: 'center',
            padding: 14,
          }}
        >
          {isNeon ? (
            <svg width="100%" height="100" viewBox="0 0 240 100">
              <circle cx="120" cy="44" r="24" fill="rgba(255,255,255,0.12)" stroke="#5eead4" strokeWidth="1.5" />
              <path d="M84 92 C92 66 148 66 156 92" fill="rgba(15,23,30,0.75)" stroke="#fbbf24" strokeWidth="1.5" />
              <line x1="20" y1="22" x2="64" y2="22" stroke="#5eead4" strokeWidth="2" opacity="0.6" />
              <line x1="178" y1="74" x2="222" y2="74" stroke="#f59e0b" strokeWidth="2" opacity="0.7" />
            </svg>
          ) : isTea ? (
            <svg width="100%" height="100" viewBox="0 0 240 100">
              <rect x="26" y="14" width="76" height="70" rx="4" fill="rgba(255,255,255,0.55)" stroke="#8b7355" strokeWidth="1.5" />
              <line x1="52" y1="14" x2="52" y2="84" stroke="#8b7355" strokeWidth="1" opacity="0.5" />
              <line x1="76" y1="14" x2="76" y2="84" stroke="#8b7355" strokeWidth="1" opacity="0.5" />
              <polygon points="102,14 198,84 102,84" fill="rgba(255,250,240,0.35)" />
              <ellipse cx="164" cy="76" rx="28" ry="8" fill="#6f5a41" opacity="0.55" />
            </svg>
          ) : (
            <svg width="100%" height="100" viewBox="0 0 240 100">
              <ellipse cx="120" cy="82" rx="46" ry="10" fill="rgba(12,107,83,0.16)" />
              <path d="M84 44 C84 74 156 74 156 44 Z" fill="#82b8a5" stroke="#0c6b53" strokeWidth="2" />
              <ellipse cx="120" cy="44" rx="36" ry="8" fill="#bce0d3" stroke="#0c6b53" strokeWidth="1.8" />
              <rect x="176" y="20" width="22" height="34" rx="3" fill="none" stroke="#b42318" strokeWidth="1.6" />
              <text x="187" y="41" textAnchor="middle" fontSize="11" fill="#b42318" fontWeight="700" fontFamily="serif">果冻</text>
            </svg>
          )}
        </div>
      </div>
    );
  }

  if (item.kind === 'speech') {
    return (
      <div className="ms-tpl-cover" aria-hidden="true">
        <div
          className="ms-tpl-cover-inner"
          style={{
            padding: 14,
            background: 'linear-gradient(135deg, var(--brand-soft), var(--bg-surface))',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 10,
          }}
        >
          <svg width="100%" height="50" viewBox="0 0 240 50">
            {[12, 26, 18, 38, 44, 24, 34, 46, 30, 18, 40, 28, 22, 36, 16, 42, 32, 20, 34, 14].map((h, i) => (
              <rect
                key={i}
                x={6 + i * 11.5}
                y={25 - h / 2}
                width="6"
                height={h}
                rx="3"
                fill={i % 3 === 0 ? 'var(--accent-bronze)' : 'var(--brand)'}
                opacity={0.78}
              />
            ))}
          </svg>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <JellyMascotMark size={26} mood="happy" />
            <span style={{ flex: 2, height: 14, borderRadius: 4, background: 'var(--brand)', opacity: 0.85 }} />
            <span style={{ flex: 1.4, height: 14, borderRadius: 4, background: 'var(--accent-bronze)', opacity: 0.85 }} />
            <span style={{ flex: 1, height: 14, borderRadius: 4, background: 'var(--brand)', opacity: 0.55 }} />
          </div>
        </div>
      </div>
    );
  }

  if (item.kind === 'workflow') {
    return (
      <div className="ms-tpl-cover" aria-hidden="true">
        <div
          className="ms-tpl-cover-inner"
          style={{
            padding: 12,
            background: 'radial-gradient(circle at 50% 50%, var(--brand-soft), var(--bg-subtle))',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <svg width="100%" height="96" viewBox="0 0 250 96">
            <path d="M68 28 C95 28 95 48 118 48" fill="none" stroke="var(--brand)" strokeWidth="2" strokeDasharray="4 3" />
            <path d="M68 68 C95 68 95 48 118 48" fill="none" stroke="var(--brand)" strokeWidth="2" strokeDasharray="4 3" />
            <path d="M174 48 L194 48" fill="none" stroke="var(--brand)" strokeWidth="2" />
            <rect x="8" y="14" width="60" height="28" rx="7" fill="var(--bg-surface)" stroke="var(--brand-border)" />
            <text x="38" y="32" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--ink-primary)">Model</text>
            <rect x="8" y="54" width="60" height="28" rx="7" fill="var(--bg-surface)" stroke="var(--brand-border)" />
            <text x="38" y="72" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--ink-primary)">Prompt</text>
            <rect x="118" y="34" width="56" height="28" rx="7" fill="var(--brand)" />
            <text x="146" y="52" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--ink-on-brand)">Sampler</text>
            <rect x="194" y="34" width="48" height="28" rx="7" fill="var(--bg-surface)" stroke="var(--border-strong)" />
            <text x="218" y="52" textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--ink-primary)">Output</text>
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div className="ms-tpl-cover" aria-hidden="true">
      <div
        className="ms-tpl-cover-inner"
        style={{
          padding: 16,
          background: 'linear-gradient(135deg, var(--bg-surface), var(--brand-soft))',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <JellyMascotMark size={28} mood="idle" />
          <span style={{ height: 8, width: '68%', borderRadius: 4, background: 'var(--ink-primary)', opacity: 0.72 }} />
        </div>
        <span style={{ height: 6, width: '92%', borderRadius: 4, background: 'var(--border-strong)' }} />
        <span style={{ height: 6, width: '76%', borderRadius: 4, background: 'var(--border-strong)' }} />
        <span style={{ height: 6, width: '54%', borderRadius: 4, background: 'var(--brand)', opacity: 0.45 }} />
      </div>
    </div>
  );
}
