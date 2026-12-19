// src/app/site/SmartImage.tsx
'use client'

import { useEffect, useRef, useState } from 'react'

/** A picture that simply disappears (instead of showing a broken-image icon) if its link fails. */
export default function SmartImage({
  src,
  alt,
  className,
  sizes,
  srcSet,
  eager,
}: {
  src: string
  alt: string
  className?: string
  sizes?: string
  srcSet?: string
  eager?: boolean
}) {
  const [failed, setFailed] = useState(false)
  const ref = useRef<HTMLImageElement>(null)

  // If the picture failed before this component became interactive, the error event was missed.
  useEffect(() => {
    const el = ref.current
    if (el && el.complete && el.naturalWidth === 0) setFailed(true)
  }, [])

  if (failed) return null
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      srcSet={srcSet}
      sizes={sizes}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  )
}
