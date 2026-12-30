import { useEffect, useRef, useState } from 'react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
const INSTALL = ['From backend/: run python run_research_benchmark.py, then restart the API.']
import { ChartTip, PageHead, Panel, axis, gridStroke } from '../components/ui'
import { useSettings } from '../lib/settings'
import { API_URL } from '../services/api'
import { loadBenchmark, predictBenchmark, type Matrix, type Overview, type Prediction, type Research } from '../services/benchmark'

const series = [1, 2, 3, 4, 5, 6]
const name = (t: number) => (t === 0.5 ? '0.50' : String(t))

const make = (limit: number, age: number, status: number, bill: number, paid: number): Record<string, number> => ({
  LIMIT_BAL: limit, SEX: 2, EDUCATION: 2, MARRIAGE: 2, AGE: age,
  ...Object.fromEntries([0, 2, 3, 4, 5, 6].map(i => [`PAY_${i}`, status])),
  ...Object.fromEntries(series.flatMap(i => [[`BILL_AMT${i}`, bill], [`PAY_AMT${i}`, paid]])),
})
const PRESETS = [
  { name: 'Pays in full', values: make(200000, 38, -1, 12000, 12000) },
  { name: 'Carries a balance', values: make(80000, 31, 0, 60000, 2500) },
  { name: 'Two months late', values: make(30000, 27, 2, 29000, 0) },
]
const BASIC = [['LIMIT_BAL', 'Credit limit (NT$)'], ['AGE', 'Age'], ['SEX', 'Sex code (1–2)'], ['EDUCATION', 'Education code (0–6)'], ['MARRIAGE', 'Marriage code (0–3)']]
const HISTORY = [['PAY', 'Repayment status'], ['BILL_AMT', 'Bill amount'], ['PAY_AMT', 'Amount paid']]
const field = (prefix: string, i: number) => (prefix === 'PAY' ? `PAY_${i === 1 ? 0 : i}` : `${prefix}${i}`)

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="grid min-h-48 place-items-center border border-dashed border-line p-4"><p className="max-w-sm text-center text-sm text-mute">{children}</p></div>
}

function Confusion({ m, t, source }: { m: Matrix | null; t: number; source: string }) {
  const cells = [['True negatives', m?.tn], ['False positives', m?.fp], ['False negatives', m?.fn], ['True positives', m?.tp]] as const
  return (
    <div role="group" aria-label={`${source} confusion matrix at threshold ${name(t)}`}>
      <h3 className="mb-2 text-sm">{source}</h3>
      <div className="grid grid-cols-[auto_1fr_1fr] gap-1 text-sm">
        <span /><span className="text-xs text-mute">Predicted no default</span><span className="text-xs text-mute">Predicted default</span>
        {[0, 1].map(row => [
          <span key={`h${row}`} className="self-center pr-2 text-xs text-mute">{row ? 'Defaulted' : 'Did not default'}</span>,
          ...cells.slice(row * 2, row * 2 + 2).map(([label, v]) => (
            <div key={label} className="border border-line bg-raise p-3">
              <div className="num text-2xl">{v === undefined ? '—' : v.toLocaleString('en-IN')}</div><div className="text-xs text-mute">{label}</div>
            </div>
          )),
        ])}
      </div>
    </div>
  )
}

function Curve({ data, x, y, label, diagonal }: { data: object[]; x: string; y: string; label: string; diagonal?: boolean }) {
  const { reduced } = useSettings()
  return (
    <div className="h-56" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ left: -20, right: 8, bottom: 12 }}>
          <CartesianGrid stroke={gridStroke} />
          <XAxis dataKey="x" type="number" domain={[0, 1]} {...axis} label={{ value: x, position: 'insideBottom', offset: -8, fill: '#93a3a6', fontSize: 11 }} />
          <YAxis type="number" domain={[0, 1]} {...axis} />
          <Tooltip content={<ChartTip format={v => v.toFixed(3)} />} />
          {diagonal && <ReferenceLine segment={[{ x: 0, y: 0 }, { x: 1, y: 1 }]} stroke="#93a3a6" strokeDasharray="4 4" />}
          <Line dataKey="y" name={y} stroke="#75d6a1" strokeWidth={2} dot={data.length <= 10} isAnimationActive={!reduced} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

