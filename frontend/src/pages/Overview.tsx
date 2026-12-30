import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Rectangle, type BarShapeProps } from 'recharts'
import { activity, anomalyTrend, businesses, byId, cashflowTrend, portfolio } from '../data/demo'
import { assess, bandFor } from '../lib/model'
import { useSettings } from '../lib/settings'
import { Band, ChartTip, Counter, Panel, axis, gridStroke } from '../components/ui'

const fillShape = (p: BarShapeProps) => <Rectangle {...p} fill={(p.payload as { fill: string }).fill} />

export default function Overview() {
  const { settings, reduced } = useSettings()
  const [range, setRange] = useState(12)
  const [pickId, setPick] = useState('1004')
  const [view, setView] = useState(0)
  const pick = byId(pickId)
  const pa = assess(pick, pick.financials, settings.thresholds)
  const bands = portfolio.map(p => bandFor(p.score, settings.thresholds))
  const high = bands.filter(b => b === 'High').length
  const avg = portfolio.reduce((s, p) => s + p.score, 0) / portfolio.length
  const ver = portfolio.reduce((s, p) => s + p.verification, 0) / portfolio.length
  const COL = { Low: '#75d6a1', Moderate: '#d9a85b', High: '#e8735c' }
  const scoreDist = Array.from({ length: 10 }, (_, i) => {
    const lo = 400 + i * 50
    const inBin = portfolio.filter(p => (i === 0 || p.score >= lo) && (i === 9 || p.score < lo + 50))
    const mean = inBin.reduce((s, p) => s + p.score, 0) / (inBin.length || 1)
    return { bin: i === 0 ? '<450' : i === 9 ? '850+' : String(lo), Businesses: inBin.length, fill: COL[bandFor(mean, settings.thresholds)] }
  })
  const mix = (['Low', 'Moderate', 'High'] as const).map(n => ({ bin: n, Businesses: bands.filter(b => b === n).length }))
  const chart = (el: React.ReactElement, label: string) => <div className="h-56" role="img" aria-label={label}><ResponsiveContainer width="100%" height="100%">{el}</ResponsiveContainer></div>
  const anim = !reduced

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <h1 className="text-4xl sm:text-6xl">Command <em className="text-verify">centre</em></h1>
        <label className="text-xs text-mute">Trend window <select className="field ml-2" value={range} onChange={e => setRange(+e.target.value)}><option value={3}>3 months</option><option value={6}>6 months</option><option value={12}>12 months</option></select></label>
      </div>
      <dl className="flex flex-wrap gap-x-10 gap-y-3">
        {([['Businesses assessed', <Counter value={portfolio.length} />], ['High-risk profiles', <Counter value={high} />], ['Average risk score', <Counter value={Math.round(avg)} />], ['Evidence verified', <Counter value={ver * 100} decimals={1} suffix="%" />]] as const).map(([k, v]) => <div key={k}><dt className="text-xs text-mute">{k}</dt><dd className="text-4xl">{v}</dd></div>)}
      </dl>
      <div className="mt-4 grid border border-line xl:grid-cols-[1fr_21rem]">
        <section aria-label="Risk field" className="grid-bg p-4">
          <h2 className="text-lg">Risk field</h2>
          <p className="text-xs text-mute">Named profiles by score (higher is up) and verified evidence (further right). Select one.</p>
          <div className="relative mx-6 mt-8 mb-6 h-80 border-b border-l border-line sm:h-[26rem]">
            {businesses.map(b => { const r = assess(b, b.financials, settings.thresholds); return (
              <button key={b.id} aria-pressed={b.id === pickId} aria-label={`${b.name}, score ${r.score}, ${r.band} risk`} title={b.name} onClick={() => setPick(b.id)}
                className="absolute grid h-10 w-10 -translate-x-1/2 translate-y-1/2 place-items-center" style={{ left: `${Math.max(0, Math.min(100, (b.verification - 0.5) * 200))}%`, bottom: `${Math.max(0, Math.min(100, (r.score - 350) / 5.5))}%`, color: COL[r.band] }}>
                <span className={`block rounded-full border-2 border-current transition-all ${b.id === pickId ? 'h-8 w-8 bg-current shadow-[0_0_30px_currentColor]' : 'h-4 w-4'}`} />
              </button>) })}
            <span className="num absolute -bottom-5 right-0 text-xs text-mute">Verification 50 to 100%</span>
          </div>
        </section>
        <aside className="border-line bg-panel p-4 max-xl:border-t xl:border-l" aria-live="polite">
          <h2 className="text-2xl">{pick.name}</h2>
          <p className="text-xs text-mute">{pick.sector}, {pick.city}</p>
          <p className="num mt-3 text-7xl">{pa.score}</p>
          <Band band={pa.band} /> <span className="num text-xs text-mute">{pa.scoreLow} to {pa.scoreHigh}</span>
          <ul className="mt-4 text-sm">{pa.contributions.slice(0, 4).map(c => <li key={c.key} className="flex justify-between gap-3 border-t border-line py-2"><span>{c.label}</span><span className={`num ${c.points >= 0 ? 'text-verify' : 'text-risk'}`}>{c.points >= 0 ? '+' : ''}{c.points.toFixed(0)}</span></li>)}</ul>
          <p className="border-t border-line py-2 text-xs text-watch">{pick.anomalies} open flags, {pick.missing.length} missing items</p>
          <div className="flex flex-wrap gap-2"><Link className="btn btn-primary" to={`/app/credit/${pick.id}`}>Open assessment</Link><Link className="btn" to={`/app/evidence?b=${pick.id}`}>Evidence</Link><Link className="btn" to={`/app/simulator?b=${pick.id}`}>Simulate</Link></div>
        </aside>
      </div>
      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[1fr_21rem]">
        <div className="min-w-0">
          <div className="flex flex-wrap" role="group" aria-label="Portfolio signal">{['Scores', 'Cashflow', 'Risk mix', 'Anomalies', 'Model'].map((t, n) => <button key={t} aria-pressed={view === n} className={`btn !rounded-none ${view === n ? '!border-verify bg-raise' : ''}`} onClick={() => setView(n)}>{t}</button>)}</div>
          {[
        <Panel key="0" title="Credit risk distribution" note="Businesses per score band, coloured by risk">
          {chart(<BarChart data={scoreDist}><CartesianGrid stroke={gridStroke} vertical={false} /><XAxis dataKey="bin" {...axis} /><YAxis width={34} {...axis} /><Tooltip cursor={{ fill: '#162131' }} content={<ChartTip />} /><Bar dataKey="Businesses" shape={fillShape} isAnimationActive={anim} /></BarChart>, 'Histogram of credit scores')}
        </Panel>,
        <Panel key="1" title="Cashflow trends" note="Aggregate, ₹ crore, 2026">
          {chart(<AreaChart data={cashflowTrend.slice(-range)}><CartesianGrid stroke={gridStroke} vertical={false} /><XAxis dataKey="month" {...axis} /><YAxis width={34} {...axis} /><Tooltip content={<ChartTip />} /><Area dataKey="inflow" name="Inflow" stroke="#75d6a1" fill="#75d6a1" fillOpacity={0.12} isAnimationActive={anim} /><Area dataKey="outflow" name="Outflow" stroke="#8aa9bd" fill="#8aa9bd" fillOpacity={0.08} isAnimationActive={anim} /></AreaChart>, 'Monthly inflow and outflow')}
        </Panel>,
        <Panel key="2" title="Risk category mix distribution" note="Businesses per probability band">
          {chart(<BarChart data={mix}><CartesianGrid stroke={gridStroke} vertical={false} /><XAxis dataKey="bin" {...axis} /><YAxis width={34} {...axis} /><Tooltip cursor={{ fill: '#162131' }} content={<ChartTip />} /><Bar dataKey="Businesses" fill="#8aa9bd" isAnimationActive={anim} /></BarChart>, 'Histogram of default probability')}
        </Panel>,
        <Panel key="3" title="Financial anomaly trends" note="Flags raised per month">
          {chart(<LineChart data={anomalyTrend.slice(-range)}><CartesianGrid stroke={gridStroke} vertical={false} /><XAxis dataKey="month" {...axis} /><YAxis width={34} {...axis} /><Tooltip content={<ChartTip />} /><Line dataKey="duplicates" name="Duplicate invoices" stroke="#d9a85b" isAnimationActive={anim} /><Line dataKey="circular" name="Circular flows" stroke="#e8735c" isAnimationActive={anim} /></LineChart>, 'Anomaly flags by month')}
        </Panel>,
        <Panel key="4" title="Model performance over time" note="Illustrative, not an evaluation">
          <p className="py-10 text-mute">NOT_TRAINED. Scores come from baseline_rule_engine; there are no performance metrics.</p>
        </Panel>
          ][view]}
        </div>
        <Panel title="Recent assessment activity">
          <ul>{activity.map(a => (
            <li key={a.id + a.time} className="border-b border-line last:border-0"><Link to={`/app/credit/${a.id}`} className="flex gap-4 py-2.5 hover:bg-raise"><span className="num w-20 shrink-0 text-xs text-mute">{a.time}</span><span className="min-w-0 text-sm">{byId(a.id).name}<span className="block text-mute">{a.event}</span></span></Link></li>
          ))}</ul>
        </Panel>
      </div>
    </>
  )
}
