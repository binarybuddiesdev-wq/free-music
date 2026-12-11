'use client'
import { useMemo, useState } from 'react'
import { BarChart3, Clapperboard, Copy, Play, Trash2 } from 'lucide-react'
import { Cover } from '@/components/Cover'
import { YearStory } from '@/components/YearStory'
import { TrackRow } from '@/components/TrackRow'
import { formatListening, peakHour, periodRange, personalityOf, summarize, type Period } from '@/lib/listening-stats'
import { hourLabel, PERSONALITY_COPY, shortDate } from '@/lib/replay-year'
import { trackOf } from '@/lib/recommend'
import { allBuckets, clearStats, useStatsRevision } from '@/stores/stats'
import { usePlayer } from '@/stores/player'
import { showToast } from '@/stores/toast'

const PERIODS: Array<{ id: Period; label: string }> = [{ id: 'week', label: 'This week' }, { id: 'month', label: 'This month' }, { id: 'year', label: 'This year' }, { id: 'all', label: 'All time' }]

export default function ReplayPage() {
  const revision = useStatsRevision((s) => s.revision)
  const [period, setPeriod] = useState<Period>('month')
  const [story, setStory] = useState(false)
  const summary = useMemo(() => {
    const { from, to } = periodRange(period, new Date())
    return summarize(allBuckets(), from, to)
    // revision changes whenever listening is recorded
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, revision])
  const topSongs = summary.songs.slice(0, 10)
  const queue = useMemo(() => topSongs.flatMap((s) => (s.track ? [trackOf(s.track)] : [])), [topSongs])
  const peak = peakHour(summary.hours)
  const personality = personalityOf(summary.hours)
  const maxHour = Math.max(1, ...summary.hours)
  const empty = summary.songs.length === 0

  const copySummary = () => {
    const lines = [`My Pulse replay · ${PERIODS.find((p) => p.id === period)?.label}`, `${formatListening(summary.totalMs)} · ${summary.totalPlays} plays`, ...summary.songs.slice(0, 5).map((s, i) => `${i + 1}. ${s.title} — ${s.subtitle}`)]
    void navigator.clipboard?.writeText(lines.join('\n')).then(() => showToast('Summary copied'), () => showToast('Could not copy'))
  }

  return (
    <div className="page replay">
      <h1 className="hero">Replay</h1>
      <p className="hint">Your listening, kept on this device. A song counts as played after half of it.</p>
      <div className="tabs" role="tablist" aria-label="Period">
        {PERIODS.map((p) => <button key={p.id} role="tab" aria-selected={period === p.id} onClick={() => setPeriod(p.id)}>{p.label}</button>)}
      </div>

      {empty ? (
        <div className="notice">Nothing here yet. Play some music and your Replay builds itself.</div>
      ) : (
        <>
          <div className="stat-tiles">
            <div><b>{formatListening(summary.totalMs)}</b><span>listened</span></div>
            <div><b>{summary.totalPlays}</b><span>plays</span></div>
            <div><b>{summary.distinctSongs}</b><span>songs</span></div>
            <div><b>{summary.distinctArtists}</b><span>artists</span></div>
          </div>
          <div className="list-actions">
            <button className="btn primary" onClick={() => setStory(true)}><Clapperboard size={17} />Year in review</button>
            <button className="btn" onClick={() => usePlayer.getState().playQueue(queue)} disabled={!queue.length}><Play size={17} fill="currentColor" />Play top songs</button>
            <button className="btn" onClick={copySummary}><Copy size={17} />Copy summary</button>
          </div>

          <section aria-labelledby="r-songs"><h2 id="r-songs">Top songs</h2>
            <div className="list">{topSongs.map((s, i) => s.track && <TrackRow key={s.key} track={trackOf(s.track)} queue={queue} position={i + 1} />)}</div>
          </section>

          <section aria-labelledby="r-artists"><h2 id="r-artists">Top artists</h2>
            <ol className="ranked">
              {summary.artists.slice(0, 8).map((a, i) => (
                <li key={a.key}><span className="rank-n">{i + 1}</span><Cover src={a.cover} className="rank-art round" /><span className="rank-main"><b>{a.title}</b><i>{formatListening(a.ms)} · {a.plays} plays</i></span></li>
              ))}
            </ol>
          </section>

          {summary.albums.length > 0 && (
            <section aria-labelledby="r-albums"><h2 id="r-albums">Top albums</h2>
              <ol className="ranked">
                {summary.albums.slice(0, 6).map((a, i) => (
                  <li key={a.key}><span className="rank-n">{i + 1}</span><Cover src={a.cover} className="rank-art" /><span className="rank-main"><b>{a.title}</b><i>{a.subtitle} · {formatListening(a.ms)}</i></span></li>
                ))}
              </ol>
            </section>
          )}

          <section aria-labelledby="r-clock"><h2 id="r-clock">When you listen</h2>
            <div className="hours" role="img" aria-label={peak !== null ? `Most listening around ${hourLabel(peak)}` : 'Listening by hour'}>
              {summary.hours.map((h, i) => <span key={i} className={i === peak ? 'is-peak' : ''} style={{ height: `${Math.max(4, (h / maxHour) * 100)}%` }} title={`${hourLabel(i)}: ${formatListening(h)}`} />)}
            </div>
            <div className="hours-axis"><span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>11 PM</span></div>
            {personality && <p className="hint"><BarChart3 size={14} aria-hidden="true" /> {PERSONALITY_COPY[personality].title}: {PERSONALITY_COPY[personality].line}{summary.busiestDay ? ` Busiest day: ${shortDate(summary.busiestDay.date)} (${formatListening(summary.busiestDay.ms)}).` : ''}</p>}
          </section>

          <div className="library-tools"><button className="btn" onClick={() => { if (window.confirm('Delete all listening history and stats?')) { clearStats(); showToast('Listening history cleared') } }}><Trash2 size={17} />Clear stats</button></div>
        </>
      )}
      {story && <YearStory onClose={() => setStory(false)} />}
    </div>
  )
}
