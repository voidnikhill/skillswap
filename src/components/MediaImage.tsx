import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { MediaAsset } from '../lib/media';

interface MediaImageProps {
  asset: MediaAsset;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
}

/**
 * Resilient editorial image container with graceful styled fallback
 * so no broken image frame can ever appear.
 */
export function MediaImage({
  asset,
  className = '',
  imgClassName = '',
  priority = false,
}: MediaImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={asset.alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br ${asset.fallbackGradient} text-white/90 ${className}`}
      >
        <BookOpen className="h-7 w-7 opacity-80" aria-hidden="true" />
        <span className="mt-2 text-xs font-semibold tracking-wide opacity-85">
          {asset.label}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-slate-200/80 dark:bg-slate-800/80 ${className}`}
    >
      <img
        src={asset.src}
        alt={asset.alt}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-0'
        } ${imgClassName}`}
      />
    </div>
  );
}