function ResearchResults({ r }: { r: Research }) {
  const keys = Object.keys(r.models)
  const [key, setKey] = useState(keys[keys.length - 1])
  const m = r.models[key]
  const cols = ['accuracy', 'precision', 'recall', 'f1'] as const
  return (
    <Panel title="Model comparison: 70:15:15 research run" note="Test set, thresholds chosen on validation" className="mb-4">
      <p className="mb-1 text-sm text-watch">{r.dataset.note}</p>
      <p className="mb-3 break-words text-xs text-mute">Source: <a className="underline" href={r.dataset.url} target="_blank" rel="noreferrer">{r.dataset.citation}</a>. License: <a className="underline" href={r.dataset.license_url} target="_blank" rel="noreferrer">{r.dataset.license}</a>.</p>
      <div className="overflow-x-auto"><table className="w-full min-w-[40rem] text-sm">
        <thead><tr className="text-left text-xs text-mute">{['Model', 'Threshold', 'ROC-AUC', 'PR-AUC', 'Accuracy', 'Precision', 'Recall', 'F1', 'Calibration error'].map(h => <th key={h} className="py-1 pr-2 font-normal">{h}</th>)}</tr></thead>
        <tbody>{keys.map(k => { const x = r.models[k]; return (
          <tr key={k} className="border-t border-line">
            <td className="py-2 pr-2"><button className={`btn ${k === key ? '!border-verify' : ''}`} aria-pressed={k === key} onClick={() => setKey(k)}>{x.label}</button></td>
            <td className="num">{x.selected_threshold.toFixed(2)}</td>
            {(['roc_auc', 'pr_auc', ...cols, 'calibration_error'] as const).map(c => <td key={c} className="num">{x.test[c].toFixed(3)}</td>)}
          </tr>) })}</tbody>
      </table></div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div><h3 className="text-sm">ROC curve</h3><Curve data={m.roc_curve.map(([x, y]) => ({ x, y }))} x="False positive rate" y="True positive rate" label={`${m.label} ROC curve`} diagonal /></div>
        <div><h3 className="text-sm">Precision–recall curve</h3><Curve data={m.pr_curve.map(([x, y]) => ({ x, y }))} x="Recall" y="Precision" label={`${m.label} precision and recall curve`} /></div>
        <div><h3 className="text-sm">Calibration</h3><Curve data={m.calibration_bins.map(b => ({ x: b.mean_predicted, y: b.observed_rate }))} x="Mean predicted probability" y="Observed default rate" label={`${m.label} reliability diagram`} diagonal /></div>
        <Confusion m={m.test.confusion_matrix} t={m.selected_threshold} source={`${m.label}, test set`} />
      </div>
      <div className="mt-4 overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-mute">{['Threshold', ...cols, 'TN', 'FP', 'FN', 'TP'].map(h => <th key={h} className="font-normal capitalize">{h}</th>)}</tr></thead>
        <tbody>{m.thresholds.map(t => <tr key={t.threshold} className="num border-t border-line"><td>{t.threshold.toFixed(2)}</td>{cols.map(c => <td key={c}>{t[c].toFixed(3)}</td>)}{(['tn', 'fp', 'fn', 'tp'] as const).map(c => <td key={c}>{t.confusion_matrix[c]}</td>)}</tr>)}</tbody>
      </table></div>
      <details className="mt-3 text-sm"><summary className="cursor-pointer">Reproducibility and configuration</summary>
        <pre className="mt-2 overflow-x-auto text-xs text-mute">{JSON.stringify({ dataset: r.dataset.name, rows: r.dataset.rows, dataset_sha256: r.dataset.sha256, ...r.reproducibility, model: m.label, preprocessing: m.preprocessing, config: m.config }, null, 2)}</pre>
      </details>
    </Panel>
  )
}

