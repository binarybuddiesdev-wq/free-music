'use client'
import { useState } from 'react'
import { ArrowDown, ArrowUp, Copy, ListEnd, ListPlus, ListStart, Download, DownloadCloud, MoreHorizontal, Radio, Trash2 } from 'lucide-react'
import { Popover } from '@/components/ui/Popover'
import { PlaylistPicker } from './PlaylistPicker'
import type { Track } from '@/lib/types'
import { usePlayer } from '@/stores/player'
import { useLibrary } from '@/stores/library'
import { useDownloads } from '@/stores/downloads'
import { showToast } from '@/stores/toast'

export interface MenuContext {
  /** When the row lives in one of the user's playlists: lets the menu remove or move it. */
  playlistId?: string
  index?: number
  count?: number
}

async function startRadio(track: Track): Promise<void> {
  try {
    const res = await fetch(`/api/next?id=${track.id}`)
    if (!res.ok) throw new Error('radio unavailable')
    const { tracks } = (await res.json()) as { tracks: Track[] }
    usePlayer.getState().playQueue([track, ...tracks.filter((t) => t.id !== track.id)])
  } catch {
    showToast('Could not start a radio right now')
  }
}

/** The "…" menu on a song: queue actions, playlists, radio, link. */
export function SongMenu({ track, context = {} }: { track: Track; context?: MenuContext }) {
  const [view, setView] = useState<'main' | 'playlists'>('main')
  const { playlistId, index = 0, count = 0 } = context
  const saved = useDownloads((d) => Boolean(d.songs[track.id]))
  const link = `https://music.youtube.com/watch?v=${track.id}`
  return (
    <div className="song-menu" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <Popover label={`Actions for ${track.title}`} direction="down"
        trigger={({ open, toggle, id }) => (
          <button className="icon-btn" aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined} aria-label={`More actions for ${track.title}`} data-tip="More" onClick={() => { setView('main'); toggle() }}>
            <MoreHorizontal size={19} />
          </button>
        )}>
        {(close) => view === 'playlists' ? (
          <PlaylistPicker tracks={[track]} onDone={close} />
        ) : (
          <div className="menu-list" role="menu">
            <button className="menu-item" role="menuitem" onClick={() => { usePlayer.getState().playNext(track); showToast('Playing next'); close() }}><ListStart size={17} aria-hidden="true" />Play next</button>
            <button className="menu-item" role="menuitem" onClick={() => { usePlayer.getState().enqueue(track); showToast('Added to queue'); close() }}><ListEnd size={17} aria-hidden="true" />Add to queue</button>
            <button className="menu-item" role="menuitem" onClick={() => setView('playlists')}><ListPlus size={17} aria-hidden="true" />Add to playlist…</button>
            <button className="menu-item" role="menuitem" onClick={() => { void startRadio(track); close() }}><Radio size={17} aria-hidden="true" />Start radio</button>
            {saved
              ? <button className="menu-item" role="menuitem" onClick={() => { void useDownloads.getState().remove(track.id); showToast('Download removed'); close() }}><DownloadCloud size={17} aria-hidden="true" />Remove download</button>
              : <button className="menu-item" role="menuitem" onClick={() => { useDownloads.getState().download(track); showToast('Downloading…'); close() }}><Download size={17} aria-hidden="true" />Download</button>}
            <button className="menu-item" role="menuitem" onClick={() => { void navigator.clipboard?.writeText(link).then(() => showToast('Link copied'), () => showToast('Could not copy the link')); close() }}><Copy size={17} aria-hidden="true" />Copy link</button>
            {playlistId && (
              <>
                <hr />
                <button className="menu-item" role="menuitem" disabled={index <= 0} onClick={() => { useLibrary.getState().moveInPlaylist(playlistId, index, index - 1); close() }}><ArrowUp size={17} aria-hidden="true" />Move up</button>
                <button className="menu-item" role="menuitem" disabled={index >= count - 1} onClick={() => { useLibrary.getState().moveInPlaylist(playlistId, index, index + 1); close() }}><ArrowDown size={17} aria-hidden="true" />Move down</button>
                <button className="menu-item danger" role="menuitem" onClick={() => { useLibrary.getState().removeFromPlaylist(playlistId, index); close() }}><Trash2 size={17} aria-hidden="true" />Remove from playlist</button>
              </>
            )}
          </div>
        )}
      </Popover>
    </div>
  )
}
