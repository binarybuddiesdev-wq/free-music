import { NextRequest, NextResponse } from 'next/server'
import {
  searchSongs,
  searchAlbums,
  searchArtists,
  searchPlaylists,
  getAlbumDetails,
  getPlaylistSongs,
  getArtistDetails,
  getSectionSongs,
  getSongRecommendations,
  suggestSongs,
} from '@/lib/saavn'
import {
  sanitizeString,
  sanitizeSafeId,
  sanitizeLanguage,
  sanitizeSearchType,
  sanitizePage,
} from '@/lib/security'
import { guardRequest } from '@/lib/api-guard'
import { logger } from '@/lib/logger'

export async function GET(req: NextRequest) {
  const isSuggest = req.nextUrl.searchParams.get('suggest') === '1'
  // Typeahead gets its own, larger bucket so typing can't exhaust the page-load budget
  const guard = isSuggest ? guardRequest(req, 'suggest', 120) : guardRequest(req, 'search', 60)
  if (guard.blocked) return guard.blocked
  const successHeaders = guard.successHeaders

  // Input validation & sanitization (XSS, injection, boundary limits)
  const { searchParams } = req.nextUrl
  const q = sanitizeString(searchParams.get('q'), 150)
  const lang = sanitizeLanguage(searchParams.get('lang'))
  const section = sanitizeString(searchParams.get('section'), 50) || null
  const type = sanitizeSearchType(searchParams.get('type'))
  const page = sanitizePage(searchParams.get('page'))
  const albumId = sanitizeSafeId(searchParams.get('albumId'))
  const playlistId = sanitizeSafeId(searchParams.get('playlistId'))
  const artistId = sanitizeSafeId(searchParams.get('artistId'))
  const recommendSongId = sanitizeSafeId(searchParams.get('recommendSongId'))

  try {
    if (isSuggest) {
      const songs = q ? await suggestSongs(q, lang) : []
      return NextResponse.json({ type: 'suggestions', page: 1, songs, results: songs }, { headers: successHeaders })
    }

    // 0. Recommendations / Radio mode lookup
    if (recommendSongId) {
      const artist = sanitizeString(searchParams.get('artist'), 100) || undefined
      const songs = await getSongRecommendations(recommendSongId, artist, lang)
      return NextResponse.json(
        { type: 'recommendations', page: 1, songs, results: songs },
        { headers: successHeaders }
      )
    }

    // 1. Specific album songs lookup
    if (albumId) {
      const { album, songs } = await getAlbumDetails(albumId)
      return NextResponse.json(
        { type: 'album_songs', page: 1, album, songs, results: songs },
        { headers: successHeaders }
      )
    }

    // 2. Specific playlist songs lookup
    if (playlistId) {
      const songs = await getPlaylistSongs(playlistId)
      return NextResponse.json(
        { type: 'playlist_songs', page: 1, songs, results: songs },
        { headers: successHeaders }
      )
    }

    // 3. Specific artist details lookup
    if (artistId) {
      const data = await getArtistDetails(artistId)
      if (!data) {
        return NextResponse.json(
          { type: 'artist_details', error: 'Artist not found', artist: null, songs: [], albums: [], results: [] },
          { status: 404, headers: guard.errorHeaders }
        )
      }
      return NextResponse.json(
        {
          type: 'artist_details',
          page: 1,
          artist: data.artist,
          songs: data.songs,
          albums: data.albums,
          results: data.songs,
        },
        { headers: successHeaders }
      )
    }

    // 4. Home section songs lookup
    if (section) {
      const songs = await getSectionSongs(section, lang, page)
      return NextResponse.json(
        { type: 'songs', page, songs, results: songs },
        { headers: successHeaders }
      )
    }

    // 5. Categorized searches
    switch (type) {
      case 'albums': {
        const albums = await searchAlbums(q, lang, page)
        return NextResponse.json(
          { type: 'albums', page, results: albums, albums, songs: [] },
          { headers: successHeaders }
        )
      }
      case 'artists': {
        const artists = await searchArtists(q, lang, page)
        return NextResponse.json(
          { type: 'artists', page, results: artists, artists, songs: [] },
          { headers: successHeaders }
        )
      }
      case 'playlists': {
        const playlists = await searchPlaylists(q, lang, page)
        return NextResponse.json(
          { type: 'playlists', page, results: playlists, playlists, songs: [] },
          { headers: successHeaders }
        )
      }
      case 'songs':
      default: {
        const songs = await searchSongs(q, lang, page)
        return NextResponse.json(
          { type: 'songs', page, results: songs, songs },
          { headers: successHeaders }
        )
      }
    }
  } catch (err) {
    logger.error('Error handling /api/search request', err, { q, type, page, lang })
    return NextResponse.json(
      { type, page, songs: [], albums: [], artists: [], playlists: [], results: [] },
      { status: 502, headers: guard.errorHeaders }
    )
  }
}
