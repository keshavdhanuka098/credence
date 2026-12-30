import { businesses, entities, evidenceFor, byId, links } from '../data/demo'
import type { Business, EvidenceRecord, GraphEntity, GraphLink } from '../types'

export interface CredenceApi {
  mode: 'demo' | 'http'
  listBusinesses(): Promise<Business[]>
  getEvidence(businessId: string): Promise<EvidenceRecord[]>
  getGraph(): Promise<{ entities: GraphEntity[]; links: GraphLink[] }>
}

const demoApi: CredenceApi = {
  mode: 'demo',
  listBusinesses: async () => businesses,
  getEvidence: async id => evidenceFor(byId(id)),
  getGraph: async () => ({ entities, links }),
}

function httpApi(base: string): CredenceApi {
  const get = async <T,>(path: string): Promise<T> => {
    const res = await fetch(`${base}${path}`, { headers: { Accept: 'application/json' } })
    if (!res.ok) throw new Error(`Request to ${path} failed (${res.status})`)
    return res.json() as Promise<T>
  }
  return {
    mode: 'http',
    listBusinesses: () => get('/v1/businesses'),
    getEvidence: id => get<EvidenceRecord[]>(`/v1/businesses/${encodeURIComponent(id)}/evidence`).then(r => r.sort((a, b) => a.date.localeCompare(b.date))),
    getGraph: () => get('/v1/graph'),
  }
}

export const API_URL: string | undefined = import.meta.env.VITE_API_URL
export async function calculate(body: object, signal: AbortSignal) {
  const res = await fetch(`${API_URL}/v1/calculate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal })
  if (!res.ok) throw new Error(`Calculation failed (${res.status})`)
  return res.json()
}

export const api: CredenceApi = API_URL ? httpApi(API_URL) : demoApi

export async function getPortfolio() {
  const [p, trends] = await Promise.all(['assessments', 'trends'].map(async x => {
    const res = await fetch(`${API_URL}/v1/portfolio/${x}`)
    if (!res.ok) throw new Error(`Portfolio ${x} failed (${res.status})`)
    return res.json()
  }))
  return { assessments: p.items, trends }
}
