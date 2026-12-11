'use client'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { Play, Sparkles } from 'lucide-react'
import { Cover } from './Cover'
import { Shelf, TrackCard } from './Shelf'
import { blend, listenAgain, pickSeeds, tasteProfile, topArtistsByTaste, type Taste } from '@/lib/recommend'
import { useApi } from '@/lib/use-api'
import type { Track } from '@/lib/types'
import { useLibrary } from '@/stores/library'
import { usePlayer } from '@/stores/player'
import { allBuckets } from '@/stores/stats'

/** A song heard this often is "known": suggestions skip it so the shelf is about finding things. */
const KNOWN_SCORE = 6

/**
 * Home shelves built from what the listener plays and likes: favourites to hear again, favourite artists, a mix, and
 * "because you listened to…" shelves seeded by the songs that matter most right now. Everything is computed on this
 * device from the stored listening history; nothing about it is sent anywhere except the song id used as a seed.
 */
export function ForYou() {
  const liked = useLibrary((s) => s.liked)
  const [profile, setProfile] = useState<Taste[] | null>(null)

  // Read after mount: storage is not available while rendering on the server
  useEffect(() => { setProfile(tasteProfile(allBuckets(), Object.values(liked), Date.now())) }, [liked])

  const seeds = useMemo(() => (profile ? pickSeeds(profile, 3) : []), [profile])
  const again = useMemo(() => (profile ? listenAgain(profile, Date.now(), 14) : []), [profile])
  const artists = useMemo(() => (profile ? topArtistsByTaste(profile, 10) : []), [profile])
  const known = useMemo(() => new Set((profile ?? []).filter((t) => t.score >= KNOWN_SCORE).map((t) => t.track.id)), [profile])
  if (!profile || profile.length === 0) return null

  return (
    <>
      {again.length > 0 && <Shelf title="Listen again">{again.map((t) => <TrackCard key={t.id} track={t} queue={again} />)}</Shelf>}
      {seeds.length > 0 && <MadeForYou seeds={seeds} exclude={known} />}
      {artists.length >= 3 && (
        <Shelf title="Your artists">
          {artists.map((a) => (
            <Link key={a.name} className="card" href={`/search?q=${encodeURIComponent(a.name)}`}>
              <Cover src={a.cover} className="card-art round" /><b>{a.name}</b><i>Artist</i>
            </Link>
          ))}
        </Shelf>
      )}
      {seeds.slice(0, 2).map((seed) => <BecauseShelf key={seed.id} seed={seed} exclude={known} />)}
    </>
  )
}

function useSuggestions(seed: Track): Track[] | null {
  const { data } = useApi<{ tracks: Track[] }>(`/api/next?id=${seed.id}`)
  return data?.tracks ?? null
}

function BecauseShelf({ seed, exclude }: { seed: Track; exclude: ReadonlySet<string> }) {
  const suggestions = useSuggestions(seed)
  const tracks = useMemo(() => (suggestions ? blend([suggestions], new Set([seed.id, ...exclude]), 14) : []), [suggestions, seed.id, exclude])
  if (tracks.length === 0) return null
  return <Shelf title={`Because you listened to ${seed.title}`}>{tracks.map((t) => <TrackCard key={t.id} track={t} queue={tracks} />)}</Shelf>
}

/** One mix across the listener's top songs; plays as a queue. */
function MadeForYou({ seeds, exclude }: { seeds: Track[]; exclude: ReadonlySet<string> }) {
  const a = useSuggestions(seeds[0])
  const b = useSuggestions(seeds[1] ?? seeds[0])
  const c = useSuggestions(seeds[2] ?? seeds[0])
  const mix = useMemo(() => blend([a ?? [], b ?? [], c ?? []], new Set([...seeds.map((s) => s.id), ...exclude]), 30), [a, b, c, seeds, exclude])
  if (mix.length < 5) return null
  const covers = mix.slice(0, 4)
  return (
    <Shelf title="Made for you">
      <button className="card mix-card" onClick={() => usePlayer.getState().playQueue([...seeds.slice(0, 1), ...mix])}>
        <span className="card-art-wrap">
          <span className="mix-art">{covers.map((t) => <Cover key={t.id} src={t.cover} />)}</span>
          <span className="card-play" aria-hidden="true"><Play size={20} fill="currentColor" /></span>
        </span>
        <b><Sparkles size={14} aria-hidden="true" /> Your mix</b><i>Based on what you play</i>
      </button>
    </Shelf>
  )
}
