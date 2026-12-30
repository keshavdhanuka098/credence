import type { Business, EvidenceRecord, GraphEntity, GraphLink, MatchStatus,  } from '../types'
import { assess, liquidity, server } from '../lib/model'

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const L = 100_000
const mk = (id: string, name: string, sector: string, city: string, years: number, cash: number,
  [revenue, expenses, receivables, repayment, volatility]: number[], verification: number, anomalies: number, missing: string[]): Business =>
  ({ id, name, sector, city, years, cash: cash * L, verification, anomalies, missing,
    financials: { revenue: revenue * L, expenses: expenses * L, receivables: receivables * L, repayment: repayment * L, volatility } })

export const businesses: Business[] = [
  mk('1001', 'Meghna Textiles', 'Textile manufacturing', 'Howrah', 7, 18, [42, 35, 58, 3.6, 22], 0.91, 0, ['FY26 audited balance sheet']),
  mk('1002', 'Sundar Agro Traders', 'Agri wholesale', 'Siliguri', 4, 6, [28, 25.6, 52, 2.9, 39], 0.72, 2, ['GST return for Sep 2026', 'Warehouse receipts']),
  mk('1003', 'Kaveri Precision Works', 'Auto components', 'Coimbatore', 11, 41, [86, 69, 91, 6.1, 17], 0.95, 0, []),
  mk('1004', 'Northline Cold Chain', 'Logistics', 'Ludhiana', 3, 4, [19, 18.4, 44, 2.7, 46], 0.58, 4, ['12-month bank statement', 'Lease agreement', 'Fleet insurance']),
  mk('1005', 'Ashiyana Home Foods', 'Food processing', 'Indore', 5, 9, [16, 13.1, 14, 1.2, 25], 0.84, 1, ['Utility payment history']),
  mk('1006', 'Banyan Print House', 'Printing and packaging', 'Pune', 9, 12, [24, 20.8, 39, 2.4, 31], 0.79, 1, ['Customer confirmations']),
  mk('1007', 'Coral Bay Marine', 'Seafood export', 'Kochi', 6, 15, [63, 57, 118, 5.8, 41], 0.67, 3, ['Export realisation certificates', 'Buyer contracts']),
  mk('1008', 'Tirtha Pharma Distribution', 'Pharma distribution', 'Ahmedabad', 8, 27, [55, 47, 49, 3.2, 14], 0.93, 0, []),
]

export const byId = (id?: string) => businesses.find(b => b.id === id) ?? businesses[0]

const buyers = ['Orbit Retail', 'Harbour Mart', 'Vistara Stores', 'Pinewood Exports', 'Lotus Wholesale']

const remote = new Map<string, EvidenceRecord[]>()

export function evidenceFor(b: Business): EvidenceRecord[] {
  if (remote.size) return remote.get(b.id) ?? []
  const r = rng(Number(b.id))
  const out: EvidenceRecord[] = []
  const bad = Math.min(4, Math.round((1 - b.verification) * 10))
  for (let i = 0; i < 8; i++) {
    const day = 3 + i * 9
    const date = (d: number) => new Date(Date.UTC(2026, 8, d)).toISOString().slice(0, 10)
    const amount = Math.round((b.financials.revenue / 8) * (0.6 + r() * 0.8) / 100) * 100
    const party = buyers[Math.floor(r() * buyers.length)]
    const status: MatchStatus = i < bad ? (['Inconsistent', 'Partial', 'Missing', 'Partial'] as const)[i] : 'Verified'
    const conf = status === 'Verified' ? 0.9 + r() * 0.09 : status === 'Partial' ? 0.55 + r() * 0.15 : status === 'Inconsistent' ? 0.25 + r() * 0.15 : 0.1
    const inv = `INV-${b.id}-${i + 1}`
    const pay = `PAY-${b.id}-${i + 1}`
    out.push({ id: inv, businessId: b.id, kind: 'Invoice', date: date(day), amount, counterparty: party, source: 'Invoice upload (e-invoice hash)', status, confidence: conf, linked: status === 'Missing' ? undefined : pay,
      note: status === 'Verified' ? 'Invoice number, amount and counterparty agree with the payment.' : status === 'Partial' ? 'Payment covers only part of the invoice value.' : status === 'Inconsistent' ? 'Paid amount and payer name do not agree with the invoice.' : 'No payment found within 60 days of the invoice date.' })
    if (status !== 'Missing') {
      const paid = status === 'Partial' ? amount * 0.6 : status === 'Inconsistent' ? amount * 0.82 : amount
      out.push({ id: pay, businessId: b.id, kind: 'Payment', date: date(day + 6 + Math.floor(r() * 14)), amount: Math.round(paid), counterparty: status === 'Inconsistent' ? 'Unrecognised account ··4471' : party, source: 'Bank statement line, account ··0926', status, confidence: conf, linked: inv, note: 'Parsed from statement; UTR reference retained for trace-back.' })
    }
  }
  out.push({ id: `BNK-${b.id}`, businessId: b.id, kind: 'Bank entry', date: '2026-11-30', amount: b.cash, counterparty: 'Current account', source: 'Statement, closing balance', status: b.missing.some(m => m.includes('bank')) ? 'Partial' : 'Verified', confidence: b.missing.some(m => m.includes('bank')) ? 0.62 : 0.97, note: 'Closing balance used as the opening point of the liquidity projection.' })
  out.push({ id: `TAX-${b.id}`, businessId: b.id, kind: 'Tax filing', date: '2026-10-20', amount: b.financials.revenue * 3, counterparty: 'GST return, Jul–Sep', source: 'Filing acknowledgement', status: b.verification > 0.75 ? 'Verified' : 'Partial', confidence: b.verification > 0.75 ? 0.94 : 0.66, note: 'Quarterly turnover compared with bank credits.' })
  return out.sort((a, c) => a.date.localeCompare(c.date))
}

