import CalcStatus from '../components/CalcStatus'
import { useCalc } from '../lib/useCalc'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { businesses, byId } from '../data/demo'
import { assess, liquidity } from '../lib/model'
import { useSettings } from '../lib/settings'
import { inr, pct } from '../lib/format'
import { Band, ChartTip, Counter, PageHead, Panel, axis, gridStroke } from '../components/ui'
import type { Business, Financials } from '../types'

const CONTROLS: { key: keyof Financials; label: string }[] = [
  { key: 'revenue', label: 'Monthly revenue' }, { key: 'expenses', label: 'Monthly expenses' }, { key: 'receivables', label: 'Outstanding receivables' },
  { key: 'repayment', label: 'Repayment obligations' }, { key: 'volatility', label: 'Cashflow volatility' },
]

function Sim({ b }: { b: Business }) {
  const { settings, reduced } = useSettings()
  const [f, setF] = useState(b.financials)
  const base = useCalc(b, b.financials, b.cash, settings.thresholds)
  const next = useCalc(b, f, b.cash + Math.max(0, b.financials.receivables - f.receivables), settings.thresholds)
  if (base.error || !base.data) return <CalcStatus {...base} />
  if (next.error || !next.data) return <CalcStatus {...next} />
  const before = base.data.assessment, after = next.data.assessment
  const l0 = base.data.liquidity, l1 = next.data.liquidity
  const data = l0.map((p, i) => ({ month: p.month, Current: p.balance, Scenario: l1[i].balance, 'Scenario downside': l1[i].low }))
  const moves = after.contributions.map(c => ({ ...c, was: before.contributions.find(x => x.key === c.key)!, delta: c.points - before.contributions.find(x => x.key === c.key)!.points }))
    .filter(c => Math.abs(c.delta) >= 0.5).sort((a, c) => Math.abs(c.delta) - Math.abs(a.delta))
  const bars = before.contributions.map(c => ({ name: c.label, Current: +c.points.toFixed(1), Scenario: +after.contributions.find(x => x.key === c.key)!.points.toFixed(1) }))
  const short = l1.findIndex(p => p.balance < 0)
  const anim = !reduced

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[20rem_1fr]">
      <Panel title="Assumptions">
        {CONTROLS.map(c => {
          const vol = c.key === 'volatility'
          const base = b.financials[c.key]
          const fmt = vol ? (v: number) => `${Math.round(v)}%` : inr
          return (
            <div key={c.key} className="mb-4">
              <div className="flex justify-between gap-2 text-sm"><label htmlFor={c.key}>{c.label}</label><span className="num">{fmt(f[c.key])}</span></div>
              <input id={c.key} type="range" min={vol ? 5 : Math.round(base * 0.4)} max={vol ? 70 : Math.round(base * 1.6)} step={vol ? 1 : 1000} value={f[c.key]} onChange={e => setF({ ...f, [c.key]: +e.target.value })} aria-valuetext={fmt(f[c.key])} />
              <p className="num text-xs text-mute">Current {fmt(base)}</p>
            </div>
          )
        })}
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={() => setF(b.financials)}>Reset</button>
          <button className="btn" onClick={() => setF({ ...b.financials, receivables: b.financials.receivables * 0.6 })}>Collect faster</button>
          <button className="btn" onClick={() => setF({ ...b.financials, revenue: b.financials.revenue * 0.85, volatility: Math.min(70, b.financials.volatility + 12) })}>Demand shock</button>
        </div>
      </Panel>
      <div className="min-w-0 space-y-4">
        <Panel title="Risk movement" note="Current compared with scenario">
          <div className="grid gap-4 sm:grid-cols-3">
            {[['Current', before], ['Scenario', after]].map(([k, a]) => { const x = a as typeof before; return <div key={k as string}><p className="text-xs text-mute">{k as string}</p><p className="text-4xl"><Counter value={x.score} /></p><p className="num mb-2 text-xs text-mute">Range {x.scoreLow} to {x.scoreHigh}</p><Band band={x.band} /></div> })}
            <div aria-live="polite"><p className="text-xs text-mute">Change in score</p><p className={`num text-4xl ${after.score > before.score ? 'text-verify' : after.score < before.score ? 'text-risk' : ''}`}>{after.score >= before.score ? '+' : ''}{after.score - before.score}</p><p className="num text-xs text-mute">{after.score - before.score} score points</p></div>
          </div>
        </Panel>
        <Panel title="Liquidity projection" note="12 months of cash balance">
          <div className="h-64"><ResponsiveContainer width="100%" height="100%"><LineChart data={data}><CartesianGrid stroke={gridStroke} vertical={false} /><XAxis dataKey="month" {...axis} /><YAxis width={62} tickFormatter={inr} {...axis} /><ReferenceLine y={0} stroke="#e8735c" /><Tooltip content={<ChartTip format={inr} />} /><Line dataKey="Current" stroke="#8d9aae" strokeDasharray="4 4" dot={false} isAnimationActive={anim} /><Line dataKey="Scenario" stroke="#75d6a1" strokeWidth={2} dot={false} isAnimationActive={anim} /><Line dataKey="Scenario downside" stroke="#8aa9bd" dot={false} isAnimationActive={anim} /></LineChart></ResponsiveContainer></div>
          <p className="mt-2 text-sm">{short >= 0 ? <span className="text-risk">The scenario runs out of cash in month {short + 1}.</span> : 'The central scenario stays cash-positive for 12 months.'}</p>
        </Panel>
        <Panel title="Factor points, before and after">
          <div className="h-72"><ResponsiveContainer width="100%" height="100%"><BarChart data={bars} layout="vertical"><CartesianGrid stroke={gridStroke} horizontal={false} /><XAxis type="number" {...axis} /><YAxis type="category" dataKey="name" width={130} {...axis} /><ReferenceLine x={0} stroke="#8d9aae" /><Tooltip cursor={{ fill: '#162131' }} content={<ChartTip />} /><Bar dataKey="Current" fill="#52627c" isAnimationActive={anim} /><Bar dataKey="Scenario" fill="#8aa9bd" isAnimationActive={anim} /></BarChart></ResponsiveContainer></div>
        </Panel>
        <Panel title="What changed and why">
          {moves.length ? <ul className="space-y-2 text-sm">{moves.map(m => <li key={m.key} className={`border-l-2 pl-3 ${m.delta > 0 ? 'border-verify' : 'border-risk'}`}>{m.label} moved from <span className="num">{m.was.value}</span> to <span className="num">{m.value}</span>, {m.delta > 0 ? 'adding' : 'removing'} <span className="num">{Math.abs(m.delta).toFixed(1)}</span> points.</li>)}</ul>
            : <p className="text-sm text-mute">Move a slider to see which factors respond.</p>}
          <p className="mt-3 text-xs text-mute">Evidence quality and anomaly flags are held fixed. Changes are hypothetical and do not predict what a lender would decide.</p>
        </Panel>
      </div>
    </div>
  )
}

export default function Simulator() {
  const [params, setParams] = useSearchParams()
  const b = byId(params.get('b') ?? '1002')
  return (
    <>
      <PageHead title="Financial simulator" sub="Change the assumptions and watch risk and liquidity respond.">
        <select className="field" aria-label="Business" value={b.id} onChange={e => setParams({ b: e.target.value })}>{businesses.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
      </PageHead>
      <Sim key={b.id} b={b} />
    </>
  )
}
