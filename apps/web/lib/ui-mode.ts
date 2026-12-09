/**
 * Which interface the user picked: the original look ("legacy") or the redesigned one ("modern").
 * Stored in settings and mirrored to `<html data-ui>` before first paint so a reload never flashes
 * the other look.
 *
 * Pure module: no imports (unit-tested with node --test).
 */
export type UiMode = 'legacy' | 'modern' | 'studio' | 'marquee' | 'aria'

export const UI_MODES: readonly UiMode[] = ['aria', 'marquee', 'studio', 'modern', 'legacy']

/** Names shown in Settings > Interface. To add an interface: extend UiMode, UI_MODES, this map and ship a stylesheet scoped to its data-ui. */
export const UI_MODE_LABELS: Record<UiMode, string> = {
  aria: 'Aria (Apple Music style)',
  marquee: 'Marquee (poster)',
  studio: 'Studio (3D)',
  modern: 'Modern (glass)',
  legacy: 'Legacy (original)',
}
export const DEFAULT_UI_MODE: UiMode = 'aria'

/** Anything stored by hand or by an older version that is not a known mode falls back to the default. */
export function normalizeUiMode(value: unknown): UiMode {
  return value === 'legacy' || value === 'modern' || value === 'studio' || value === 'marquee' || value === 'aria' ? value : DEFAULT_UI_MODE
}

/** Reads the mode out of the raw persisted settings JSON (what the pre-paint script sees). */
export function uiModeFromSettingsJson(raw: string | null): UiMode {
  if (!raw) return DEFAULT_UI_MODE
  try {
    const parsed: unknown = JSON.parse(raw)
    const state = typeof parsed === 'object' && parsed !== null ? (parsed as { state?: unknown }).state : undefined
    const mode = typeof state === 'object' && state !== null ? (state as { uiMode?: unknown }).uiMode : undefined
    return normalizeUiMode(mode)
  } catch {
    // Corrupt settings JSON: use the default look
    return DEFAULT_UI_MODE
  }
}
