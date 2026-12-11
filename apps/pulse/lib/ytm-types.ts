// Types shared with client code. `lib/ytm.ts` is server-only, so the client must not import from it.
export interface Card {
  kind: 'playlist' | 'album' | 'artist'
  id: string
  title: string
  subtitle: string
  cover: string
}
