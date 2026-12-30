import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { businesses, byId, evidenceFor } from '../data/demo'
import { csv, download, inr, pct } from '../lib/format'
import { PageHead, Panel, Status } from '../components/ui'
import type { EvidenceRecord, MatchStatus } from '../types'

const DOT: Record<MatchStatus, string> = { Verified: 'bg-verify', Partial: 'bg-watch', Inconsistent: 'bg-risk', Missing: 'bg-mute' }

export default function Evidence() {
  const [params, setParams] = useSearchParams()
  const b = byId(params.get('b') ?? undefined)
  const records = evidenceFor(b)
  const [kind, setKind] = useState('All')
  const [issues, setIssues] = useState(false)
  const selected = records.find(r => r.id === params.get('r')) ?? records[0]
  const linked = records.find(r => r.id === selected.linked)
  const rows = records.filter(r => (kind === 'All' || r.kind === kind) && (!issues || r.status !== 'Verified'))
  const invoices = records.filter(r => r.kind === 'Invoice')
  const pick = (r: EvidenceRecord) => setParams({ b: b.id, r: r.id }, { replace: true })
  useEffect(() => { setKind('All'); setIssues(false) }, [b.id])
  const t0 = +new Date(records[0].date), t1 = +new Date(records[records.length - 1].date)
  const x = (d: string) => ((+new Date(d) - t0) / (t1 - t0)) * 960 + 20
  const laneY = { Invoice: 30, Payment: 90, 'Bank entry': 150, 'Tax filing': 150 }

  return (
    <>
      <PageHead title="Evidence explorer" sub="Invoices matched to payments, with the source of every record.">
        <select className="field" aria-label="Business" value={b.id} onChange={e => setParams({ b: e.target.value })}>{businesses.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
      </PageHead>

      <dl className="mb-4 grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-4">
        {(['Verified', 'Partial', 'Inconsistent', 'Missing'] as const).map(s => (
          <div key={s} className="bg-panel p-4"><dt><Status s={s} /></dt><dd className="num mt-1 text-2xl">{invoices.filter(r => r.status === s).length}<span className="ml-2 text-xs text-mute">invoices</span></dd></div>
        ))}
      </dl>

      <Panel title="Timeline" note="Lines join each invoice to its matched payment. Select any point.">
        <div className="overflow-x-auto">
          <svg viewBox="0 0 1000 185" className="min-w-[640px]" role="group" aria-label="Event timeline">
            {[['Invoices', 30], ['Payments', 90], ['Filings and balances', 150]].map(([t, y]) => <g key={t as string}><line x1="0" x2="1000" y1={y} y2={y} stroke="var(--color-line)" /><text x="0" y={(y as number) - 14} fill="var(--color-mute)" fontSize="11">{t}</text></g>)}
            {records.filter(r => r.kind === 'Invoice' && r.linked).map(r => { const p = records.find(q => q.id === r.linked)!; const on = selected.id === r.id || selected.id === p.id; return <line key={r.id} x1={x(r.date)} y1={30} x2={x(p.date)} y2={90} stroke={on ? 'var(--color-bone)' : 'var(--color-signal)'} strokeOpacity={on ? 1 : 0.4} strokeWidth={on ? 2 : 1} /> })}
            {records.map(r => <g key={r.id} role="button" tabIndex={0} aria-label={`${r.id}, ${r.status}`} className="cursor-pointer" onClick={() => pick(r)} onKeyDown={e => e.key === 'Enter' && pick(r)}>
              <circle cx={x(r.date)} cy={laneY[r.kind]} r="14" fill="transparent" />
              <circle cx={x(r.date)} cy={laneY[r.kind]} r={selected.id === r.id ? 8 : 5} className={{ Verified: 'fill-verify', Partial: 'fill-watch', Inconsistent: 'fill-risk', Missing: 'fill-mute' }[r.status]} />
            </g>)}
            <text x="0" y="182" fill="var(--color-mute)" fontSize="11">{records[0].date}</text><text x="1000" y="182" textAnchor="end" fill="var(--color-mute)" fontSize="11">{records[records.length - 1].date}</text>
          </svg>
        </div>
      </Panel>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[3fr_2fr]">
        <Panel title="Records">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <select className="field" aria-label="Record type" value={kind} onChange={e => setKind(e.target.value)}>{['All', 'Invoice', 'Payment', 'Bank entry', 'Tax filing'].map(k => <option key={k}>{k}</option>)}</select>
            <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={issues} onChange={e => setIssues(e.target.checked)} />Only issues</label>
            <button className="btn ml-auto" onClick={() => download(`evidence-${b.id}-synthetic.csv`, csv([['id', 'kind', 'date', 'amount_inr', 'counterparty', 'status', 'confidence', 'source'], ...rows.map(r => [r.id, r.kind, r.date, r.amount, r.counterparty, r.status, r.confidence.toFixed(2), r.source])]))}>Export CSV</button>
          </div>
          <div className="max-h-[28rem] overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-panel text-xs text-mute"><tr><th className="py-2 font-normal">Record</th><th className="font-normal">Date</th><th className="text-right font-normal">Amount</th><th className="pl-3 font-normal">Status</th></tr></thead>
              <tbody>{rows.map(r => (
                <tr key={r.id} className={`border-t border-line ${selected.id === r.id ? 'bg-raise' : ''}`}>
                  <td className="py-1"><button className="num min-h-9 text-left text-xs hover:text-signal" onClick={() => pick(r)}>{r.id}</button></td>
                  <td className="num pr-2 text-xs text-mute">{r.date.slice(5)}</td><td className="num text-right">{inr(r.amount)}</td><td className="pl-3"><Status s={r.status} /></td>
                </tr>
              ))}</tbody>
            </table>
            {!rows.length && <p className="py-4 text-sm text-mute">No records of this type have issues.</p>}
          </div>
        </Panel>

        <Panel title="Source trace" note={selected.id}>
          <ol className="space-y-4">
            {[selected, linked].filter((r): r is EvidenceRecord => !!r).map(r => (
              <li key={r.id} className="relative border-l border-line pl-4">
                <i className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full ${DOT[r.status]}`} />
                <p className="text-sm">{r.kind} <span className="num text-mute">{r.id}</span></p>
                <dl className="mt-2 space-y-1 text-xs">{[['Amount', inr(r.amount)], ['Counterparty', r.counterparty], ['Date', r.date], ['Source', r.source], ['Confidence', pct(r.confidence, 0)]].map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-mute">{k}</dt><dd className="text-right">{v}</dd></div>)}</dl>
              </li>
            ))}
          </ol>
          <p className="mt-4 border-t border-line pt-3 text-sm">{selected.note}</p>
          {linked && linked.amount !== selected.amount && <p className="num mt-2 text-sm text-risk">Difference {inr(Math.abs(linked.amount - selected.amount))}</p>}
        </Panel>
      </div>
    </>
  )
}
