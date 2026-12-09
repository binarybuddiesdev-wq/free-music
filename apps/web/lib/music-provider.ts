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
} from './saavn'
import { withFallback } from './provider-fallback'

/**
 * The catalogue operations the API routes need. Routes depend on this shape, not on JioSaavn, so a
 * second source only has to implement it and be added to `providers` below (first one wins; the next
 * is tried only when one throws).
 */
export type MusicProvider = {
  searchSongs: typeof searchSongs
  searchAlbums: typeof searchAlbums
  searchArtists: typeof searchArtists
  searchPlaylists: typeof searchPlaylists
  getAlbumDetails: typeof getAlbumDetails
  getPlaylistSongs: typeof getPlaylistSongs
  getArtistDetails: typeof getArtistDetails
  getSectionSongs: typeof getSectionSongs
  getSongRecommendations: typeof getSongRecommendations
  suggestSongs: typeof suggestSongs
}

export const saavnProvider: MusicProvider = {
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
}

const providers: MusicProvider[] = [saavnProvider]

export const musicProvider: MusicProvider = withFallback(providers)
