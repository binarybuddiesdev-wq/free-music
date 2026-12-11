'use client'
import { useState } from 'react'
import { lastfmLogin, validateListenbrainz } from '@/lib/scrobble-clients'
import { useScrobble } from '@/stores/scrobble'
import { showToast } from '@/stores/toast'

/** Connect ListenBrainz (a token) and Last.fm (your own API key). Credentials stay on this device. */
export function ScrobblePanel() {
  const token = useScrobble((s) => s.listenbrainzToken)
  const lbUser = useScrobble((s) => s.listenbrainzUser)
  const lastfm = useScrobble((s) => s.lastfm)
  const pending = useScrobble((s) => s.pending.length)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [fm, setFm] = useState({ key: '', secret: '', user: '', password: '' })

  const connectLb = async () => {
    setBusy(true)
    try {
      const user = await validateListenbrainz(draft.trim())
      if (!user) { showToast('That ListenBrainz token is not valid'); return }
      useScrobble.getState().setListenbrainz(draft.trim(), user)
      setDraft('')
      showToast(`Connected to ListenBrainz as ${user}`)
    } catch (e) { showToast(e instanceof Error ? e.message : 'Could not reach ListenBrainz') } finally { setBusy(false) }
  }

  const connectFm = async () => {
    setBusy(true)
    try {
      const { session, user } = await lastfmLogin(fm.key.trim(), fm.secret.trim(), fm.user.trim(), fm.password)
      useScrobble.getState().setLastfm({ key: fm.key.trim(), secret: fm.secret.trim(), session, user })
      setFm({ key: '', secret: '', user: '', password: '' })
      showToast(`Connected to Last.fm as ${user}`)
    } catch (e) { showToast(e instanceof Error ? e.message : 'Could not reach Last.fm') } finally { setBusy(false) }
  }

  return (
    <section className="panel" aria-labelledby="h-scrobble">
      <h2 id="h-scrobble">Scrobbling</h2>
      <p className="hint">A song is reported after you have listened to half of it (at most four minutes). Credentials stay on this device and are not part of backups.</p>

      <div className="scrobble-block">
        <b>ListenBrainz</b>
        {token ? (
          <div className="scrobble-row"><span>Connected as {lbUser}</span><button className="btn" onClick={() => useScrobble.getState().setListenbrainz('', '')}>Disconnect</button></div>
        ) : (
          <form className="scrobble-row" onSubmit={(e) => { e.preventDefault(); void connectLb() }}>
            <input className="field" type="password" autoComplete="off" placeholder="User token from listenbrainz.org/settings" aria-label="ListenBrainz user token" value={draft} onChange={(e) => setDraft(e.target.value)} />
            <button className="btn" disabled={busy || !draft.trim()} type="submit">Connect</button>
          </form>
        )}
      </div>

      <div className="scrobble-block">
        <b>Last.fm</b>
        {lastfm ? (
          <div className="scrobble-row"><span>Connected as {lastfm.user}</span><button className="btn" onClick={() => useScrobble.getState().setLastfm(null)}>Disconnect</button></div>
        ) : (
          <form className="scrobble-form" onSubmit={(e) => { e.preventDefault(); void connectFm() }}>
            <input className="field" placeholder="API key" aria-label="Last.fm API key" autoComplete="off" value={fm.key} onChange={(e) => setFm({ ...fm, key: e.target.value })} />
            <input className="field" type="password" placeholder="Shared secret" aria-label="Last.fm shared secret" autoComplete="off" value={fm.secret} onChange={(e) => setFm({ ...fm, secret: e.target.value })} />
            <input className="field" placeholder="Last.fm username" aria-label="Last.fm username" autoComplete="username" value={fm.user} onChange={(e) => setFm({ ...fm, user: e.target.value })} />
            <input className="field" type="password" placeholder="Password (sent to Last.fm once, not saved)" aria-label="Last.fm password" autoComplete="current-password" value={fm.password} onChange={(e) => setFm({ ...fm, password: e.target.value })} />
            <button className="btn" disabled={busy || !fm.key || !fm.secret || !fm.user || !fm.password} type="submit">Connect</button>
            <small className="hint">Make a free API key at last.fm/api/account/create.</small>
          </form>
        )}
      </div>
      {pending > 0 && <p className="hint">{pending} listen(s) waiting to be sent.</p>}
    </section>
  )
}
