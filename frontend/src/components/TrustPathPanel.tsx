import { useEffect, useState } from 'react'
import { inr, pct } from '../lib/format'
import { trustPath, type Lever, type TrustPath } from '../lib/path'
import { useSettings } from '../lib/settings'
import { API_URL } from '../services/api'
import type { Business } from '../types'
import CalcStatus from './CalcStatus'

const TEXT: Record<Lever, [string, (v: number) => string]> = {
  revenue: ['Raise monthly revenue', inr], expenses: ['Lower monthly expenses', inr], receivables: ['Collect outstanding receivables', inr],
  repayment: ['Lower monthly repayments', inr], volatility: ['Steady the cashflow', v => `${v.toFixed(0)}% volatility`],
  verification: ['Verify more evidence', v => pct(v)], anomalies: ['Resolve anomaly flags', v => `${v} open`],
}

export default function TrustPathPanel({ b }: { b: Business }) {
  const { thresholds } = useSettings().settings
  const key = JSON.stringify({ business_id: b.id, thresholds })
  const [state, setState] = useState<{ key?: string; data?: TrustPath; error?: string }>({})
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!API_URL) return
    const stop = new AbortController()
    fetch(`${API_URL}/v1/path`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: key, signal: stop.signal })
      .then(async r => { if (!r.ok) throw new Error(`Path to Trust failed (${r.status})`); setState({ key, data: await r.json() }) })
      .catch(e => { if (!stop.signal.aborted) setState({ key, error: String(e) }) })
    return () => stop.abort()
  }, [key, attempt])
  const data = API_URL ? (state.key === key ? state.data : undefined) : trustPath(b, thresholds)
  if (!data) return <CalcStatus error={state.key === key ? state.error : undefined} retry={() => { setState({}); setAttempt(n => n + 1) }} />
  return (
    <section aria-label="Path to Trust" className="grid-bg mb-4 border border-line p-5">
      <h2 className="text-3xl">Path to <em className="text-verify">trust</em></h2>
      <p className="mt-1 text-sm text-mute">{data.target ? `Smallest single changes that would reach ${data.target} risk under this demo scorecard. Not advice or a lending promise.` : 'Already in the lowest risk band.'}</p>
      <ol className="mt-3">{data.options.slice(0, 3).map((o, i) => <li key={o.lever} className="flex flex-wrap items-baseline gap-x-4 border-t border-line py-2"><span className="font-serif text-3xl italic">{i + 1}</span><span className="grow">{TEXT[o.lever][0]}</span><span className="num text-sm">{TEXT[o.lever][1](o.from)} → <span className="text-verify">{TEXT[o.lever][1](o.to)}</span></span></li>)}</ol>
      {data.target && !data.options.length && <p className="mt-2 text-watch">No single change is enough. {data.combined === null ? 'Even all changes together fall short within the tested limits.' : `Moving every lever ${Math.ceil(data.combined * 100)}% of the way to its tested limit would be.`}</p>}
    </section>
  )
}
