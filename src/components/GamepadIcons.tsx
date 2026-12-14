import React from 'react';
import { GamepadAction, GamepadIconStyle, GameSettings } from '../game/types';

export interface GamepadButtonIconProps {
  buttonIndex: number;
  style: GamepadIconStyle;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md', { round: string; wide: string }> = {
  xs: { round: 'w-4 h-4', wide: 'h-4 min-w-[24px]' },
  sm: { round: 'w-5 h-5', wide: 'h-5 min-w-[30px]' },
  md: { round: 'w-6 h-6', wide: 'h-6 min-w-[36px]' },
};

/**
 * Handcrafted ZarabatanaZ-styled SVG controller button icons supporting
 * Modelo PS (✕, ◯, ▢, △, L1/R1, L2/R2, L3/R3, OPTIONS) and
 * Modelo X (A, B, X, Y, LB/RB, LT/RT, LS/RS, MENU).
 */
export const GamepadButtonIcon: React.FC<GamepadButtonIconProps> = ({
  buttonIndex,
  style,
  size = 'sm',
  className = '',
}) => {
  const dims = SIZE_CLASSES[size];

  // 1. FACE BUTTONS (0..3) — Handcrafted round dark-ink badges with iconic colors
  if (buttonIndex >= 0 && buttonIndex <= 3) {
    if (style === 'ps') {
      const colors = ['#60a5fa', '#f87171', '#f472b6', '#4ade80']; // Cross, Circle, Square, Triangle
      const c = colors[buttonIndex];
      return (
        <svg
          viewBox="0 0 28 28"
          className={`inline-block shrink-0 align-middle drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)] ${dims.round} ${className}`}
          aria-hidden="true"
        >
          {/* Handcrafted dark cardboard/ink rim */}
          <circle cx="14" cy="14" r="12.2" fill="#181715" stroke="#090807" strokeWidth="2.2" />
          <circle cx="14" cy="14" r="10.2" fill="#232220" stroke={c} strokeOpacity="0.6" strokeWidth="1.2" />
          {buttonIndex === 0 && (
            <path
              d="M9.5 9.5 L18.5 18.5 M18.5 9.5 L9.5 18.5"
              stroke={c}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          )}
          {buttonIndex === 1 && (
            <circle cx="14" cy="14" r="5.1" fill="none" stroke={c} strokeWidth="2.7" />
          )}
          {buttonIndex === 2 && (
            <rect
              x="9.3"
              y="9.3"
              width="9.4"
              height="9.4"
              rx="1.2"
              fill="none"
              stroke={c}
              strokeWidth="2.6"
            />
          )}
          {buttonIndex === 3 && (
            <path
              d="M14 8.2 L19.6 18.2 H8.4 Z"
              fill="none"
              stroke={c}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          )}
        </svg>
      );
    }

    // Modelo X (A, B, X, Y)
    const xMeta: Record<number, { letter: string; color: string; bg: string }> = {
      0: { letter: 'A', color: '#86efac', bg: '#166534' },
      1: { letter: 'B', color: '#fca5a5', bg: '#991b1b' },
      2: { letter: 'X', color: '#93c5fd', bg: '#1e40af' },
      3: { letter: 'Y', color: '#fde047', bg: '#854d0e' },
    };
    const m = xMeta[buttonIndex];
    return (
      <svg
        viewBox="0 0 28 28"
        className={`inline-block shrink-0 align-middle drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)] ${dims.round} ${className}`}
        aria-hidden="true"
      >
        <circle cx="14" cy="14" r="12.2" fill="#141312" stroke="#090807" strokeWidth="2.2" />
        <circle cx="14" cy="14" r="10.2" fill={m.bg} stroke={m.color} strokeWidth="1.3" />
        <text
          x="14"
          y="18.6"
          textAnchor="middle"
          fill="#ffffff"
          fontFamily="var(--font-display, sans-serif)"
          fontWeight="900"
          fontSize="13.5"
        >
          {m.letter}
        </text>
      </svg>
    );
  }

  // 2. BUMPERS (4 = L1/LB, 5 = R1/RB) — Rounded tactical shoulder pill
  if (buttonIndex === 4 || buttonIndex === 5) {
    const label = style === 'ps' ? (buttonIndex === 4 ? 'L1' : 'R1') : buttonIndex === 4 ? 'LB' : 'RB';
    return (
      <svg
        viewBox="0 0 40 24"
        className={`inline-block shrink-0 align-middle drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)] ${dims.wide} ${className}`}
        aria-hidden="true"
      >
        <path
          d="M4 18 V9 C4 5 8 3 14 3 H26 C32 3 36 5 36 9 V18 C36 20 34 21 32 21 H8 C6 21 4 20 4 18 Z"
          fill="#262421"
          stroke="#d6b47c"
          strokeWidth="2"
        />
        <text
          x="20"
          y="16.2"
          textAnchor="middle"
          fill="#fef3c7"
          fontFamily="var(--font-display, sans-serif)"
          fontWeight="800"
          fontSize="11.5"
        >
          {label}
        </text>
      </svg>
    );
  }

  // 3. TRIGGERS (6 = L2/LT, 7 = R2/RT) — Tapered trigger silhouette
  if (buttonIndex === 6 || buttonIndex === 7) {
    const label = style === 'ps' ? (buttonIndex === 6 ? 'L2' : 'R2') : buttonIndex === 6 ? 'LT' : 'RT';
    const isLeft = buttonIndex === 6;
    return (
      <svg
        viewBox="0 0 40 26"
        className={`inline-block shrink-0 align-middle drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)] ${dims.wide} ${className}`}
        aria-hidden="true"
      >
        <path
          d={
            isLeft
              ? 'M8 3 H33 C35 3 36 4.5 36 6.5 V18 C36 21 33 23 29 23 H11 C6 23 4 19 5 13 L6.5 5.5 C6.8 4 7.3 3 8 3 Z'
              : 'M7 3 H32 C32.7 3 33.2 4 33.5 5.5 L35 13 C36 19 34 23 29 23 H11 C7 23 4 21 4 18 V6.5 C4 4.5 5 3 7 3 Z'
          }
          fill="#231f1b"
          stroke="#fbbf24"
          strokeWidth="2"
        />
        <text
          x="20"
          y="17.5"
          textAnchor="middle"
          fill="#fde68a"
          fontFamily="var(--font-display, sans-serif)"
          fontWeight="900"
          fontSize="12"
        >
          {label}
        </text>
      </svg>
    );
  }

  // 4. ANALOG STICK CLICKS (10 = L3/LS, 11 = R3/RS)
  if (buttonIndex === 10 || buttonIndex === 11) {
    const label = style === 'ps' ? (buttonIndex === 10 ? 'L3' : 'R3') : buttonIndex === 10 ? 'LS' : 'RS';
    return (
      <svg
        viewBox="0 0 28 28"
        className={`inline-block shrink-0 align-middle drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)] ${dims.round} ${className}`}
        aria-hidden="true"
      >
        <circle cx="14" cy="14" r="12" fill="#181715" stroke="#d6b47c" strokeWidth="2" />
        <circle cx="14" cy="14" r="8.2" fill="#2c2925" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
        <text
          x="14"
          y="17.6"
          textAnchor="middle"
          fill="#fef3c7"
          fontFamily="var(--font-display, sans-serif)"
          fontWeight="900"
          fontSize="9.5"
        >
          {label}
        </text>
      </svg>
    );
  }

  // 5. D-PAD (12=Up, 13=Down, 14=Left, 15=Right)
  if (buttonIndex >= 12 && buttonIndex <= 15) {
    const hiUp = buttonIndex === 12;
    const hiDown = buttonIndex === 13;
    const hiLeft = buttonIndex === 14;
    const hiRight = buttonIndex === 15;
    return (
      <svg
        viewBox="0 0 28 28"
        className={`inline-block shrink-0 align-middle drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)] ${dims.round} ${className}`}
        aria-hidden="true"
      >
        <rect x="10.5" y="2.5" width="7" height="9" rx="1.2" fill={hiUp ? '#fbbf24' : '#2b2926'} stroke="#0f0e0d" strokeWidth="1.4" />
        <rect x="10.5" y="16.5" width="7" height="9" rx="1.2" fill={hiDown ? '#fbbf24' : '#2b2926'} stroke="#0f0e0d" strokeWidth="1.4" />
        <rect x="2.5" y="10.5" width="9" height="7" rx="1.2" fill={hiLeft ? '#fbbf24' : '#2b2926'} stroke="#0f0e0d" strokeWidth="1.4" />
        <rect x="16.5" y="10.5" width="9" height="7" rx="1.2" fill={hiRight ? '#fbbf24' : '#2b2926'} stroke="#0f0e0d" strokeWidth="1.4" />
        <rect x="10.5" y="10.5" width="7" height="7" fill="#1e1c1a" />
      </svg>
    );
  }

  // 6. MENU / OPTIONS / SHARE / VIEW (8, 9) or fallback
  const fallback =
    buttonIndex === 9
      ? style === 'ps'
        ? 'OPT'
        : '≡'
      : buttonIndex === 8
        ? style === 'ps'
          ? 'SHR'
          : 'VIEW'
        : `B${buttonIndex}`;

  return (
    <span
      className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded-sm bg-[#23201c] border border-amber-300/60 font-display font-extrabold text-[10px] leading-none text-amber-100 shadow-sm ${className}`}
    >
      {fallback}
    </span>
  );
};

export const GamepadActionIcon: React.FC<{
  action: GamepadAction;
  settings: GameSettings;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}> = ({ action, settings, size = 'sm', className = '' }) => (
  <GamepadButtonIcon
    buttonIndex={settings.gamepadBindings[action]}
    style={settings.gamepadIconStyle}
    size={size}
    className={className}
  />
);
