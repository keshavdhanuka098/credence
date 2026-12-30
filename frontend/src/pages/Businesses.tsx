import { useState } from 'react'
import { Link } from 'react-router-dom'
import { businesses } from '../data/demo'
import { assess } from '../lib/model'
import { useSettings } from '../lib/settings'
import { inr, pct } from '../lib/format'
import { Band, PageHead, Panel } from '../components/ui'
import type { RiskBand } from '../types'

export default function Businesses() {
  const { settings } = useSettings()
  const [q, setQ] = useState('')
  const [band, setBand] = useState<RiskBand | 'All'>('All')
  const [sort, setSort] = useState<'score' | 'name' | 'revenue'>('score')
  const rows = businesses.map(b => ({ b, a: assess(b, b.financials, settings.thresholds) }))
    .filter(({ b, a }) => (band === 'All' || a.band === band) && `${b.name} ${b.sector} ${b.city}`.toLowerCase().includes(q.toLowerCase()))
    .sort((x, y) => sort === 'name' ? x.b.name.localeCompare(y.b.name) : sort === 'revenue' ? y.b.financials.revenue - x.b.financials.revenue : y.a.score - x.a.score)
  return (
    <>
      <PageHead title="Business profiles" sub="Eight synthetic profiles with full evidence ledgers." />
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="field min-w-0 basis-full sm:flex-1 sm:basis-0" aria-label="Filter by name, sector or city" placeholder="Filter by name, sector or city" value={q} onChange={e => setQ(e.target.value)} />
        <select className="field" aria-label="Risk category" value={band} onChange={e => setBand(e.target.value as RiskBand | 'All')}>{['All', 'Low', 'Moderate', 'High'].map(x => <option key={x}>{x}</option>)}</select>
        <select className="field" aria-label="Sort by" value={sort} onChange={e => setSort(e.target.value as typeof sort)}><option value="score">Sort by score</option><option value="name">Sort by name</option><option value="revenue">Sort by revenue</option></select>
      </div>
      <Panel className="!p-0">
        {rows.map(({ b, a }) => (
          <article key={b.id} className="grid items-center gap-3 border-b border-line p-4 last:border-0 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr_auto]">
            <div><h2 className="text-lg">{b.name}</h2><p className="text-xs text-mute">{b.sector}, {b.city}. {b.years} years trading.</p></div>
            <div className="flex items-center gap-3"><span className="num text-2xl">{a.score}</span><Band band={a.band} /></div>
            <p className="text-xs text-mute">Monthly revenue<span className="num block text-sm text-bone">{inr(b.financials.revenue)}</span></p>
            <p className="text-xs text-mute">Verified evidence<span className="num block text-sm text-bone">{pct(b.verification, 0)}</span></p>
            <div className="flex gap-2"><Link className="btn" to={`/app/credit/${b.id}`}>Assess</Link><Link className="btn" to={`/app/evidence?b=${b.id}`}>Evidence</Link></div>
          </article>
        ))}
        {!rows.length && <div className="p-6 text-sm text-mute">No profile matches these filters. <button className="text-signal underline" onClick={() => { setQ(''); setBand('All') }}>Clear filters</button></div>}
      </Panel>
    </>
  )
}
