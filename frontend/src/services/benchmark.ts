import { API_URL } from './api'

export interface Matrix { tn: number; fp: number; fn: number; tp: number }
export interface Result { precision: number | null; recall: number | null; f1: number | null; confusion_matrix: Matrix | null }
export interface ThresholdRow { threshold: number; evaluated: Result | null }
export interface Curves { roc_curve: [number, number][]; pr_curve: [number, number][]; calibration_bins: { mean_predicted: number; observed_rate: number; count: number }[] }
export interface BenchStatus { status: 'ready' | 'artifacts_missing' | 'artifacts_invalid'; problems: string[]; warnings: string[]; model_version: string | null; evaluation_available: boolean; instructions: string[] }
export interface Scores { threshold: number; accuracy: number; precision: number; recall: number; f1: number; confusion_matrix: Matrix }
export interface ResearchModel extends Curves { label: string; config: Record<string, unknown>; preprocessing: string; selected_threshold: number; test: Scores & { roc_auc: number; pr_auc: number; brier: number; calibration_error: number }; thresholds: Scores[] }
export interface Research {
  dataset: { name: string; note: string; rows: number; sha256: string; citation: string; license: string; license_url: string; url: string }
  reproducibility: { random_seed: number; split: string; threshold_rule: string; python: string; versions: Record<string, string>; sizes: Record<string, { rows: number; defaults: number }> }
  models: Record<string, ResearchModel>
}
export interface Overview { research: Research | null; status: BenchStatus; thresholds: ThresholdRow[]; evaluated: Record<string, number> | null; curves: Curves | null }
export interface Prediction { id: number; probability: number; model_version: string; decisions: { threshold: number; flagged: boolean }[] }

const BASE = `${API_URL}/v1/research/credit-benchmark`

async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { signal })
  if (!res.ok) throw new Error(`Benchmark request ${path} failed (${res.status})`)
  return res.json() as Promise<T>
}

export async function loadBenchmark(signal: AbortSignal): Promise<Overview> {
  const [status, m, t] = await Promise.all([
    get<BenchStatus>('/status', signal),
    get<{ evaluated: Record<string, number> | null; research?: Research | null }>('/metrics', signal),
    get<{ thresholds: ThresholdRow[] }>('/thresholds', signal),
  ])
  const curves = status.evaluation_available ? await get<Curves>('/curves', signal) : null
  return { research: m.research ?? null, status, thresholds: t.thresholds, evaluated: m.evaluated, curves }
}

export async function predictBenchmark(inputs: Record<string, number>, signal: AbortSignal): Promise<Prediction> {
  const res = await fetch(`${BASE}/predictions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(inputs), signal })
  if (res.status === 503) throw new Error('The model artifacts are not available, so no prediction was made.')
  if (res.status === 422) throw new Error('A value is out of range. Check the fields and run again.')
  if (!res.ok) throw new Error(`Prediction failed (${res.status}). Run it again.`)
  return res.json() as Promise<Prediction>
}
