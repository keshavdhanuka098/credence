import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DEFAULT_THRESHOLDS } from '../lib/model'
import { useSettings } from '../lib/settings'
import { API_URL } from '../services/api'
import { PageHead, Panel } from '../components/ui'

export default function Settings() {
  const { settings, update } = useSettings()
  const nav = useNavigate()
  const [saved, setSaved] = useState('')
  const set: typeof update = p => { update(p); setSaved('Saved in this browser') }
  const t = settings.thresholds
  const toggle = (k: 'reduceMotion' | 'anomalyAlerts' | 'evidenceAlerts', label: string) => (
    <label className="flex min-h-11 items-center justify-between gap-4 border-b border-line text-sm">{label}<input type="checkbox" className="h-4 w-4" checked={settings[k]} onChange={e => set({ [k]: e.target.checked })} /></label>
  )
  return (
    <>
      <PageHead title="Settings" sub="Preferences apply immediately."><span role="status" className="text-sm text-verify">{saved}</span></PageHead>
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Profile and alerts">
          <label className="mb-4 block text-sm">Display name<input className="field mt-1 w-full" value={settings.analyst} maxLength={40} onChange={e => set({ analyst: e.target.value })} /></label>
          {toggle('anomalyAlerts', 'Anomaly alerts')}{toggle('evidenceAlerts', 'Missing evidence alerts')}{toggle('reduceMotion', 'Reduce motion')}
          <button className="btn mt-4" onClick={() => { try { sessionStorage.removeItem('credence.intro') } catch { } nav('/?intro=1') }}>Replay introduction</button>
        </Panel>
        <Panel title="Risk categories" note="Score points">
          <label className="block text-sm">Low risk above <span className="num">{t.low}</span><input type="range" min={620} max={760} value={t.low} onChange={e => set({ thresholds: { ...t, low: +e.target.value } })} className="block w-full" /></label>
          <label className="mt-3 block text-sm">High risk at or below <span className="num">{t.high}</span><input type="range" min={450} max={610} value={t.high} onChange={e => set({ thresholds: { ...t, high: +e.target.value } })} className="block w-full" /></label>
          <button className="btn mt-4" onClick={() => set({ thresholds: DEFAULT_THRESHOLDS })}>Restore default thresholds</button>
        </Panel>
        <Panel title="Data source" className="xl:col-span-2">
          <p className="text-sm">{API_URL ? 'Synthetic demo records served by the Credence backend.' : 'Synthetic demo data bundled with the interface. No backend is connected.'}</p>
          <p className="mt-2 max-w-2xl text-sm text-mute">The data source is chosen at build time with <code className="num">VITE_API_URL</code>. Either way the records are synthetic.</p>
        </Panel>
      </div>
    </>
  )
}
