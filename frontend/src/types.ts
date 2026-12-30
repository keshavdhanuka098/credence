export type RiskBand = 'Low' | 'Moderate' | 'High'
export type MatchStatus = 'Verified' | 'Partial' | 'Inconsistent' | 'Missing'

export interface Financials {
  revenue: number
  expenses: number
  receivables: number
  repayment: number
  volatility: number
}

export interface Business {
  id: string
  name: string
  sector: string
  city: string
  years: number
  cash: number
  financials: Financials
  verification: number
  anomalies: number
  missing: string[]
}

export type FeatureKey = 'coverage' | 'margin' | 'receivableDays' | 'burden' | 'volatility' | 'verification' | 'anomalies'

export interface Contribution {
  key: FeatureKey
  label: string
  value: string
  points: number
  evidence: string[]
}

export interface Assessment {
  score: number
  baseScore: number
  scoreLow: number
  scoreHigh: number
  band: RiskBand
  contributions: Contribution[]
  quality: { label: string; value: number }[]
}

export interface EvidenceRecord {
  id: string
  businessId: string
  kind: 'Invoice' | 'Payment' | 'Bank entry' | 'Tax filing'
  date: string
  amount: number
  counterparty: string
  source: string
  status: MatchStatus
  confidence: number
  linked?: string
  note: string
}

export interface GraphEntity {
  id: string
  name: string
  role: 'Business' | 'Supplier' | 'Customer'
  x: number
  y: number
  suspicious?: boolean
}

export interface GraphLink {
  id: string
  from: string
  to: string
  volume: number
  count: number
  flag?: string
}

export interface ModelMetrics {
  provenance: 'illustrative' | 'evaluated'
  rocAuc: number
  prAuc: number
  brier: number
  confusion: { tp: number; fp: number; fn: number; tn: number }
  calibration: { predicted: number; observed: number }[]
  history: { month: string; rocAuc: number; prAuc: number }[]
}
