'use client'
import { QueueDrawer } from '@/components/player/QueueDrawer'
import { usePlayerStore } from '@/stores/player.store'

export function MainShell({ children }: { children: React.ReactNode }) {
  // The mini player is fixed to the bottom: reserve its height so the last rows are never hidden behind it
  const hasPlayer = usePlayerStore((s) => s.currentSong !== null)
  return (
    <div
      id="main-shell"
      className="main-shell"
      style={{
        paddingTop: 56,
        paddingBottom: hasPlayer ? 'var(--player-inset)' : 0,
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
      }}
    >
      {children}
      <QueueDrawer />
    </div>
  )
}
