'use client'
import { useSearchParams, useRouter } from 'next/navigation'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Suspense } from 'react'
import { useSettingsStore } from '@/stores/settings.store'
import { SongCard } from '@/components/home/SongCard'
import { AriaSongRow } from '@/components/aria/AriaSongRow'
import { AlbumCard } from '@/components/search/AlbumCard'
import { ArtistCard } from '@/components/search/ArtistCard'
import { PlaylistCard } from '@/components/search/PlaylistCard'
import { SkeletonCard } from '@/components/home/SkeletonCard'
import { fetchJson } from '@/lib/fetch-json'
import { searchUrl } from '@/lib/api-urls'
import { mergeSearchPages, pageItems, type SearchResponse } from '@/lib/search-pages'
import type { Song, Album, Artist, SearchPlaylist } from '@/types/music'

const TABS = ['Songs', 'Albums', 'Artists', 'Playlists'] as const
type SearchTab = typeof TABS[number]

/** How many consecutive pages made only of already-shown items are skipped on one "Load more" click. */
const MAX_REDUNDANT_PAGES = 3

function SearchResults() {
  const uiMode = useSettingsStore((s) => s.uiMode)
  const router = useRouter()
  const searchParams = useSearchParams()
  const q = searchParams.get('q') ?? ''
  const typeParam = (searchParams.get('type') ?? 'songs').toLowerCase()
  // The URL is the single source of truth for the tab
  const activeTab: SearchTab = TABS.find((t) => t.toLowerCase() === typeParam) ?? 'Songs'
  const type = activeTab.toLowerCase() as Lowercase<SearchTab>

  const language = useSettingsStore((s) => s.language)

  const handleTabChange = (tab: SearchTab) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('type', tab.toLowerCase())
    router.replace(`/search?${params.toString()}`, { scroll: false })
  }

  const { data, isLoading, isError, refetch, isRefetching, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      // Changing query, language or tab yields a new key, which resets the pages by itself
      queryKey: ['search', q, language, type],
      queryFn: ({ pageParam, signal }: { pageParam: number; signal: AbortSignal }) => fetchJson<SearchResponse>(searchUrl({ q, lang: language, type, page: pageParam }), { signal }),
      initialPageParam: 1,
      // Upstream pages are deduplicated/filtered, so a short or fully-duplicate page is not the end.
      // Only an empty upstream page is.
      getNextPageParam: (lastPage: SearchResponse, _pages: SearchResponse[], lastParam: number) =>
        pageItems(lastPage, type).length > 0 ? lastParam + 1 : undefined,
      enabled: q.length > 0,
      staleTime: 2 * 60 * 1000,
    })

  // Merged as a whole, so a later page can replace an earlier compilation copy with the original release
  const items = mergeSearchPages(data?.pages ?? [], type)

  const handleLoadMore = async () => {
    let shown = items.length
    for (let attempt = 0; attempt < MAX_REDUNDANT_PAGES; attempt++) {
      const result = await fetchNextPage()
      if (result.isError || !result.hasNextPage) return
      const grown = mergeSearchPages(result.data?.pages ?? [], type).length
      if (grown > shown) return
      shown = grown
    }
  }

  if (!q) {
    return (
      <div style={{ textAlign: 'center', marginTop: 80 }}>
        <div style={{ fontSize: '3rem', marginBottom: 16 }}>🔍</div>
        <div style={{ fontSize: '1.125rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
          Search for songs, albums, artists, or playlists
        </div>
        <div style={{ fontSize: '0.8125rem', color: 'var(--text-tertiary)', marginTop: 8 }}>
          Discover music in any language
        </div>
      </div>
    )
  }

  return (
    <div style={{ paddingBottom: 64 }}>
      {/* ── Search Filter Tabs ── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          marginBottom: 24,
          overflowX: 'auto',
          paddingBottom: 4,
          scrollbarWidth: 'none',
        }}
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab
          return (
            <button
              key={tab}
              onClick={() => handleTabChange(tab)}
              style={{
                background: isActive ? 'var(--text-primary)' : 'var(--panel-bg)',
                color: isActive ? 'var(--bg-base)' : 'var(--text-primary)',
                border: '1px solid var(--border)',
                borderRadius: 20,
                padding: '7px 18px',
                fontSize: '0.8125rem',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'all .15s ease',
              }}
            >
              {tab}
            </button>
          )
        })}
      </div>

      <h1 className="search-heading" style={{ fontSize: '0.8125rem', color: 'var(--text-tertiary)', marginBottom: 20, fontWeight: 500, textTransform: 'uppercase', letterSpacing: 0.6 }}>
        {isLoading ? 'Searching…' : `${activeTab} results for "${q}"`}
      </h1>

      {/* ── Loading State ── */}
      {isLoading ? (
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          {Array.from({ length: 12 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : isError ? (
        <div style={{ textAlign: 'center', marginTop: 48 }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.9375rem', marginBottom: 16 }}>
            Something went wrong while searching.
          </div>
          <button
            onClick={() => refetch()}
            disabled={isRefetching}
            style={{
              background: 'var(--panel-bg)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border)',
              borderRadius: 20,
              padding: '8px 22px',
              fontSize: '0.8125rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {isRefetching ? 'Retrying…' : 'Retry'}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div style={{ color: 'var(--text-secondary)', marginTop: 40, fontSize: '0.9375rem', textAlign: 'center' }}>
          No {activeTab.toLowerCase()} found for &quot;{q}&quot;
        </div>
      ) : (
        <div>
          {activeTab === 'Songs' && (
            uiMode === 'aria' ? (
              <div className="ar-list">
                {(items as Song[]).map((song, i) => (
                  <AriaSongRow key={song.id} song={song} queue={items as Song[]} index={i} />
                ))}
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                {(items as Song[]).map((song, i) => (
                  <SongCard key={song.id} song={song} queue={items as Song[]} index={i} />
                ))}
              </div>
            )
          )}

          {activeTab === 'Albums' && (
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              {(items as Album[]).map((album) => (
                <AlbumCard key={album.id} album={album} />
              ))}
            </div>
          )}

          {activeTab === 'Artists' && (
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              {(items as Artist[]).map((artist) => (
                <ArtistCard key={artist.id} artist={artist} />
              ))}
            </div>
          )}

          {activeTab === 'Playlists' && (
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              {(items as SearchPlaylist[]).map((playlist) => (
                <PlaylistCard key={playlist.id} playlist={playlist} />
              ))}
            </div>
          )}

          {/* ── Pagination: Load More Button ── */}
          {hasNextPage && (
            <div style={{ textAlign: 'center', marginTop: 36 }}>
              <button
                onClick={handleLoadMore}
                disabled={isFetchingNextPage}
                style={{
                  background: 'var(--panel-bg)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border)',
                  borderRadius: 24,
                  padding: '10px 32px',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  cursor: isFetchingNextPage ? 'wait' : 'pointer',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                  transition: 'background .15s ease',
                }}
                className="hover-bg-elevated"
              >
                {isFetchingNextPage ? 'Loading more…' : 'Load more'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div style={{ padding: 20, color: 'var(--text-tertiary)' }}>Loading search…</div>}>
      <SearchResults />
    </Suspense>
  )
}
