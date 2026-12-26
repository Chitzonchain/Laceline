import { useState } from 'react';

interface SneakerImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
}

export function SneakerImage({ src, alt, className = '', loading = 'lazy' }: SneakerImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-[#141418] text-[#7A7A85] ${className}`}
      >
        <svg
          width="48"
          height="28"
          viewBox="0 0 48 28"
          fill="none"
          aria-hidden="true"
          className="mb-2 opacity-50"
        >
          <path
            d="M4 21C4 16 7 12 10 8L15 11C19 13 24 12 27 8L30 12C35 15 41 16 44 19V22C44 23.1 43.1 24 42 24H6C4.9 24 4 23.1 4 22V21Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M4 21H44" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <span className="text-xs px-4 text-center truncate max-w-full">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