export default function Benchmark() {
  const { reduced } = useSettings()
  const [data, setData] = useState<Overview | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [pick, setPick] = useState(0)
  const [form, setForm] = useState(PRESETS[0].values)
  const [result, setResult] = useState<Prediction | null>(null)
  const [runError, setRunError] = useState('')
  const [busy, setBusy] = useState(false)
  const run = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!API_URL) return
    const c = new AbortController()
    setError('')
    loadBenchmark(c.signal).then(setData).catch(e => { if (!c.signal.aborted) setError(e.message) })
    return () => c.abort()
  }, [attempt])
  useEffect(() => () => run.current?.abort(), [])

  const change = (values: Record<string, number>) => { run.current?.abort(); setForm(values); setResult(null); setRunError(''); setBusy(false) }
  const predict = async () => {
    run.current?.abort()
    const c = (run.current = new AbortController())
    setBusy(true); setResult(null); setRunError('')
    try { setResult(await predictBenchmark(form, c.signal)) }
    catch (e) { if (!c.signal.aborted) setRunError((e as Error).message) }
    finally { if (!c.signal.aborted) setBusy(false) }
  }

  const ready = data?.status.status === 'ready'
  const missing = data ? !ready : true
  const steps = data?.status.instructions ?? INSTALL
  const threshold = data?.research?.models.xgboost?.selected_threshold
  const input = (key: string, label: string) => (
    <input type="number" className="field num w-full min-w-0 !px-2" aria-label={label} value={Number.isNaN(form[key]) ? '' : form[key]}
      onChange={e => change({ ...form, [key]: e.target.value === '' ? NaN : Number(e.target.value) })} />
  )

  return (
    <>
      <PageHead title="Public credit benchmark" sub="Research Lab. UCI Default of Credit Card Clients: Taiwanese credit-card data from 2005." />
      <div role="note" className="mb-4 border border-watch/60 bg-panel p-4 text-sm">
        <strong className="text-watch">For research demonstration only.</strong> This model must NEVER influence Credence’s Indian MSME business scores, assessments or simulations. It describes individual card holders in Taiwan in 2005, not businesses in India today.
      </div>
      {error && <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-risk" role="alert">{error}<button className="btn text-bone" onClick={() => setAttempt(a => a + 1)}>Try again</button></div>}
      {(missing || (data && !data.status.evaluation_available)) && (
        <Panel title={!API_URL ? 'No backend connected' : !data ? 'Checking model artifacts' : data.status.status === 'artifacts_missing' ? 'Model artifacts missing' : data.status.status === 'artifacts_invalid' ? 'Model artifacts invalid' : 'Evaluation not available'} className="mb-4">
          <p className="text-sm text-mute">{!API_URL ? 'Model status cannot be checked. Build the frontend with VITE_API_URL set to your backend.' : 'No results are shown without the model.'} {missing ? 'Predictions are unavailable.' : 'Predictions work, but the results have not been reproduced.'} No metrics or charts are shown without an evaluation.</p>
          {!!data?.status.problems.length && <ul className="mt-2 list-disc pl-5 text-sm text-watch">{data.status.problems.map(p => <li key={p}>{p}</li>)}</ul>}
          <details className="mt-3 text-sm"><summary className="cursor-pointer">Installation instructions</summary>
            <ol className="mt-2 list-decimal space-y-1 break-words pl-5 text-mute">{steps.map(x => <li key={x}>{x}</li>)}</ol>
          </details>
        </Panel>
      )}
      {data?.status.warnings.map(w => <p key={w} className="mb-2 text-sm text-watch">{w}</p>)}

      {data?.research && <ResearchResults r={data.research} />}

      <Panel title="Prediction demonstration" note="Example inputs, not real people or dataset rows" className="mt-4">
        <div className="mb-4 flex flex-wrap gap-2">{PRESETS.map(p => <button key={p.name} className="btn" onClick={() => change(p.values)}>{p.name}</button>)}</div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{BASIC.map(([k, l]) => <label key={k} className="text-xs text-mute">{l}{input(k, l)}</label>)}</div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-xs">
            <thead><tr className="text-mute"><th className="text-left font-normal">Months, newest first</th>{['Sep', 'Aug', 'Jul', 'Jun', 'May', 'Apr'].map(m => <th key={m} className="font-normal">{m} 2005</th>)}</tr></thead>
            <tbody>{HISTORY.map(([prefix, label]) => <tr key={prefix}><th className="pr-2 text-left font-normal text-mute">{label}</th>{series.map(i => <td key={i} className="p-0.5">{input(field(prefix, i), `${label}, month ${i}`)}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-mute">Repayment status: −2 no use, −1 paid in full, 0 revolving, 1 to 9 months late. Sex, age and marital status are part of the public dataset and are another reason this must not drive decisions.</p>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <button className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-40" disabled={!ready || busy || Object.values(form).some(Number.isNaN)} onClick={predict}>{busy ? 'Running' : 'Run prediction'}</button>
          {!ready && <span className="text-sm text-mute">Unavailable until the saved model is loaded.</span>}
          <div aria-live="polite" className="text-sm">
            {runError && <span className="text-risk">{runError}</span>}
            {result && <span>Default probability <span className="num text-2xl">{(result.probability * 100).toFixed(1)}%</span>{threshold !== undefined && <span className="ml-4 text-mute">At the validation threshold {threshold.toFixed(2)}: <span className={result.probability >= threshold ? 'text-risk' : 'text-verify'}>{result.probability >= threshold ? 'flagged' : 'not flagged'}</span></span>}</span>}
          </div>
        </div>
      </Panel>
    </>
  )
}
