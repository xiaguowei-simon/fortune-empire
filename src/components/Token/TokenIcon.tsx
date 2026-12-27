import React from 'react';
import type { TokenType } from '../../types/game';

interface TokenIconProps {
  token: TokenType;
  color?: string;
  size?: number;
  className?: string;
}

export const TokenIcon: React.FC<TokenIconProps> = ({
  token,
  color = '#d4af37',
  size = 22,
  className,
}) => {
  const renderPath = () => {
    switch (token) {
      case 'car':
        return (
          <>
            <path d="M4 15l1.6-4.4A2 2 0 017.5 9.3h9a2 2 0 011.9 1.3L20 15v3.5a1 1 0 01-1 1h-1a1.5 1.5 0 01-3 0H9a1.5 1.5 0 01-3 0H5a1 1 0 01-1-1V15z" />
            <path d="M7.5 13h9l-.9-2.2h-7.2L7.5 13z" fill="rgba(255,255,255,0.45)" />
          </>
        );
      case 'sailboat':
        return (
          <>
            <path d="M12 3v12h7L12 3z" />
            <path d="M10.5 6.5L5.5 15h5V6.5z" opacity="0.82" />
            <path d="M3.5 17h17l-2.2 3.2H5.7L3.5 17z" />
          </>
        );
      case 'castle':
        return (
          <>
            <path d="M4 20V8h3v3h2V6h6v5h2V8h3v12H4z" />
            <path d="M10 20v-4.5a2 2 0 014 0V20h-4z" fill="rgba(11,25,44,0.65)" />
          </>
        );
      case 'diamond':
        return (
          <>
            <path d="M6.5 4h11l4 5.5L12 20.5 2.5 9.5 6.5 4z" />
            <path d="M2.5 9.5h19M8.5 4l3.5 16.5L15.5 4" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" fill="none" />
          </>
        );
      case 'crown':
        return (
          <>
            <path d="M3 17.5L5 7.5l4.5 4.2L12 5.5l2.5 6.2L19 7.5l2 10H3z" />
            <rect x="3.5" y="18.5" width="17" height="2.2" rx="1" />
          </>
        );
      case 'airplane':
        return (
          <path d="M21 15.5v-2l-7.5-4.5V4.2a1.5 1.5 0 00-3 0V9L3 13.5v2l7.5-2.3v4.6L8.3 19.5V21l3.7-1 3.7 1v-1.5l-2.2-1.7v-4.6L21 15.5z" />
        );
      case 'lighthouse':
        return (
          <>
            <path d="M9 20l1.2-10h3.6L15 20H9z" />
            <rect x="9.5" y="6.5" width="5" height="3" rx="0.8" />
            <path d="M12 3l3.2 3.5H8.8L12 3z" />
            <path d="M5 7.5l3 1M19 7.5l-3 1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </>
        );
      case 'coin':
        return (
          <>
            <circle cx="12" cy="12" r="9" />
            <circle cx="12" cy="12" r="6.3" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.3" />
            <text
              x="12"
              y="15.5"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="800"
              fill="rgba(11,25,44,0.8)"
            >
              $
            </text>
          </>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={color}
      color={color}
      className={className}
      aria-hidden="true"
    >
      {renderPath()}
    </svg>
  );
};
