import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { useQueueStore } from '../stores/queue.store.ts'
import { useLibraryStore } from '../stores/library.store.ts'
import { useSettingsStore, clampLyricsOffset, MAX_LYRICS_OFFSET } from '../stores/settings.store.ts'
import { usePlayerStore, playElement } from '../stores/player.store.ts'

// These tests drive the REAL stores (see test/alias-loader.mjs), never a local re-implementation.

const song = (id, extra = {}) => ({
  id,
  title: `Title ${id}`,
  artist: `Artist ${id}`,
  album: `Album ${id}`,
  duration: 200,
  image: '',
  downloadUrl: `https://cdn.example/${id}_320.mp4`,
  language: 'telugu',
  ...extra,
})

/** Minimal HTMLAudioElement stand-in recording what the store does to it. */
function fakeAudio({ playRejects } = {}) {
  const el = {
    currentTime: 0,
    volume: 1,
    muted: false,
    plays: 0,
    paused: true,
    play() {
      el.plays += 1
      el.paused = false
      return playRejects ? Promise.reject(playRejects) : Promise.resolve()
    },
    pause() {
      el.paused = true
    },
  }
  return el
}

beforeEach(() => {
  useQueueStore.setState({ queue: [], shuffledQueue: [], qIndex: 0, shuffleOn: false, repeatMode: 'none' })
  useLibraryStore.setState({ likedSongs: {}, history: [], playlists: {} })
  usePlayerStore.setState({
    currentSong: null,
    isPlaying: false,
    isLoading: false,
    mode: 'audio',
    progress: 0,
    savedTimeForVideo: 0,
    audioRef: null,
  })
})

test('queue store: repeat mode cycles none -> all -> one -> none', () => {
  const { toggleRepeat } = useQueueStore.getState()
  const seen = []
  for (let i = 0; i < 3; i++) {
    toggleRepeat()
    seen.push(useQueueStore.getState().repeatMode)
  }
  assert.deepEqual(seen, ['all', 'one', 'none'])
})

test('queue store: shuffle keeps every song and puts the playing one first', () => {
  const songs = ['a', 'b', 'c', 'd', 'e'].map((id) => song(id))
  useQueueStore.getState().setQueue(songs, 2)
  useQueueStore.getState().toggleShuffle()
  const { shuffledQueue, qIndex, shuffleOn } = useQueueStore.getState()
  assert.ok(shuffleOn)
  assert.equal(qIndex, 0)
  assert.equal(shuffledQueue[0].id, 'c')
  assert.deepEqual(shuffledQueue.map((s) => s.id).sort(), ['a', 'b', 'c', 'd', 'e'])
})

test('queue store: addToQueue / appendSongs refuse songs that are already queued', () => {
  const queue = useQueueStore.getState()
  queue.setQueue([song('1'), song('2')], 0)
  assert.equal(useQueueStore.getState().addToQueue(song('2')), false)
  assert.equal(useQueueStore.getState().addToQueue(song('3')), true)
  useQueueStore.getState().appendSongs([song('1'), song('4')])
  assert.deepEqual(useQueueStore.getState().queue.map((s) => s.id), ['1', '2', '3', '4'])
})

test('library store: toggleLike adds then removes a song', () => {
  const s = song('x')
  useLibraryStore.getState().toggleLike(s)
  assert.ok(useLibraryStore.getState().likedSongs.x)
  useLibraryStore.getState().toggleLike(s)
  assert.equal(useLibraryStore.getState().likedSongs.x, undefined)
})

test('library store: playlists created in the same millisecond get distinct ids', () => {
  const realNow = Date.now
  Date.now = () => 1_700_000_000_000
  try {
    const first = useLibraryStore.getState().createPlaylist('One')
    const second = useLibraryStore.getState().createPlaylist('Two')
    assert.notEqual(first, second)
    assert.equal(Object.keys(useLibraryStore.getState().playlists).length, 2)
  } finally {
    Date.now = realNow
  }
})

test('library store: history is most-recent-first, de-duplicated and capped at 200', () => {
  const { addToHistory } = useLibraryStore.getState()
  for (let i = 0; i < 250; i++) addToHistory(song(String(i)))
  addToHistory(song('100'))
  const { history } = useLibraryStore.getState()
  assert.equal(history.length, 200)
  assert.equal(history[0].id, '100')
  assert.equal(history.filter((h) => h.id === '100').length, 1)
})