function makePortfolio(n: number) {
  const r = rng(77)
  return Array.from({ length: n }, (_, i) => {
    const revenue = (8 + r() * r() * 90) * L
    const b: Business = { id: `P${i}`, name: '', sector: '', city: '', years: 1 + Math.floor(r() * 12), cash: 0,
      verification: 0.55 + r() * 0.43, anomalies: Math.floor(r() * r() * 5), missing: [],
      financials: { revenue, expenses: revenue * (0.72 + r() * 0.23), receivables: revenue * (0.4 + r() * 1.8), repayment: revenue * (0.03 + r() * 0.12), volatility: 10 + r() * 35 } }
    const a = assess(b)
    return { score: a.score, verification: b.verification }
  })
}
export const portfolio = makePortfolio(1248)

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const cashflowTrend = months.map((month, i) => ({ month, inflow: Math.round(310 + i * 6 + Math.sin(i * 1.1) * 28), outflow: Math.round(268 + i * 4 + Math.cos(i * 0.9) * 22) }))
export const anomalyTrend = months.map((month, i) => ({ month, duplicates: [8, 9, 7, 11, 10, 9, 14, 12, 11, 13, 17, 12][i], circular: [2, 3, 2, 3, 4, 3, 5, 6, 5, 7, 8, 6][i] }))
export const cashflowOf = (b: Business) => server.get(b.id)?.liquidity ?? liquidity(b.cash, b.financials)

export const activity = [
  { time: '10:21', id: '1004', event: 'Assessment refreshed; 4 anomaly flags open' },
  { time: '09:58', id: '1003', event: 'Bank statement verified against 8 invoices' },
  { time: '09:30', id: '1007', event: 'Receivable days moved above 50' },
  { time: 'Yesterday', id: '1002', event: 'GST return for September still outstanding' },
  { time: 'Yesterday', id: '1008', event: 'Assessment completed' },
]

const e = (id: string, name: string, role: GraphEntity['role'], x: number, y: number, suspicious?: boolean): GraphEntity => ({ id, name, role, x, y, suspicious })
export const entities: GraphEntity[] = [
  e('1001', 'Meghna Textiles', 'Business', 330, 80), e('1003', 'Kaveri Precision Works', 'Business', 330, 400), e('1004', 'Northline Cold Chain', 'Business', 520, 240), e('1007', 'Coral Bay Marine', 'Business', 330, 240),
  e('s1', 'Ganga Yarn Mills', 'Supplier', 40, 20), e('s2', 'Deccan Alloys', 'Supplier', 40, 420), e('s3', 'Polar Fuel Supply', 'Supplier', 40, 200), e('s4', 'Seaboard Ice Co.', 'Supplier', 40, 310),
  e('x1', 'Zenlock Trading', 'Supplier', 760, 150, true), e('x2', 'Marrow Ventures', 'Customer', 760, 340, true),
  e('c1', 'Orbit Retail', 'Customer', 620, 20), e('c2', 'Harbour Mart', 'Customer', 620, 100), e('c3', 'Pinewood Exports', 'Customer', 620, 430), e('c4', 'Lotus Wholesale', 'Customer', 830, 250),
]
const l = (from: string, to: string, lakh: number, count: number, flag?: string): GraphLink => ({ id: `${from}>${to}`, from, to, volume: lakh * L, count, flag })
export const links: GraphLink[] = [
  l('1001', 's1', 38, 14), l('c1', '1001', 46, 21), l('c2', '1001', 29, 17), l('1003', 's2', 91, 33), l('c3', '1003', 118, 29),
  l('1007', 's4', 24, 12), l('1007', 's3', 17, 8), l('1004', 's3', 21, 26), l('c4', '1004', 13, 9), l('c2', '1007', 52, 11), l('c3', '1007', 61, 7), l('c1', '1003', 33, 10),
  l('1004', 'x1', 18, 6, 'Round-value transfers with no invoice'), l('x1', 'x2', 17.6, 5, 'Funds move on within 48 hours'), l('x2', '1004', 17.2, 5, 'Returns to origin, booked as sales'),
]


export function hydrate(d: { businesses: Business[]; evidence: EvidenceRecord[][]; entities: GraphEntity[]; links: GraphLink[]; assessments: ({ id: string } & Parameters<typeof server.set>[1])[]; trends: { cashflow: typeof cashflowTrend; anomaly: typeof anomalyTrend; activity: typeof activity } }) {
  businesses.splice(0, Infinity, ...d.businesses)
  d.businesses.forEach((b, i) => remote.set(b.id, d.evidence[i]))
  d.assessments.forEach(a => server.set(a.id, a))
  entities.splice(0, Infinity, ...d.entities)
  links.splice(0, Infinity, ...d.links)
  portfolio.splice(0, Infinity, ...d.businesses.map(b => ({ score: assess(b).score, verification: b.verification })))
  cashflowTrend.splice(0, Infinity, ...d.trends.cashflow)
  anomalyTrend.splice(0, Infinity, ...d.trends.anomaly)
  activity.splice(0, Infinity, ...d.trends.activity)
}
