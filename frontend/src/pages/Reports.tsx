import { useState } from 'react'
import { businesses, byId, evidenceFor } from '../data/demo'
import { assess } from '../lib/model'
import { useSettings } from '../lib/settings'
import { csv, download, hosted, inr, pct } from '../lib/format'
import { PageHead, Panel } from '../components/ui'

export default function Reports() {
  const { settings } = useSettings()
  const [id, setId] = useState(businesses[0].id)
  const [copied, setCopied] = useState('')
  const b = byId(id)
  const a = assess(b, b.financials, settings.thresholds)
  const recs = evidenceFor(b)
  const text = [
    'CREDENCE ASSESSMENT SUMMARY (SYNTHETIC DEMO, NOT A LENDING DECISION)', '',
    `Business: ${b.name}, ${b.sector}, ${b.city}`, `Prepared by: ${settings.analyst}`, `Date: ${new Date().toISOString().slice(0, 10)}`, '',
    `Illustrative score: ${a.score} (${a.band} risk)`, `Heuristic score range: ${a.scoreLow} to ${a.scoreHigh} (baseline_rule_engine)`, `Monthly revenue: ${inr(b.financials.revenue)}`, '',
    `Factors (reference score ${a.baseScore}):`, ...a.contributions.map(c => `  ${c.points >= 0 ? '+' : ''}${c.points.toFixed(1)}  ${c.label}: ${c.value}`), '',
    `Evidence: ${recs.filter(r => r.status === 'Verified').length} of ${recs.length} records verified`, `Missing: ${b.missing.join('; ') || 'none'}`,
  ].join('\n')
  const copy = () => navigator.clipboard.writeText(text).then(() => setCopied('Copied'), () => setCopied('Copy was blocked. Use Download instead.'))
  return (
    <>
      <PageHead title="Reports" sub="Assessment summaries and portfolio exports." >
        <select className="field no-print" aria-label="Business" value={id} onChange={e => { setId(e.target.value); setCopied('') }}>{businesses.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
      </PageHead>
      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        <button className="btn btn-primary" onClick={() => download(`credence-${b.id}-synthetic.txt`, text, 'text/plain')}>Download summary</button>
        <button className="btn" onClick={copy}>Copy summary</button>
        {!hosted() && <button className="btn" onClick={() => window.print()}>Print summary</button>}
        <button className="btn" onClick={() => download('credence-portfolio-synthetic.csv', csv([['id', 'name', 'score', 'band', 'verification'], ...businesses.map(x => { const r = assess(x, x.financials, settings.thresholds); return [x.id, x.name, r.score, r.band, x.verification] })]))}>Export profiles CSV</button>
        <span role="status" className="text-sm text-mute">{copied}</span>
      </div>
      <Panel className="print-sheet"><pre className="num whitespace-pre-wrap text-sm leading-relaxed">{text}</pre></Panel>
    </>
  )
}
