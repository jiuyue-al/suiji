import React from 'react';

interface CloverAIIconProps {
  className?: string;
}

/**
 * Custom four-leaf heart-clover AI emblem inspired by the user's reference artwork.
 * Clean symmetrical 4 heart-shaped petals with a gentle organic tilt and crisp silhouette.
 */
export const CloverAIIcon: React.FC<CloverAIIconProps> = ({ className = 'size-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <g transform="rotate(-11 12 12)">
      {/* Top heart petal */}
      <path d="M12 11.6 C10.3 8.8 7.5 7.4 8.5 4.4 C9.3 2.3 11.4 3.0 12 4.9 C12.6 3.0 14.7 2.3 15.5 4.4 C16.5 7.4 13.7 8.8 12 11.6 Z" />
      {/* Right heart petal */}
      <path
        d="M12 11.6 C10.3 8.8 7.5 7.4 8.5 4.4 C9.3 2.3 11.4 3.0 12 4.9 C12.6 3.0 14.7 2.3 15.5 4.4 C16.5 7.4 13.7 8.8 12 11.6 Z"
        transform="rotate(90 12 12)"
      />
      {/* Bottom heart petal */}
      <path
        d="M12 11.6 C10.3 8.8 7.5 7.4 8.5 4.4 C9.3 2.3 11.4 3.0 12 4.9 C12.6 3.0 14.7 2.3 15.5 4.4 C16.5 7.4 13.7 8.8 12 11.6 Z"
        transform="rotate(180 12 12)"
      />
      {/* Left heart petal */}
      <path
        d="M12 11.6 C10.3 8.8 7.5 7.4 8.5 4.4 C9.3 2.3 11.4 3.0 12 4.9 C12.6 3.0 14.7 2.3 15.5 4.4 C16.5 7.4 13.7 8.8 12 11.6 Z"
        transform="rotate(270 12 12)"
      />
      {/* Luminous center core */}
      <circle cx="12" cy="12" r="1.45" />
    </g>
  </svg>
);
