'use client'
import { useEffect } from 'react'
import { useLibrary } from '@/stores/library'
import { useSettings } from '@/stores/settings'

/** Restores the saved library after hydration (skipHydration keeps server and client markup identical). */
export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    void useLibrary.persist.rehydrate()
    void useSettings.persist.rehydrate()
  }, [])
  return <>{children}</>
}
