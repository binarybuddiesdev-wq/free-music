'use client'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { clampGain, EQ_BAND_COUNT } from '@/lib/equalizer'
import { DEFAULT_SETTINGS, sanitizeSettings, type Settings } from '@/lib/settings'

interface SettingsState extends Settings {
  set: <K extends keyof Settings>(key: K, value: Settings[K]) => void
  setEqBand: (index: number, db: number) => void
  reset: () => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (key, value) => set({ [key]: value } as Pick<Settings, typeof key>),
      setEqBand: (index, db) =>
        set((s) => {
          if (index < 0 || index >= EQ_BAND_COUNT) return s
          const eqGains = [...s.eqGains]
          eqGains[index] = clampGain(db)
          return { eqGains }
        }),
      reset: () => set(DEFAULT_SETTINGS),
    }),
    {
      name: 'pulse-settings',
      version: 1,
      skipHydration: true,
      partialize: (s): Settings => ({
        crossfadeSeconds: s.crossfadeSeconds, speed: s.speed, eqEnabled: s.eqEnabled, eqGains: s.eqGains,
        quality: s.quality, normalizeVolume: s.normalizeVolume, videoHeight: s.videoHeight, artworkTheme: s.artworkTheme, reduceMotion: s.reduceMotion, autoDownloadLiked: s.autoDownloadLiked, wifiOnlyDownloads: s.wifiOnlyDownloads, statsForNerds: s.statsForNerds,
      }),
      merge: (persisted, current) => ({ ...current, ...sanitizeSettings(persisted) }),
    },
  ),
)
