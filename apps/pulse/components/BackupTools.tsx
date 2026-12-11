'use client'
import { useRef } from 'react'
import { Download, Upload } from 'lucide-react'
import { sanitizeSettings } from '@/lib/settings'
import { parseBackup, serializeBackup } from '@/lib/library-backup'
import { useLibrary } from '@/stores/library'
import { allBuckets, replaceStats } from '@/stores/stats'
import { useSettings } from '@/stores/settings'
import { showToast } from '@/stores/toast'

/** Export the whole library to a file and restore it later. Import is validated completely before anything changes. */
export function BackupTools() {
  const input = useRef<HTMLInputElement>(null)

  const exportFile = () => {
    const { liked, recent, playlists } = useLibrary.getState()
    // sanitizeSettings keeps only the known setting fields, dropping the store's action functions
    const settings = sanitizeSettings(useSettings.getState())
    const text = serializeBackup({ liked: Object.values(liked), recent, playlists, settings, stats: allBuckets() }, Date.now())
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `pulse-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const importFile = async (file: File) => {
    const parsed = parseBackup(await file.text())
    if (!parsed.ok) { showToast(parsed.error); return }
    const d = parsed.data
    if (!window.confirm(`Replace your library with this backup (${d.liked.length} liked songs, ${d.playlists.length} playlists, ${d.stats.length} months of listening)? This cannot be undone.`)) return
    useLibrary.getState().replaceAll(d)
    useSettings.setState(d.settings)
    replaceStats(d.stats)
    showToast('Library restored')
  }

  return (
    <>
      <button className="btn" onClick={exportFile}><Download size={17} />Export backup</button>
      <button className="btn" onClick={() => input.current?.click()}><Upload size={17} />Import backup</button>
      <input ref={input} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importFile(f) }} />
    </>
  )
}
