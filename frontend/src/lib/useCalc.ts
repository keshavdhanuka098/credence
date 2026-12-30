import { useEffect, useState } from 'react'
import { API_URL, calculate } from '../services/api'
import type { Assessment, Business, Financials } from '../types'
import { assess, liquidity, type Thresholds } from './model'

type Result = { assessment: Assessment; liquidity: ReturnType<typeof liquidity> }

export function useCalc(b: Business, financials: Financials, cash: number, thresholds: Thresholds) {
  const [state, setState] = useState<{ key?: string; data?: Result; error?: string }>({})
  const [attempt, setAttempt] = useState(0)
  const key = JSON.stringify({ business_id: b.id, financials, cash, thresholds })
  useEffect(() => {
    if (!API_URL) return
    const stop = new AbortController()
    const timer = setTimeout(() => {
      calculate(JSON.parse(key), stop.signal)
        .then(data => setState({ key, data }))
        .catch(e => { if (!stop.signal.aborted) setState({ key, error: String(e) }) })
    }, 120)
    return () => { clearTimeout(timer); stop.abort() }
  }, [key, attempt])
  const retry = () => { setState({}); setAttempt(n => n + 1) }
  if (!API_URL) return { data: { assessment: assess(b, financials, thresholds), liquidity: liquidity(cash, financials) }, error: undefined, retry }
  // Keep the last result on screen while a slider change is in flight, but never one for another business.
  const data = state.key && JSON.parse(state.key).business_id === b.id ? state.data : undefined
  return { data, error: state.error, retry }
}
