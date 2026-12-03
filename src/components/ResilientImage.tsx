import React, { useEffect, useState } from 'react';
import { Compass } from 'lucide-react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackLabel,
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0E1933] via-[#0A1226] to-[#131B3A] border border-slate-800/80 text-slate-300 p-4 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Compass className="w-7 h-7 text-cyan-400/80 mb-2" />
        {fallbackLabel && (
          <span className="text-xs text-slate-400 text-center max-w-[180px] truncate">
            {fallbackLabel}
          </span>
        )}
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
