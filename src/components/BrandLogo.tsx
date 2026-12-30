import React from 'react';

export const BrandLogo: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  return (
    <div className="flex items-center gap-2 shrink-0 select-none">
      <img
        src="/brand-logo.png"
        alt="Madaripur-E-Commerce"
        className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl object-cover shadow-md ring-1 ring-white/40 shrink-0 bg-[#FC6902]"
      />
      {!compact && (
        <div className="flex flex-col text-left leading-tight min-w-0">
          <span className="font-display text-[13px] sm:text-base font-extrabold tracking-tight text-white whitespace-nowrap">
            Madaripur-E-Commerce
          </span>
          <span className="text-[10px] sm:text-[11px] font-medium text-white/90 whitespace-nowrap truncate max-w-[165px] sm:max-w-none">
            মাদারীপুর অনলাইন মার্কেটপ্লেস
          </span>
        </div>
      )}
    </div>
  );
};