test('settings store: setLyricsOffset clamps, rounds and rejects non-finite input', () => {
  const { setLyricsOffset } = useSettingsStore.getState()
  setLyricsOffset(99)
  assert.equal(useSettingsStore.getState().lyricsOffset, MAX_LYRICS_OFFSET)
  setLyricsOffset(-99)
  assert.equal(useSettingsStore.getState().lyricsOffset, -MAX_LYRICS_OFFSET)
  setLyricsOffset(0.26)
  assert.equal(useSettingsStore.getState().lyricsOffset, 0.3)
  setLyricsOffset(Number.NaN)
  assert.equal(useSettingsStore.getState().lyricsOffset, 0)
  assert.equal(clampLyricsOffset(Infinity), 0)
})

test('player store: replaying the loaded song restarts it without raising the loading flag', () => {
  const audio = fakeAudio()
  const s = song('same')
  usePlayerStore.setState({ currentSong: s, audioRef: { current: audio } })
  audio.currentTime = 42
  usePlayerStore.getState().playSong(s, [s], 0)
  // The source does not change, so no canplay/playing event would ever clear a raised flag
  assert.equal(usePlayerStore.getState().isLoading, false)
  assert.equal(audio.currentTime, 0)
  assert.equal(audio.plays, 1)
})

test('player store: a different song raises the loading flag until its source is ready', () => {
  usePlayerStore.setState({ currentSong: song('a'), audioRef: { current: fakeAudio() } })
  usePlayerStore.getState().playSong(song('b'), [song('b')], 0)
  assert.equal(usePlayerStore.getState().isLoading, true)
})

test('player store: the video hand-off position never leaks into another track', () => {
  usePlayerStore.setState({ currentSong: song('a'), savedTimeForVideo: 80 })
  usePlayerStore.getState().playSong(song('b'), [song('b')], 0)
  assert.equal(usePlayerStore.getState().savedTimeForVideo, 0)

  usePlayerStore.setState({ savedTimeForVideo: 55 })
  useQueueStore.getState().setQueue([song('b'), song('c')], 0)
  usePlayerStore.getState().next()
  assert.equal(usePlayerStore.getState().savedTimeForVideo, 0)
})

test('player store: pausing during video mode leaves video so the iframe stops', () => {
  usePlayerStore.setState({ mode: 'video', isPlaying: true, audioRef: { current: fakeAudio() } })
  usePlayerStore.getState().pause()
  const { mode, isPlaying } = usePlayerStore.getState()
  assert.equal(mode, 'audio')
  assert.equal(isPlaying, false)
})

test('playElement: a rejected play() resets the UI, but an AbortError (superseded load) does not', async () => {
  usePlayerStore.setState({ isPlaying: true, isLoading: true })
  playElement(fakeAudio({ playRejects: new DOMException('superseded', 'AbortError') }))
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(usePlayerStore.getState().isPlaying, true)

  playElement(fakeAudio({ playRejects: new DOMException('blocked', 'NotAllowedError') }))
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(usePlayerStore.getState().isPlaying, false)
  assert.equal(usePlayerStore.getState().isLoading, false)
})

test('player store: pausing in video mode hands the audio element the video position', () => {
  const audio = fakeAudio()
  usePlayerStore.setState({ mode: 'video', isPlaying: true, savedTimeForVideo: 73, audioRef: { current: audio } })
  usePlayerStore.getState().pause()
  const state = usePlayerStore.getState()
  assert.equal(audio.currentTime, 73)
  assert.equal(state.progress, 73)
  assert.equal(state.savedTimeForVideo, 0)
  assert.equal(state.mode, 'audio')
})

test('player store: switching back to audio resumes at the video position and plays', () => {
  const audio = fakeAudio()
  usePlayerStore.setState({ mode: 'video', savedTimeForVideo: 41, audioRef: { current: audio } })
  usePlayerStore.getState().switchToAudio()
  assert.equal(audio.currentTime, 41)
  assert.equal(audio.plays, 1)
  assert.equal(usePlayerStore.getState().mode, 'audio')
})
