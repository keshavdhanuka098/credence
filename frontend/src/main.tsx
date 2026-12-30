import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/instrument-sans'
import '@fontsource/instrument-serif/400-italic.css'
import '@fontsource-variable/geist-mono'
import { hydrate } from './data/demo'
import { api, API_URL, getPortfolio } from './services/api'
import './index.css'

// The access key is typed by the user and kept for this tab only. It is never built into the bundle.
if (API_URL) {
  const base = API_URL
  const send = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    if (!String(input).startsWith(base)) return send(input, init)
    const attempt = (key: string) => {
      const headers = new Headers(init?.headers)
      if (key) headers.set('Authorization', `Bearer ${key}`)
      return send(input, { ...init, headers })
    }
    const used = sessionStorage.getItem('credence.key') ?? ''
    const res = await attempt(used)
    if (res.status !== 401) return res
    let key = sessionStorage.getItem('credence.key') ?? ''
    if (key === used) {
      key = window.prompt('Enter the Credence access key') ?? ''
      sessionStorage.setItem('credence.key', key)
    }
    return key ? attempt(key) : res
  }
}

history.scrollRestoration = 'manual'
const root = createRoot(document.getElementById('root')!)

async function start() {
  try {
    if (API_URL) {
      const [businesses, graph] = await Promise.all([api.listBusinesses(), api.getGraph()])
      if (!businesses.length) throw new Error('The backend has no businesses. Run the seed script.')
      hydrate({ ...await getPortfolio(), businesses, evidence: await Promise.all(businesses.map(b => api.getEvidence(b.id))), ...graph })
    }
    const { default: App } = await import('./App')
    root.render(<StrictMode><App /></StrictMode>)
  } catch (e) {
    root.render(<main role="alert" className="p-10"><h1 className="text-3xl">Backend unavailable</h1><p className="my-4 text-mute">{String(e)}</p><button className="btn" onClick={() => location.reload()}>Retry</button></main>)
  }
}

root.render(<p role="status" className="p-10">Loading…</p>)
void start()
