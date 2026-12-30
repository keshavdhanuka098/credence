import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { DEFAULT_THRESHOLDS, type Thresholds } from './model'

export const store = {
  get<T>(k: string, fallback: T, area: 'local' | 'session' = 'local'): T {
    try { const v = window[`${area}Storage`].getItem(k); return v ? (JSON.parse(v) as T) : fallback } catch { return fallback }
  },
  set(k: string, v: unknown, area: 'local' | 'session' = 'local') {
    try { window[`${area}Storage`].setItem(k, JSON.stringify(v)) } catch { }
  },
}

export interface Settings { reduceMotion: boolean; anomalyAlerts: boolean; evidenceAlerts: boolean; thresholds: Thresholds; analyst: string }
const DEFAULTS: Settings = { reduceMotion: false, anomalyAlerts: true, evidenceAlerts: true, thresholds: DEFAULT_THRESHOLDS, analyst: 'Demo Analyst' }

interface Ctx { settings: Settings; update: (p: Partial<Settings>) => void; reduced: boolean }
const SettingsCtx = createContext<Ctx | null>(null)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, set] = useState<Settings>(() => ({ ...DEFAULTS, ...store.get('credence.settings.v2', {}) }))
  const [system, setSystem] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setSystem(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  const reduced = system || settings.reduceMotion
  useEffect(() => { document.documentElement.classList.toggle('reduce-motion', reduced) }, [reduced])
  const update = (p: Partial<Settings>) => set(s => { const n = { ...s, ...p }; store.set('credence.settings.v2', n); return n })
  return <SettingsCtx.Provider value={{ settings, update, reduced }}>{children}</SettingsCtx.Provider>
}
export const useSettings = () => useContext(SettingsCtx)!
