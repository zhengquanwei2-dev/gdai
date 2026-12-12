import React from 'react';

export type JellyMascotMood = 'idle' | 'happy' | 'thinking' | 'empty' | 'sleep' | 'alert';

const JELLY_PETAL_PATH =
  'M 0,-21.8 C 7.6,-21.8 11.4,-17.8 13.8,-13.8 C 17.8,-11.4 21.8,-7.6 21.8,0 C 21.8,7.6 17.8,11.4 13.8,13.8 C 11.4,17.8 7.6,21.8 0,21.8 C -7.6,21.8 -11.4,17.8 -13.8,13.8 C -17.8,11.4 -21.8,7.6 -21.8,0 C -21.8,-7.6 -17.8,-11.4 -13.8,-13.8 C -11.4,-17.8 -7.6,-21.8 0,-21.8 Z';

const STAR_PATH =
  'M 0,-9.8 C 1.7,-3.4 3.4,-1.7 9.8,0 C 3.4,1.7 1.7,3.4 0,9.8 C -1.7,3.4 -3.4,1.7 -9.8,0 C -3.4,-1.7 -1.7,-3.4 0,-9.8 Z';

/**
 * Lightweight pure-SVG Star-Petal Jelly AI mascot mark for empty states,
 * chat bubbles, onboarding cards, auth hero, error fallbacks, and share badges.
 */
export function JellyMascotMark({
  size = 48,
  mood = 'idle',
  className = '',
  label,
}: {
  size?: number;
  mood?: JellyMascotMood;
  className?: string;
  label?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`ms-jelly-mark ms-jelly-mark--${mood} ${className}`.trim()}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ display: 'inline-block', flexShrink: 0 }}
    >
      <ellipse cx="32" cy="56.5" rx="15" ry="3.2" fill="currentColor" opacity="0.14" />
      <g
        transform={
          mood === 'empty'
            ? 'translate(32 32) rotate(-8)'
            : mood === 'happy'
              ? 'translate(32 30.5) scale(1.03 0.97)'
              : 'translate(32 32)'
        }
      >
        <path d={JELLY_PETAL_PATH} fill="#0b0c0e" opacity="0.15" transform="translate(0 2.5)" />
        <path
          d={JELLY_PETAL_PATH}
          fill="#ffffff"
          stroke="#0b0c0e"
          strokeWidth="3.8"
          strokeLinejoin="round"
        />
        {mood === 'happy' ? (
          <path
            d="M -7.2,-1.2 Q 0,-7.6 7.2,-1.2 Q 0,3.2 -7.2,-1.2 Z"
            fill="#0b0c0e"
            transform="translate(0 1.4)"
          />
        ) : mood === 'sleep' ? (
          <path
            d="M -7.5,1.2 Q 0,5.2 7.5,1.2"
            fill="none"
            stroke="#0b0c0e"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        ) : mood === 'alert' ? (
          <g fill="#0b0c0e">
            <rect x="-2.1" y="-9.5" width="4.2" height="12" rx="2.1" />
            <circle cx="0" cy="7.2" r="2.4" />
          </g>
        ) : (
          <path
            d={STAR_PATH}
            fill="#0b0c0e"
            transform={mood === 'thinking' ? 'rotate(22.5)' : undefined}
          />
        )}
      </g>

      {mood === 'happy' && (
        <path
          d="M 52 10 C 52.8 12.6 53.6 13.4 56 14 C 53.6 14.6 52.8 15.4 52 18 C 51.2 15.4 50.4 14.6 48 14 C 50.4 13.4 51.2 12.6 52 10 Z"
          fill="var(--brand, #177a63)"
        />
      )}
      {mood === 'empty' && (
        <text
          x="52"
          y="18"
          textAnchor="middle"
          fontSize="14"
          fontWeight="800"
          fill="var(--brand, #177a63)"
        >
          ?
        </text>
      )}
      {mood === 'sleep' && (
        <text
          x="52"
          y="18"
          textAnchor="middle"
          fontSize="11"
          fontWeight="800"
          fill="var(--brand, #177a63)"
        >
          zZ
        </text>
      )}
      {mood === 'thinking' && (
        <circle
          cx="52"
          cy="14"
          r="3.2"
          fill="var(--brand, #177a63)"
          opacity="0.85"
        />
      )}
    </svg>
  );
}
