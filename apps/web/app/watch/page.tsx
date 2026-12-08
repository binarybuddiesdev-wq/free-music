'use client'
import { useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { usePlayerStore } from '@/stores/player.store'
import { videoIdQuery } from '@/lib/detail-queries'
import { VideoPlayer } from '@/components/player/VideoPlayer'

function WatchContent() {
  const searchParams = useSearchParams()
  const videoIdParam = searchParams.get('v')
  const currentSong = usePlayerStore((s) => s.currentSong)
  const savedTime = usePlayerStore((s) => s.savedTimeForVideo)
  const switchToAudio = usePlayerStore((s) => s.switchToAudio)
  const audioRef = usePlayerStore((s) => s.audioRef)
  const setMode = usePlayerStore((s) => s.setMode)

  // Resolve the video for the current song unless the URL already names one
  const videoQuery = videoIdQuery(currentSong)
  const { data: resolvedId, isLoading: isResolvingVideo } = useQuery({
    ...videoQuery,
    enabled: videoQuery.enabled && !videoIdParam,
  })
  const videoId = videoIdParam ?? resolvedId?.videoId

  // Video takes over from audio: silence the audio element while it plays
  useEffect(() => {
    if (!videoId) return
    audioRef?.current?.pause()
    setMode('video')
  }, [videoId, audioRef, setMode])

  // VideoPlayer keeps the saved position current, so switching back resumes from where the video is
  const handleSwitchToAudio = () => switchToAudio()

  if (!currentSong && !videoIdParam) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', color: 'var(--text-tertiary)' }}>
        No song selected. Play a song first.
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
      {/* Switch back to audio */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', maxWidth: 854 }}>
        {currentSong && (
          <div>
            <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>{currentSong.title}</div>
            <div style={{ fontSize: '0.8125rem', color: 'var(--text-tertiary)' }}>{currentSong.artist}</div>
          </div>
        )}
        <button
          onClick={handleSwitchToAudio}
          style={{
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
            color: 'var(--text-primary)',
            borderRadius: 20,
            padding: '6px 16px',
            fontSize: '0.8125rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          ♪ Switch to audio
        </button>
      </div>

      {/* YouTube player */}
      <div style={{ width: '100%', maxWidth: 854, aspectRatio: '16/9', background: '#000', borderRadius: 8, overflow: 'hidden' }}>
        {videoId ? (
          <VideoPlayer key={videoId} videoId={videoId} startAt={savedTime} />
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-tertiary)', flexDirection: 'column', gap: 8 }}>
            <div>{isResolvingVideo ? 'Searching for video…' : 'Video not available for this track'}</div>
            <div style={{ fontSize: '0.75rem' }}>You can switch back to audio playback above</div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function WatchPage() {
  return (
    <Suspense>
      <WatchContent />
    </Suspense>
  )
}
