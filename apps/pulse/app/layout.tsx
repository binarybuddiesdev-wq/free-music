import type { Metadata, Viewport } from 'next'
import './globals.css'
import './controls.css'
import './replay.css'
import { AudioEngine } from '@/components/AudioEngine'
import { Dock } from '@/components/Dock'
import { NowPlaying } from '@/components/NowPlaying'
import { Providers } from '@/components/Providers'
import { QueuePanel } from '@/components/QueuePanel'
import { Rail } from '@/components/Rail'
import { Toaster } from '@/components/Toaster'

export const metadata: Metadata = {
  title: 'Pulse',
  icons: { icon: '/icon.svg', apple: '/icon-192.png' },
  description: 'A music player built on YouTube Music. Personal project; not affiliated with YouTube or Google.',
}
export const viewport: Viewport = { themeColor: '#0a0a12', colorScheme: 'dark' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <AudioEngine />
          <div className="app">
            <Rail />
            <main className="main">{children}</main>
          </div>
          <Dock />
          <NowPlaying />
          <QueuePanel />
          <Toaster />
        </Providers>
      </body>
    </html>
  )
}
