import TrustPathPanel from '../components/TrustPathPanel'
import CalcStatus from '../components/CalcStatus'
import { useCalc } from '../lib/useCalc'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { businesses, byId, evidenceFor } from '../data/demo'
import { assess } from '../lib/model'
import { useSettings } from '../lib/settings'
import { inr, pct } from '../lib/format'
import { Band, Counter, Meter, PageHead, Panel, Status } from '../components/ui'
import type { FeatureKey } from '../types'

export default function Credit() {
  const { id } = useParams()
  const nav = useNavigate()
  const { settings, reduced } = useSettings()
  const b = byId(id)
  const calc = useCalc(b, b.financials, b.cash, settings.thresholds)
  const records = evidenceFor(b)
  const [sel, setSel] = useState<FeatureKey | null>(null)
  const [openRec, setOpenRec] = useState<string | null>(null)
  if (calc.error || !calc.data) return <CalcStatus {...calc} />
  const a = calc.data.assessment
  const chosen = a.contributions.find(c => c.key === sel)
  const shown = chosen ? records.filter(r => chosen.evidence.some(p => r.id === p || r.id.startsWith(`${p}-`))) : records
  const span = Math.max(40, ...a.contributions.map((_, i) => Math.abs(a.contributions.slice(0, i + 1).reduce((s, c) => s + c.points, 0)))) * 1.1
  let running = a.baseScore
  const at = (s: number) => ((s - (a.baseScore - span)) / (span * 2)) * 100
  const pos = (s: number) => Math.max(0, Math.min(100, at(s)))

  return (
    <>
      <PageHead title="Proof-carrying credit score" sub="Every factor in the score points to the records that support it. Select a factor to inspect its proof.">
        <label className="text-xs text-mute">Business<select className="field ml-2 max-w-60" value={b.id} onChange={e => { setSel(null); nav(`/app/credit/${e.target.value}`) }}>{businesses.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      </PageHead>

      <Panel>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[auto_1fr_1fr]">
          <div>
            <p className="text-xs text-mute">Illustrative credit score</p>
            <p className="text-7xl leading-none"><Counter value={a.score} /></p>
            <div className="mt-3"><Band band={a.band} /></div>
          </div>
          <div>
            <p className="text-xs text-mute">Heuristic score range</p>
        <p className="num text-4xl">{a.scoreLow} to {a.scoreHigh}</p>
        <p className="mt-2 text-xs text-mute">baseline_rule_engine. Not a probability; the range widens with missing or unverified evidence.</p>
          </div>
          <div className="space-y-2.5">{a.quality.map(q => <Meter key={q.label} {...q} />)}</div>
        </div>
        <p className="mt-5 border-t border-line pt-3 text-xs text-mute">This is a demonstration output. It is not a bank-approved decision, an offer of credit or a rating.</p>
      </Panel>

      <div className="mt-4 grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Why this score" note="Reference score plus each factor equals the result">
          <div className="flex justify-between border-b border-line py-2 text-sm text-mute"><span>Reference business</span><span className="num">{a.baseScore}</span></div>
          {a.contributions.map((c, i) => {
            const from = running
            running += c.points
            return (
              <button key={c.key} aria-pressed={sel === c.key} onClick={() => setSel(sel === c.key ? null : c.key)} className={`block w-full border-b border-line px-1 py-2.5 text-left hover:bg-raise ${sel === c.key ? 'bg-raise' : ''}`}>
                <span className="flex justify-between gap-3 text-sm"><span>{c.label} <span className="num text-mute">{c.value}</span></span><span className={`num ${c.points >= 0 ? 'text-verify' : 'text-risk'}`}>{c.points >= 0 ? '+' : ''}{c.points.toFixed(1)}</span></span>
                <span className="relative mt-2 block h-2" aria-hidden>
                  <motion.span key={b.id} className={`absolute h-full ${c.points >= 0 ? 'bg-verify' : 'bg-risk'}`} initial={reduced ? false : { opacity: 0, scaleX: 0 }} animate={{ opacity: 1, scaleX: 1 }} transition={{ delay: i * 0.08 }}
                    style={{ left: `${pos(Math.min(from, running))}%`, width: `${Math.max(0.5, Math.abs(pos(running) - pos(from)))}%`, originX: c.points >= 0 ? 0 : 1 }} />
                </span>
              </button>
            )
          })}
          <div className="flex justify-between pt-3 text-sm"><span>Result (rounded)</span><span className="num text-lg">{a.score}</span></div>
        </Panel>

        <div className="min-w-0 space-y-4">
          <Panel title="Evidence" note={chosen ? `Supporting ${chosen.label.toLowerCase()}` : `${records.length} records`}>
            {chosen && <button className="btn mb-3" onClick={() => setSel(null)}>Show all records</button>}
            <ul className="max-h-[26rem] overflow-y-auto">{shown.map(r => (
              <li key={r.id} className="border-b border-line">
                <button className="flex w-full items-center gap-3 py-2.5 text-left" aria-expanded={openRec === r.id} onClick={() => setOpenRec(openRec === r.id ? null : r.id)}>
                  <ChevronDown size={14} className={`shrink-0 text-mute transition-transform ${openRec === r.id ? '' : '-rotate-90'}`} />
                  <span className="min-w-0 flex-1"><span className="num block text-xs">{r.id}</span><span className="block truncate text-xs text-mute">{r.kind}, {r.counterparty}</span></span>
                  <span className="text-right"><span className="num block text-sm">{inr(r.amount)}</span><Status s={r.status} /></span>
                </button>
                <AnimatePresence initial={false}>{openRec === r.id && (
                  <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: reduced ? 0 : 0.2 }} className="overflow-hidden">
                    <div className="space-y-1 pb-3 pl-7 text-xs text-mute">
                      <p className="text-bone">{r.note}</p><p>Source: {r.source}</p><p className="num">Date {r.date} / confidence {pct(r.confidence, 0)}{r.linked ? ` / linked to ${r.linked}` : ''}</p>
                      <Link className="text-signal underline" to={`/app/evidence?b=${b.id}&r=${r.id}`}>Trace in Evidence Explorer</Link>
                    </div>
                  </motion.div>
                )}</AnimatePresence>
              </li>
            ))}</ul>
          </Panel>
          <Panel title="Missing evidence">
            {b.missing.length ? <><ul className="space-y-2 text-sm">{b.missing.map(m => <li key={m} className="border-l-2 border-watch pl-3">{m}</li>)}</ul><p className="mt-3 text-xs text-mute">Each missing item widens the uncertainty range. It does not move the point estimate.</p></>
              : <p className="text-sm text-mute">Nothing outstanding for this demo profile.</p>}
          </Panel>
          <Link className="btn btn-primary w-full" to={`/app/simulator?b=${b.id}`}>Simulate changes for this business</Link>
        </div>
      </div>
      <div className="mt-4"><TrustPathPanel key={b.id} b={b} /></div>
    </>
  )
}
