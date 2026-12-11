import { lastfmSignature, primaryArtist } from './scrobble-rules.ts'

export interface ListenInfo { artist: string; title: string; album: string; duration: number }

const LISTENBRAINZ = 'https://api.listenbrainz.org/1'
const LASTFM = 'https://ws.audioscrobbler.com/2.0/'

/** Thrown for answers that retrying cannot fix (bad token), so they are not queued forever. */
export class RejectedError extends Error {}

const metadata = (l: ListenInfo) => ({
  artist_name: l.artist,
  track_name: l.title,
  ...(l.album ? { release_name: l.album } : {}),
  additional_info: { media_player: 'Pulse', submission_client: 'Pulse', ...(l.duration ? { duration: Math.round(l.duration) } : {}) },
})

async function listenbrainz(token: string, body: unknown): Promise<void> {
  const res = await fetch(`${LISTENBRAINZ}/submit-listens`, { method: 'POST', headers: { Authorization: `Token ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (res.status === 401 || res.status === 400) throw new RejectedError(`ListenBrainz refused the listen (${res.status})`)
  if (!res.ok) throw new Error(`ListenBrainz unavailable (${res.status})`)
}

export const listenbrainzScrobble = (token: string, l: ListenInfo, listenedAt: number): Promise<void> =>
  listenbrainz(token, { listen_type: 'single', payload: [{ listened_at: listenedAt, track_metadata: metadata(l) }] })

export const listenbrainzNowPlaying = (token: string, l: ListenInfo): Promise<void> =>
  listenbrainz(token, { listen_type: 'playing_now', payload: [{ track_metadata: metadata(l) }] })

/** The user name a ListenBrainz token belongs to, or null if the token is not valid. */
export async function validateListenbrainz(token: string): Promise<string | null> {
  const res = await fetch(`${LISTENBRAINZ}/validate-token`, { headers: { Authorization: `Token ${token}` } })
  if (!res.ok) throw new Error('ListenBrainz is unavailable right now')
  const body = (await res.json()) as { valid?: boolean; user_name?: string }
  return body.valid && body.user_name ? body.user_name : null
}

async function lastfm(params: Record<string, string>, secret: string): Promise<Record<string, unknown>> {
  const signed = { ...params, api_sig: lastfmSignature(params, secret), format: 'json' }
  const res = await fetch(LASTFM, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(signed) })
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: number; message?: string }
  if (body.error) {
    // 4 auth failed, 9 invalid session, 10 invalid key, 26 key suspended: retrying will not help; 11, 16, 29 are temporary
    if ([4, 9, 10, 26, 6, 13, 14].includes(body.error)) throw new RejectedError(body.message ?? 'Last.fm refused the request')
    throw new Error(body.message ?? 'Last.fm is unavailable')
  }
  if (!res.ok) throw new Error(`Last.fm unavailable (${res.status})`)
  return body
}

export interface LastfmSession { session: string; user: string }

/** Password login (Last.fm's mobile flow). The password is sent once to Last.fm and never stored. */
export async function lastfmLogin(key: string, secret: string, username: string, password: string): Promise<LastfmSession> {
  const body = await lastfm({ method: 'auth.getMobileSession', api_key: key, username, password }, secret)
  const s = body.session as { key?: string; name?: string } | undefined
  if (!s?.key) throw new RejectedError('Last.fm did not return a session')
  return { session: s.key, user: s.name ?? username }
}

export const lastfmScrobble = (key: string, secret: string, session: string, l: ListenInfo, listenedAt: number): Promise<unknown> =>
  lastfm({ method: 'track.scrobble', api_key: key, sk: session, 'artist[0]': primaryArtist(l.artist), 'track[0]': l.title, 'timestamp[0]': String(listenedAt), ...(l.album ? { 'album[0]': l.album } : {}), ...(l.duration ? { 'duration[0]': String(Math.round(l.duration)) } : {}) }, secret)

export const lastfmNowPlaying = (key: string, secret: string, session: string, l: ListenInfo): Promise<unknown> =>
  lastfm({ method: 'track.updateNowPlaying', api_key: key, sk: session, artist: primaryArtist(l.artist), track: l.title, ...(l.album ? { album: l.album } : {}), ...(l.duration ? { duration: String(Math.round(l.duration)) } : {}) }, secret)
