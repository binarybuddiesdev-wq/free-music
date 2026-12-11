import Link from 'next/link'
import { Dumbbell, Guitar, Heart, PartyPopper, Smile, Sparkles, Sunrise, CloudRain, type LucideIcon } from 'lucide-react'

interface Category { label: string; query: string; icon: LucideIcon; from: string; to: string }

/** Category tiles for Browse: each opens a search for that mood. Colours are fixed on purpose (like Apple's tiles). */
const CATEGORIES: Category[] = [
  { label: 'Happy', query: 'happy upbeat songs', icon: Smile, from: '#ff9a3c', to: '#ff5e62' },
  { label: 'Romantic', query: 'romantic love songs', icon: Heart, from: '#ff5f8f', to: '#c2185b' },
  { label: 'Devotional', query: 'devotional songs', icon: Sunrise, from: '#f6b73c', to: '#d9480f' },
  { label: 'Sad', query: 'sad emotional songs', icon: CloudRain, from: '#5b7cfa', to: '#2f3e9e' },
  { label: 'Party', query: 'party dance songs', icon: PartyPopper, from: '#c471f5', to: '#fa71cd' },
  { label: 'Chill', query: 'chill relaxing songs', icon: Sparkles, from: '#2dd4bf', to: '#0e7490' },
  { label: 'Workout', query: 'workout motivation songs', icon: Dumbbell, from: '#34d399', to: '#15803d' },
  { label: 'Folk', query: 'folk traditional songs', icon: Guitar, from: '#a3724a', to: '#5b3a1e' },
]

export function AriaBrowseTiles() {
  return (
    <nav className="ar-tiles" aria-label="Browse categories">
      {CATEGORIES.map(({ label, query, icon: Icon, from, to }) => (
        <Link
          key={label}
          href={`/search?q=${encodeURIComponent(query)}`}
          className="ar-tile"
          style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
        >
          <span className="ar-tile-label">{label}</span>
          <Icon className="ar-tile-icon" size={64} strokeWidth={1.4} aria-hidden="true" />
        </Link>
      ))}
    </nav>
  )
}
