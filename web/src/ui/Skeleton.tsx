import React from 'react';
import { CloverStarLoader } from './CloverStarLoader';

export function SkeletonBlock({
  width = '100%',
  height = 16,
  radius = 8,
  className = '',
}: {
  width?: number | string;
  height?: number | string;
  radius?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`ms-skel ${className}`.trim()}
      style={{ width, height, borderRadius: radius }}
    />
  );
}

export function CardGridSkeleton({ count = 4, height = 148 }: { count?: number; height?: number }) {
  return (
    <div className="ms-skel-grid" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="ms-card ms-skel-card" style={{ minHeight: height }}>
          <SkeletonBlock width="42%" height={14} />
          <SkeletonBlock width="84%" height={12} />
          <SkeletonBlock width="64%" height={12} />
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton({
  variant = 'workspace',
  label = '正在加载工作空间…',
}: {
  variant?: 'workspace' | 'list' | 'studio' | 'boot';
  label?: string;
}) {
  if (variant === 'boot') {
    return (
      <div className="ms-boot-skeleton" role="status" aria-label={label}>
        <div className="ms-boot-skeleton-inner">
          <CloverStarLoader size="lg" scene="boot" label={label} />
        </div>
      </div>
    );
  }

  if (variant === 'studio') {
    return (
      <div className="ms-page ms-skel-page" role="status" aria-live="polite" aria-label={label}>
        <div className="ms-skel-head">
          <SkeletonBlock width={220} height={26} radius={8} />
          <SkeletonBlock width={320} height={32} radius={10} />
        </div>
        <div className="ms-skel-studio-cols">
          <div className="ms-card ms-skel-pane">
            <SkeletonBlock width="55%" height={14} />
            <SkeletonBlock width="90%" height={12} />
            <SkeletonBlock width="78%" height={12} />
            <SkeletonBlock width="100%" height={120} radius={10} />
          </div>
          <div className="ms-card ms-skel-pane">
            <SkeletonBlock width="38%" height={14} />
            <SkeletonBlock width="100%" height={220} radius={12} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ms-page ms-skel-page" role="status" aria-live="polite" aria-label={label}>
      <div className="ms-skel-head">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <SkeletonBlock width={200} height={26} radius={8} />
          <SkeletonBlock width={340} height={13} radius={6} />
        </div>
        <SkeletonBlock width={116} height={36} radius={10} />
      </div>
      {variant === 'list' ? (
        <>
          <SkeletonBlock width="100%" height={48} radius={12} />
          <CardGridSkeleton count={6} height={156} />
        </>
      ) : (
        <>
          <SkeletonBlock width="100%" height={132} radius={16} />
          <CardGridSkeleton count={4} height={132} />
        </>
      )}
    </div>
  );
}
