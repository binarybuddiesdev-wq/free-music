'use client'
import { useState } from 'react'

/** Artwork with a soft fade-in and a neutral placeholder while it loads or if it fails. */
export function Cover({ src, alt = '', className = '' }: { src: string; alt?: string; className?: string }) {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  return (
    <span className={`cover ${className}`} data-state={state}>
      {src && state !== 'failed' && (
        // eslint-disable-next-line @next/next/no-img-element -- remote artwork of unknown size; optimisation is off by design
        <img src={src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onLoad={() => setState('ready')} onError={() => setState('failed')} />
      )}
    </span>
  )
}
