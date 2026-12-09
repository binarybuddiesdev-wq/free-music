import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { dedupLocalStorage } from '@/lib/dedup-storage'

interface UIState {
  sidebarCollapsed: boolean
  setSidebarCollapsed: (v: boolean) => void
  toggleSidebar: () => void
  /** Aria's sidebar is hidden entirely (its own flag: the legacy rail also collapses itself on phones). */
  ariaSidebarClosed: boolean
  toggleAriaSidebar: () => void
  queueOpen: boolean
  setQueueOpen: (v: boolean) => void
  toggleQueue: () => void
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      ariaSidebarClosed: false,
      toggleAriaSidebar: () => set((s) => ({ ariaSidebarClosed: !s.ariaSidebarClosed })),
      queueOpen: false,
      setQueueOpen: (v) => set({ queueOpen: v }),
      toggleQueue: () => set((s) => ({ queueOpen: !s.queueOpen })),
    }),
    { name: 'ytm-ui', storage: createJSONStorage(() => dedupLocalStorage), skipHydration: true }
  )
)
