'use client'
import { useSettingsStore } from '@/stores/settings.store'
import type { UiMode } from '@/lib/ui-mode'

/** Mounts its children only in the given interface, so the other interfaces' chrome is not in the DOM at all. */
export function ModeGate({ mode, children }: { mode: UiMode; children: React.ReactNode }) {
  const uiMode = useSettingsStore((s) => s.uiMode)
  return uiMode === mode ? <>{children}</> : null
}
