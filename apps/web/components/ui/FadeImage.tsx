'use client'
import Image, { type ImageProps } from 'next/image'
import { useState } from 'react'

/**
 * next/image that fades in once decoded instead of popping into place. next/image itself calls
 * `onLoad` for images that finished loading before hydration, so cached artwork is covered too.
 */
export function FadeImage({ className, onLoad, alt, ...rest }: ImageProps) {
  const [loaded, setLoaded] = useState(false)
  return (
    <Image
      {...rest}
      alt={alt}
      onLoad={(e) => {
        setLoaded(true)
        onLoad?.(e)
      }}
      className={`img-fade${loaded ? ' img-loaded' : ''}${className ? ` ${className}` : ''}`}
    />
  )
}
