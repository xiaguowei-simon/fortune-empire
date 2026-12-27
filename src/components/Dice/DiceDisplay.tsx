import React from 'react';
import type { DiceRoll } from '../../types/game';

interface DiceDisplayProps {
  roll: DiceRoll | null;
  isRolling?: boolean;
  size?: number;
}

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 25],
    [72, 25],
    [28, 50],
    [72, 50],
    [28, 75],
    [72, 75],
  ],
};

const SingleDie: React.FC<{ value: number; size: number; isRolling: boolean; isDoubles: boolean }> = ({
  value,
  size,
  isRolling,
  isDoubles,
}) => {
  const pips = PIP_POSITIONS[value] ?? PIP_POSITIONS[1];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{
        filter: isDoubles
          ? 'drop-shadow(0 4px 10px rgba(212,175,55,0.55))'
          : 'drop-shadow(0 4px 8px rgba(7,17,30,0.35))',
        transform: isRolling ? 'rotate(18deg) scale(1.06)' : 'rotate(0deg) scale(1)',
        transition: 'transform 0.16s ease',
      }}
    >
      <defs>
        <linearGradient id="dieIvory" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fffdf7" />
          <stop offset="100%" stopColor="#e8dfc8" />
        </linearGradient>
      </defs>
      <rect
        x="4"
        y="4"
        width="92"
        height="92"
        rx="18"
        fill="url(#dieIvory)"
        stroke={isDoubles ? '#d4af37' : '#8c7a56'}
        strokeWidth={isDoubles ? '5' : '3'}
      />
      {pips.map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r={value === 1 ? 11 : 8.5}
          fill={value === 1 || value === 4 ? '#b82c2c' : '#122640'}
        />
      ))}
    </svg>
  );
};

export const DiceDisplay: React.FC<DiceDisplayProps> = ({
  roll,
  isRolling = false,
  size = 44,
}) => {
  const d1 = roll?.die1 ?? 6;
  const d2 = roll?.die2 ?? 6;
  const isDoubles = Boolean(roll?.isDoubles);

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <SingleDie value={d1} size={size} isRolling={isRolling} isDoubles={isDoubles} />
      <SingleDie value={d2} size={size} isRolling={isRolling} isDoubles={isDoubles} />
    </div>
  );
};
