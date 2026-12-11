/**
 * Blob URLs of downloaded songs, by video id. Kept outside React so the audio engine can ask synchronously whether a
 * song is available offline. The download store owns every URL: it creates them and revokes them on removal.
 */
const urls = new Map<string, string>()

export const offlineUrl = (id: string): string | undefined => urls.get(id)

export function setOfflineUrl(id: string, blob: Blob): void {
  const old = urls.get(id)
  if (old) URL.revokeObjectURL(old)
  urls.set(id, URL.createObjectURL(blob))
}

export function dropOfflineUrl(id: string): void {
  const old = urls.get(id)
  if (old) URL.revokeObjectURL(old)
  urls.delete(id)
}

export function dropAllOfflineUrls(): void {
  for (const url of urls.values()) URL.revokeObjectURL(url)
  urls.clear()
}
