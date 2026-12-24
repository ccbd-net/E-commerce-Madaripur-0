import React from 'react';

export const BrandLogo: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  return (
    <div className="flex items-center gap-2 shrink-0 select-none">
      <div className="h-9 w-9 rounded-lg bg-white flex items-center justify-center shadow-sm shrink-0">
        <svg viewBox="0 0 40 40" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M14 14C14 10.686 16.686 8 20 8C23.314 8 26 10.686 26 14"
            stroke="#F85606"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <rect x="8" y="14" width="24" height="20" rx="4" fill="#F85606" />
          <path
            d="M14 29V19H17L20 24.2L23 19H26V29H23.2V23.4L20.8 27.6H19.2L16.8 23.4V29H14Z"
            fill="#FFFFFF"
          />
        </svg>
      </div>
      {!compact && (
        <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white whitespace-nowrap">
          Madaripur
        </span>
      )}
    </div>
  );
};
