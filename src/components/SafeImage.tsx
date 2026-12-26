import { useState } from 'react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({ src, alt, className = '', fallbackLabel }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#16161A] via-[#0B0B0D] to-[#211C13] text-[#D9BF86] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          width="36"
          height="36"
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="mb-3 opacity-80"
        >
          <rect x="13" y="4" width="10" height="5" stroke="currentColor" strokeWidth="1.2" />
          <path d="M15 9V12H21V9" stroke="currentColor" strokeWidth="1.2" />
          <rect x="9" y="12" width="18" height="20" stroke="currentColor" strokeWidth="1.2" />
          <line x1="12" y1="20" x2="24" y2="20" stroke="currentColor" strokeWidth="0.9" />
        </svg>
        <span className="font-display text-sm tracking-wide">
          {fallbackLabel || alt || 'Luxury Perfumes'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
