import React from 'react';

interface CloverAIIconProps {
  className?: string;
}

/**
 * Unified SuiJi AI Starlight 4-Point Cross-Star emblem (四芒十字星 + 星光点缀).
 */
export const CloverAIIcon: React.FC<CloverAIIconProps> = ({ className = 'size-4' }) => (
  <svg viewBox="0 0 28 28" fill="currentColor" aria-hidden="true" className={className}>
    {/* Primary sharp slender 4-point cross star */}
    <path d="M13 1.5C13.45 9.8 15.2 13.55 25.5 14C15.2 14.45 13.45 18.2 13 26.5C12.55 18.2 10.8 14.45 0.5 14C10.8 13.55 12.55 9.8 13 1.5Z" />
    {/* Delicate companion micro-sparkle top-right */}
    <path
      d="M22.2 3.2C22.38 5.25 22.95 6.02 25.2 6.2C22.95 6.38 22.38 7.15 22.2 9.2C22.02 7.15 21.45 6.38 19.2 6.2C21.45 6.02 22.02 5.25 22.2 3.2Z"
      opacity="0.82"
    />
    {/* Tiny starlight glimmer dot bottom-left */}
    <circle cx="5.2" cy="22.4" r="1.15" opacity="0.65" />
  </svg>
);
