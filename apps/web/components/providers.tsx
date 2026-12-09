'use client'
import { QueryClient, QueryClientProvider, dehydrate, hydrate, type DehydratedState } from '@tanstack/react-query'
import { useState, useEffect, useLayoutEffect } from 'react'
import { PERSIST_KEY, shouldPersistQuery, wrapPersisted, unwrapPersisted } from '@/lib/query-persist'
import { useLibraryStore } from '@/stores/library.store'
import { useSettingsStore, applyTheme, applyFontSize, applyUiMode } from '@/stores/settings.store'
import { useUIStore } from '@/stores/ui.store'
import { useQueueStore } from '@/stores/queue.store'
import { usePlayerStore } from '@/stores/player.store'
import { showToast } from '@/components/ui/Toast'

// useLayoutEffect warns during SSR; on the server there is nothing to rehydrate anyway
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

const PERSIST_DEBOUNCE_MS = 2000
// Keeps a pathological cache from eating the localStorage quota
const PERSIST_MAX_BYTES = 1_500_000

/** Restores the last catalogue data before first paint, then keeps it saved (debounced). */
function useQueryCachePersistence(client: QueryClient) {
  useIsoLayoutEffect(() => {
    try {
      const state = unwrapPersisted(window.localStorage.getItem(PERSIST_KEY), Date.now())
      if (state) hydrate(client, state as DehydratedState)
    } catch {
      // Unreadable or incompatible cache: start empty, the network fills it
    }

    let timer: ReturnType<typeof setTimeout> | null = null
    const save = () => {
      try {
        const raw = wrapPersisted(
          dehydrate(client, { shouldDehydrateQuery: (q) => shouldPersistQuery(q.queryKey, q.state.status) }),
          Date.now()
        )
        if (raw.length <= PERSIST_MAX_BYTES) window.localStorage.setItem(PERSIST_KEY, raw)
      } catch {
        // Quota exceeded or storage disabled: caching is an optimisation only
      }
    }
    const unsubscribe = client.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated') return
      if (timer) clearTimeout(timer)
      timer = setTimeout(save, PERSIST_DEBOUNCE_MS)
    })
    const flush = () => {
      if (timer) {
        clearTimeout(timer)
        timer = null
        save()
      }
    }
    window.addEventListener('pagehide', flush)
    return () => {
      unsubscribe()
      window.removeEventListener('pagehide', flush)
      if (timer) clearTimeout(timer)
    }
  }, [client])
}

function StoreHydrator() {
  // Layout effect: stores are restored before the first paint, so there is no flash of default settings
  useIsoLayoutEffect(() => {
    useLibraryStore.persist.rehydrate()
    const res = useSettingsStore.persist.rehydrate()
    if (res && typeof (res as Promise<void>).then === 'function') {
      (res as Promise<void>).then(() => {
        const { theme, fontSize, uiMode } = useSettingsStore.getState()
        applyTheme(theme)
        applyFontSize(fontSize)
        applyUiMode(uiMode)
      })
    } else {
      const { theme, fontSize, uiMode } = useSettingsStore.getState()
      applyTheme(theme)
      applyFontSize(fontSize)
      applyUiMode(uiMode)
    }
    useUIStore.persist.rehydrate()
    useQueueStore.persist.rehydrate()
    usePlayerStore.persist.rehydrate()

    // 1. Network status notifications
    const handleOnline = () => {
      showToast('Back online — streaming enabled')
    }
    const handleOffline = () => {
      showToast('You are offline — playing downloaded songs')
    }
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    // 2. Service Worker registration with update prompt (production only)
    if ('serviceWorker' in navigator) {
      if (process.env.NODE_ENV === 'production') {
        const register = () => {
          navigator.serviceWorker
            .register('/sw.js')
            .then((reg) => {
              reg.addEventListener('updatefound', () => {
                const newWorker = reg.installing
                if (!newWorker) return
                newWorker.addEventListener('statechange', () => {
                  if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                    showToast('A new version is ready', { actionLabel: 'Reload', onAction: () => window.location.reload() })
                  }
                })
              })
            })
            .catch(() => {})
        }
        // The effect usually runs after 'load' already fired — the old code never registered then
        if (document.readyState === 'complete') register()
        else window.addEventListener('load', register, { once: true })
      } else {
        // Dev: remove any worker left from a production build so it can't serve stale chunks
        navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister())).catch(() => {})
      }
    }

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])
  return null
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5 * 60 * 1000, // 5 minutes cache validity
            gcTime: 10 * 60 * 1000,
            retry: 1,
            refetchOnWindowFocus: false, // Prevents battery and network drain on tab switch
            refetchOnReconnect: true,
          },
        },
      })
  )

  useQueryCachePersistence(queryClient)

  return (
    <QueryClientProvider client={queryClient}>
      <StoreHydrator />
      {children}
    </QueryClientProvider>
  )
}
