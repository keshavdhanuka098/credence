import type { Business } from '../types'
import { assess, type Thresholds } from './model'

type Fin = keyof Business['financials']
const fin = (k: Fin, goal: (v: number) => number) => ({
  get: (b: Business) => b.financials[k],
  goal: (b: Business) => goal(b.financials[k]),
  set: (b: Business, v: number): Business => ({ ...b, financials: { ...b.financials, [k]: v } }),
})
export const LEVERS = {
  revenue: fin('revenue', v => v * 1.5),
  expenses: fin('expenses', v => v * 0.6),
  receivables: fin('receivables', () => 0),
  repayment: fin('repayment', () => 0),
  volatility: fin('volatility', v => Math.min(v, 5)),
  verification: { get: (b: Business) => b.verification, goal: () => 1, set: (b: Business, v: number): Business => ({ ...b, verification: v }) },
  anomalies: { get: (b: Business) => b.anomalies, goal: () => 0, set: (b: Business, v: number): Business => ({ ...b, anomalies: Math.floor(v) }) },
}
export type Lever = keyof typeof LEVERS
export interface TrustPath { target: 'Low' | 'Moderate' | null; options: { lever: Lever; from: number; to: number; effort: number }[]; combined: number | null }

export function trustPath(b: Business, t: Thresholds): TrustPath {
  const raw = (x: Business) => { const a = assess({ ...x, financials: { ...x.financials } }); return a.contributions.reduce((s, c) => s + c.points, a.baseScore) }
  const now = raw(b)
  if (now > t.low) return { target: null, options: [], combined: null }
  const limit = now > t.high ? t.low : t.high
  const move = (x: Business, k: Lever, s: number) => LEVERS[k].set(x, LEVERS[k].get(b) + (LEVERS[k].goal(b) - LEVERS[k].get(b)) * s)
  const smallest = (apply: (s: number) => Business) => {
    if (raw(apply(1)) <= limit) return null
    let lo = 0, hi = 1
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (raw(apply(m)) > limit) hi = m; else lo = m }
    return hi
  }
  const keys = Object.keys(LEVERS) as Lever[]
  const options = keys.flatMap(k => {
    const s = smallest(x => move(b, k, x))
    return s === null ? [] : [{ lever: k, from: LEVERS[k].get(b), to: LEVERS[k].get(move(b, k, s)), effort: s }]
  }).sort((a, c) => a.effort - c.effort)
  return { target: limit === t.low ? 'Low' : 'Moderate', options, combined: smallest(s => keys.reduce((x, k) => move(x, k, s), b)) }
}
