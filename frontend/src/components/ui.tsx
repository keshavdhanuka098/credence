import { animate, motion } from 'framer-motion'
import { useEffect, useRef, type ReactNode } from 'react'
import type { TooltipContentProps } from 'recharts'
import { useSettings } from '../lib/settings'
import type { MatchStatus, RiskBand } from '../types'

export function PageHead({ title, sub, children }: { title: string; sub: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-4xl tracking-tight sm:text-6xl">{title}</h1><p className="mt-1 max-w-2xl text-sm text-mute">{sub}</p></div>
      {children}
    </div>
  )
}

export function Panel({ title, note, className = '', children }: { title?: string; note?: string; className?: string; children: ReactNode }) {
  return (
    <section className={`min-w-0 border border-line bg-panel/80 p-4 sm:p-5 ${className}`}>
      {title && <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-lg">{title}</h2>{note && <span className="text-xs text-mute">{note}</span>}</div>}
      {children}
    </section>
  )
}

export function Counter({ value, decimals = 0, suffix = '' }: { value: number; decimals?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const prev = useRef(0)
  const { reduced } = useSettings()
  useEffect(() => {
    const paint = (v: number) => { if (ref.current) ref.current.textContent = v.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix }
    const from = prev.current
    prev.current = value
    if (reduced) return paint(value)
    const c = animate(from, value, { duration: 0.9, ease: 'easeOut', onUpdate: paint })
    return () => c.stop()
  }, [value, decimals, suffix, reduced])
  return <span ref={ref} className="num" />
}

const BAND = { Low: 'text-verify border-verify/50', Moderate: 'text-watch border-watch/50', High: 'text-risk border-risk/50' }
export const Band = ({ band }: { band: RiskBand }) => <span className={`whitespace-nowrap rounded-sm border px-2 py-0.5 text-xs ${BAND[band]}`}>{band} risk</span>

const STATUS: Record<MatchStatus, string> = { Verified: 'text-verify', Partial: 'text-watch', Inconsistent: 'text-risk', Missing: 'text-mute' }
export const Status = ({ s }: { s: MatchStatus }) => <span className={`inline-flex items-center gap-1.5 text-xs ${STATUS[s]}`}><i className="h-1.5 w-1.5 rounded-full bg-current" />{s}</span>

export function Meter({ label, value }: { label: string; value: number }) {
  const { reduced } = useSettings()
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm"><span>{label}</span><span className="num text-mute">{Math.round(value * 100)}%</span></div>
      <div className="h-1 bg-raise" role="meter" aria-label={label} aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
        <motion.div className={`h-full ${value > 0.8 ? 'bg-verify' : value > 0.6 ? 'bg-watch' : 'bg-risk'}`} initial={reduced ? false : { width: 0 }} animate={{ width: `${value * 100}%` }} />
      </div>
    </div>
  )
}

export const axis = { stroke: '#8d9aae', fontSize: 11, tickLine: false, axisLine: false } as const
export const gridStroke = '#233045'

export function ChartTip({ active, payload, label, format = String }: Partial<TooltipContentProps> & { format?: (v: number) => string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="border border-line bg-ink px-3 py-2 text-xs">
      {label !== undefined && <div className="mb-1 text-mute">{label}</div>}
      {payload.map((p, i) => <div key={i} className="flex justify-between gap-4"><span style={{ color: p.color }}>{p.name}</span><span className="num">{format(Number(p.value))}</span></div>)}
    </div>
  )
}
