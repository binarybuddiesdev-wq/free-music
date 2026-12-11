'use client'
import { useEffect } from 'react'
import { useLibrary } from '@/stores/library'

/** Restores the saved library after hydration (skipHydration keeps server and client markup identical). */
export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => { void useLibrary.persist.rehydrate() }, [])
  return <>{children}</>
}
