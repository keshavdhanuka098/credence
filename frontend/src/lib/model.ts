import type { Assessment, Business, Contribution, FeatureKey, Financials, RiskBand } from '../types'

const logit = (p: number) => Math.log(p / (1 - p))
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z))
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

export const BASE_PD = 0.08
export const BASE_SCORE = 650
const POINTS_PER_LOGIT = 70

interface Spec { label: string; ref: number; weight: number; fmt: (v: number) => string }
const pct = (v: number) => `${Math.round(v * 100)}%`

export const SPECS: Record<FeatureKey, Spec> = {
  coverage: { label: 'Repayment coverage', ref: 1.8, weight: -0.55, fmt: v => `${v.toFixed(2)}×` },
  margin: { label: 'Operating margin', ref: 0.16, weight: -4.0, fmt: pct },
  receivableDays: { label: 'Receivable days', ref: 45, weight: 0.014, fmt: v => `${Math.round(v)} days` },
  burden: { label: 'Repayment to revenue', ref: 0.09, weight: 5.0, fmt: pct },
  volatility: { label: 'Cashflow volatility', ref: 24, weight: 0.03, fmt: v => `${Math.round(v)}%` },
  verification: { label: 'Evidence verification', ref: 0.8, weight: -2.6, fmt: pct },
  anomalies: { label: 'Open anomaly flags', ref: 1, weight: 0.28, fmt: v => `${v}` },
}

export function features(f: Financials, verification: number, anomalies: number): Record<FeatureKey, number> {
  const net = f.revenue - f.expenses
  return {
    coverage: clamp(net / Math.max(f.repayment, 1), -1, 5),
    margin: clamp(net / Math.max(f.revenue, 1), -0.5, 0.5),
    receivableDays: clamp((f.receivables / Math.max(f.revenue, 1)) * 30, 0, 180),
    burden: clamp(f.repayment / Math.max(f.revenue, 1), 0, 0.6),
    volatility: f.volatility,
    verification,
    anomalies,
  }
}

export const DEFAULT_THRESHOLDS = { low: 660, high: 585 }
export type Thresholds = typeof DEFAULT_THRESHOLDS

export const bandFor = (score: number, t: Thresholds = DEFAULT_THRESHOLDS): RiskBand =>
  score > t.low ? 'Low' : score > t.high ? 'Moderate' : 'High'

/** Filled from the backend in API mode. Baseline assessments then never come from the browser. */
export const server = new Map<string, { assessment: Assessment; liquidity: { month: string; balance: number; low: number }[] }>()

const EVIDENCE_FOR: Record<FeatureKey, string[]> = {
  coverage: ['BNK', 'TAX'], margin: ['TAX', 'BNK'], receivableDays: ['INV', 'PAY'], burden: ['BNK'],
  volatility: ['BNK', 'PAY'], verification: ['INV', 'PAY'], anomalies: ['INV'],
}

export function assess(b: Business, f: Financials = b.financials, t: Thresholds = DEFAULT_THRESHOLDS): Assessment {
  if (server.size && f === b.financials) {
    const hit = server.get(b.id)
    if (!hit) throw new Error(`No server assessment for ${b.id}`)
    return { ...hit.assessment, band: bandFor(hit.assessment.score, t) }
  }
  const x = features(f, b.verification, b.anomalies)
  const keys = Object.keys(SPECS) as FeatureKey[]
  const terms = keys.map(k => ({ k, z: SPECS[k].weight * (x[k] - SPECS[k].ref) }))
  const z = logit(BASE_PD) + terms.reduce((s, c) => s + c.z, 0)
  const contributions: Contribution[] = terms
    .map(({ k, z }) => ({
      key: k, label: SPECS[k].label, value: SPECS[k].fmt(x[k]), points: -z * POINTS_PER_LOGIT,
      evidence: EVIDENCE_FOR[k].map(p => `${p}-${b.id}`),
    }))
    .sort((a, c) => Math.abs(c.points) - Math.abs(a.points))
  const spread = 0.18 + 0.14 * b.missing.length + 0.9 * (1 - b.verification)
  const score = Math.round(BASE_SCORE + contributions.reduce((s, c) => s + c.points, 0))
  return {
    score, baseScore: BASE_SCORE,
    scoreLow: Math.round(score - spread * POINTS_PER_LOGIT), scoreHigh: Math.round(score + spread * POINTS_PER_LOGIT),
    band: bandFor(score, t),
    contributions,
    quality: [
      { label: 'Completeness', value: clamp(1 - b.missing.length * 0.14, 0, 1) },
      { label: 'Verification', value: b.verification },
      { label: 'Consistency', value: clamp(1 - b.anomalies * 0.09, 0, 1) },
      { label: 'History depth', value: clamp(b.years / 8, 0.2, 1) },
    ],
  }
}

export function liquidity(cash: number, f: Financials, months = 12) {
  let bal = cash
  let pool = f.receivables
  return Array.from({ length: months }, (_, i) => {
    const collected = pool * 0.2
    pool -= collected
    bal += f.revenue - f.expenses - f.repayment + collected * 0.5
    const band = f.revenue * (f.volatility / 100) * Math.sqrt(i + 1) * 0.5
    return { month: `M${i + 1}`, balance: Math.round(bal), low: Math.round(bal - band) }
  })
}
