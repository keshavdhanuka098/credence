import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { anomalyTrend, businesses, byId, evidenceFor } from '../data/demo'
import { inr } from '../lib/format'
import { store, useSettings } from '../lib/settings'
import { ChartTip, PageHead, Panel, axis, gridStroke } from '../components/ui'

interface Case { id: string; business: string; title: string; why: string; severity: 'High' | 'Medium'; to: string }
const cases: Case[] = [
  { id: 'loop', business: '1004', title: 'Circular flow through two intermediaries', why: '₹18 L leaves, passes through two entities and returns within days, booked as sales.', severity: 'High', to: '/app/graph?flags=1' },
  ...businesses.flatMap(b => evidenceFor(b).filter(r => r.kind === 'Invoice' && r.status === 'Inconsistent').map(r => ({
    id: r.id, business: b.id, title: `Invoice and payment disagree (${r.id})`, why: `${inr(r.amount)} invoiced to ${r.counterparty}; the payer name and amount do not match.`, severity: 'Medium' as const, to: `/app/evidence?b=${b.id}&r=${r.id}` }))),
]
type Decision = 'Open' | 'Escalated' | 'Dismissed'

export default function Fraud() {
  const { reduced } = useSettings()
  const [decisions, set] = useState<Record<string, Decision>>(() => store.get('credence.cases', {}))
  const [filter, setFilter] = useState<Decision | 'All'>('All')
  const decide = (id: string, d: Decision) => set(s => { const n = { ...s, [id]: d }; store.set('credence.cases', n); return n })
  const rows = cases.filter(c => filter === 'All' || (decisions[c.id] ?? 'Open') === filter)
  return (
    <>
      <PageHead title="Fraud intelligence" sub="Anomalies queued for human review. A flag is a question, not a finding.">
        <select className="field" aria-label="Case status" value={filter} onChange={e => setFilter(e.target.value as Decision | 'All')}>{['All', 'Open', 'Escalated', 'Dismissed'].map(x => <option key={x}>{x}</option>)}</select>
      </PageHead>
      <Panel title="Flags by month" note="Demo portfolio">
        <div className="h-48"><ResponsiveContainer width="100%" height="100%"><BarChart data={anomalyTrend}><CartesianGrid stroke={gridStroke} vertical={false} /><XAxis dataKey="month" {...axis} /><YAxis width={28} {...axis} /><Tooltip cursor={{ fill: '#162131' }} content={<ChartTip />} /><Bar stackId="a" dataKey="duplicates" name="Duplicate invoices" fill="#d9a85b" isAnimationActive={!reduced} /><Bar stackId="a" dataKey="circular" name="Circular flows" fill="#e8735c" isAnimationActive={!reduced} /></BarChart></ResponsiveContainer></div>
      </Panel>
      <Panel title="Review queue" note={`${rows.length} cases`} className="mt-4">
        {rows.map(c => { const d = decisions[c.id] ?? 'Open'; return (
          <article key={c.id} className="grid gap-3 border-b border-line py-4 last:border-0 lg:grid-cols-[1fr_auto]">
            <div className={`border-l-2 pl-3 ${c.severity === 'High' ? 'border-risk' : 'border-watch'}`}><h3 className="text-base">{c.title}</h3><p className="text-sm text-mute">{byId(c.business).name}. {c.why}</p><p className="mt-1 text-xs">{c.severity} priority, {d.toLowerCase()}</p></div>
            <div className="flex flex-wrap items-center gap-2"><Link className="btn" to={c.to}>Inspect evidence</Link>
              {d === 'Open' ? <><button className="btn" onClick={() => decide(c.id, 'Escalated')}>Escalate</button><button className="btn" onClick={() => decide(c.id, 'Dismissed')}>Dismiss</button></> : <button className="btn" onClick={() => decide(c.id, 'Open')}>Reopen</button>}
            </div>
          </article>) })}
        {!rows.length && <p className="text-sm text-mute">No {filter.toLowerCase()} cases.</p>}
      </Panel>
    </>
  )
}
