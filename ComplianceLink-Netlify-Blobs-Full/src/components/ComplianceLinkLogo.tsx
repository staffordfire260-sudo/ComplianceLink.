import React from 'react';

interface ComplianceLinkLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'banner';
  layout?: 'stacked' | 'horizontal';
  showText?: boolean;
  variant?: 'light' | 'dark' | 'color' | 'monochrome' | 'placard';
  className?: string;
  id?: string;
}

/**
 * Official ComplianceLink Shield & Brand Logo
 * Features:
 * - High-definition Shield with bold outline
 * - Vibrant Blue interlocking ring
 * - Center burning flame (orange / yellow gradient)
 * - COMPLIANCE (Black / White) + LINK (Vibrant Blue)
 * - FIRE PROTECTION • INSPECTION • SAFETY subtitle
 */
export default function ComplianceLinkLogo({
  size = 'md',
  layout = 'horizontal',
  showText = true,
  variant = 'color',
  className = '',
  id = 'compliance-link-logo',
}: ComplianceLinkLogoProps) {
  const gradId = (name: string) => `cl-${id}-${name}`;

  // Shield Emblem SVG
  const renderEmblem = (emblemClass = 'w-10 h-10') => (
    <div className={`shrink-0 flex items-center justify-center ${emblemClass}`}>
      <svg
        viewBox="0 0 120 130"
        className="w-full h-full drop-shadow-md overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Flame Gradient */}
          <linearGradient id={gradId('flame')} x1="50" y1="30" x2="50" y2="100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="25%" stopColor="#f97316" />
            <stop offset="70%" stopColor="#ea580c" />
            <stop offset="100%" stopColor="#c2410c" />
          </linearGradient>

          {/* Inner Flame Glow */}
          <linearGradient id={gradId('flame-inner')} x1="50" y1="40" x2="50" y2="95" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="40%" stopColor="#fde047" />
            <stop offset="100%" stopColor="#f97316" />
          </linearGradient>

          {/* Blue Ring Gradient */}
          <linearGradient id={gradId('blue-ring')} x1="45" y1="45" x2="85" y2="85" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2563eb" />
            <stop offset="50%" stopColor="#1d4ed8" />
            <stop offset="100%" stopColor="#1e3a8a" />
          </linearGradient>

          {/* Blue Link Highlight */}
          <linearGradient id={gradId('link-text')} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#1d4ed8" />
            <stop offset="60%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#3b82f6" />
          </linearGradient>
        </defs>

        {/* --- 1. Shield Container --- */}
        {/* Shield Shadow and Outer Border */}
        <path
          d="M 60 8 L 106 24 C 106 82 60 118 60 118 C 60 118 14 82 14 24 Z"
          fill="#ffffff"
          stroke="#090d16"
          strokeWidth="8"
          strokeLinejoin="round"
        />

        {/* Shield Inner Gloss Rim */}
        <path
          d="M 60 14 L 100 28 C 100 76 60 110 60 110 C 60 110 20 76 20 28 Z"
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="2"
          opacity="0.8"
        />

        {/* --- 2. Blue Interlocking Ring --- */}
        <circle
          cx="70"
          cy="70"
          r="23"
          stroke={`url(#${gradId('blue-ring')})`}
          strokeWidth="9"
          fill="none"
        />

        {/* --- 3. Fire Flame (Interlocking) --- */}
        {/* Main Flame */}
        <path
          d="M 50 32 C 50 32 64 50 56 64 C 50 72 40 78 40 90 C 40 102 52 108 60 108 C 50 102 49 92 53 84 C 58 74 68 68 68 52 C 68 40 58 34 50 32 Z"
          fill={`url(#${gradId('flame')})`}
        />

        {/* Inner Bright Flame Tongue */}
        <path
          d="M 51 44 C 51 44 60 56 55 66 C 51 74 46 78 46 86 C 46 94 53 98 57 98 C 52 94 51 88 53 82 C 56 76 61 72 61 60 C 61 50 55 46 51 44 Z"
          fill={`url(#${gradId('flame-inner')})`}
        />

        {/* Front arc of blue ring to create 3D interlocking illusion */}
        <path
          d="M 60 88 A 23 23 0 0 0 91 60"
          stroke={`url(#${gradId('blue-ring')})`}
          strokeWidth="9"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );

  // Stacked / Banner layout
  if (layout === 'stacked') {
    return (
      <div id={id} className={`flex flex-col items-center justify-center select-none text-center ${className}`}>
        {renderEmblem(size === 'sm' ? 'w-10 h-10' : size === 'lg' ? 'w-16 h-16' : size === 'banner' ? 'w-14 h-14' : 'w-12 h-12')}
        
        {showText && (
          <div className="mt-1.5 flex flex-col items-center">
            <div className="flex items-center gap-1 font-display font-black text-lg sm:text-xl tracking-tight uppercase leading-none">
              <span className={variant === 'dark' ? 'text-slate-900' : variant === 'light' ? 'text-white' : 'text-slate-950'}>
                COMPLIANCE
              </span>
              <span className="text-[#1d4ed8] font-black">
                LINK
              </span>
            </div>
            <p className="text-[7.5px] sm:text-[8.5px] font-black tracking-widest uppercase font-sans text-slate-800 dark:text-slate-200 mt-1">
              FIRE PROTECTION • INSPECTION • SAFETY
            </p>
          </div>
        )}
      </div>
    );
  }

  // Default Horizontal layout
  return (
    <div id={id} className={`flex items-center gap-2.5 sm:gap-3 select-none ${className}`}>
      {renderEmblem(size === 'xs' ? 'w-6 h-6' : size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-12 h-12' : size === 'xl' ? 'w-16 h-16' : 'w-9 h-9')}
      
      {showText && (
        <div className="flex flex-col text-left leading-none">
          <div className="flex items-center gap-1 font-display font-black text-sm sm:text-base tracking-tight uppercase">
            <span className={variant === 'dark' ? 'text-slate-900' : variant === 'light' ? 'text-white' : 'text-slate-950 dark:text-white'}>
              COMPLIANCE
            </span>
            <span className="text-[#1d4ed8] dark:text-blue-400 font-black">
              LINK
            </span>
          </div>
          <p className="text-[6.5px] sm:text-[7.5px] font-bold tracking-wider uppercase font-sans text-slate-700 dark:text-slate-300 mt-0.5 whitespace-nowrap">
            FIRE PROTECTION • INSPECTION • SAFETY
          </p>
        </div>
      )}
    </div>
  );
}
