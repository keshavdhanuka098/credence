import { AnimatePresence, motion } from 'framer-motion'
import { Activity, Bell, Briefcase, FileSearch, FileText, FlaskConical, Gauge, LayoutDashboard, Menu, Search, Settings, ShieldAlert, SlidersHorizontal, Waypoints, X } from 'lucide-react'
import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Logo } from '../brand/Logo'
import { businesses, entities } from '../data/demo'
import { API_URL } from '../services/api'
import { useSettings } from '../lib/settings'

export const NAV = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard },
  { to: '/app/credit', label: 'Credit Intelligence', icon: Gauge },
  { to: '/app/businesses', label: 'Business Profiles', icon: Briefcase },
  { to: '/app/evidence', label: 'Evidence Explorer', icon: FileSearch },
  { to: '/app/graph', label: 'Transaction Graph', icon: Waypoints },
  { to: '/app/fraud', label: 'Fraud Intelligence', icon: ShieldAlert },
  { to: '/app/simulator', label: 'Financial Simulator', icon: SlidersHorizontal },
  { to: '/app/models', label: 'Model Performance', icon: Activity },
  { to: '/app/research/credit-benchmark', label: 'Research Lab', icon: FlaskConical },
  { to: '/app/reports', label: 'Reports', icon: FileText },
  { to: '/app/settings', label: 'Settings', icon: Settings },
]

const ALERTS = [
  { id: 'a1', kind: 'anomaly', text: 'Possible circular flow at Northline Cold Chain', to: '/app/fraud' },
  { id: 'a2', kind: 'evidence', text: 'Sundar Agro Traders is missing a GST return', to: '/app/evidence?b=1002' },
  { id: 'a3', kind: 'anomaly', text: 'Invoice mismatch at Coral Bay Marine', to: '/app/evidence?b=1007' },
] as const

type Pop = 'search' | 'alerts' | 'status' | 'user' | null

export default function Shell() {
  const [open, setOpen] = useState(false)
  const [pop, setPop] = useState<Pop>(null)
  const [q, setQ] = useState('')
  const [read, setRead] = useState<string[]>([])
  const loc = useLocation()
  const nav = useNavigate()
  const { settings, reduced } = useSettings()
  const header = useRef<HTMLElement>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => { setOpen(false); setPop(null); setQ(''); scrollTo(0, 0) }, [loc.pathname, loc.search])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setPop(null); setOpen(false) }
      if (e.key === '/' && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); input.current?.focus() }
    }
    const down = (e: PointerEvent) => { if (!header.current?.contains(e.target as Node)) setPop(null) }
    addEventListener('keydown', key); addEventListener('pointerdown', down)
    return () => { removeEventListener('keydown', key); removeEventListener('pointerdown', down) }
  }, [])

  const alerts = ALERTS.filter(a => (a.kind === 'anomaly' ? settings.anomalyAlerts : settings.evidenceAlerts))
  const unread = alerts.filter(a => !read.includes(a.id)).length
  const term = q.trim().toLowerCase()
  const results = term ? [
    ...businesses.filter(b => `${b.name} ${b.sector} ${b.city}`.toLowerCase().includes(term)).map(b => ({ label: b.name, hint: 'Assessment', to: `/app/credit/${b.id}` })),
    ...entities.filter(e => e.role !== 'Business' && e.name.toLowerCase().includes(term)).map(e => ({ label: e.name, hint: e.role, to: `/app/graph?node=${e.id}` })),
    ...NAV.filter(n => n.label.toLowerCase().includes(term)).map(n => ({ label: n.label, hint: 'Page', to: n.to })),
  ].slice(0, 7) : []

  const sidebar = (
    <nav aria-label="Primary" className="flex flex-col gap-0.5 p-3">
      {NAV.map(n => (
        <NavLink key={n.to} to={n.to} end={n.to === '/app'} title={n.label} className={({ isActive }) => `flex min-h-10 items-center gap-3 border-l-2 px-3 text-sm ${isActive ? 'border-verify bg-raise text-bone' : 'border-transparent text-mute hover:text-bone'}`}>
          <n.icon size={17} aria-hidden /> {n.label}
        </NavLink>
      ))}
    </nav>
  )
  const drop = 'absolute right-0 top-12 w-72 max-w-[calc(100vw-1.5rem)] border border-line bg-panel p-2 shadow-2xl'
  const icon = 'grid h-10 w-10 place-items-center text-mute hover:text-bone'

  return (
    <div className="min-h-svh grid-bg">
      <header ref={header} className="no-print sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-ink px-3 sm:gap-3 sm:px-4">
        <button className={`${icon} lg:hidden`} aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={18} /> : <Menu size={18} />}</button>
        <Link to="/" className="lg:w-52"><Logo size={24} /></Link>
        <div className="relative min-w-0 max-w-md flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-3 text-mute" aria-hidden />
          <input ref={input} className="field w-full !pl-9" aria-label="Search businesses, counterparties and pages" placeholder="Search" value={q}
            onChange={e => { setQ(e.target.value); setPop('search') }} onFocus={() => setPop('search')}
            onKeyDown={e => { if (e.key === 'Enter' && results[0]) { nav(results[0].to); setQ('') } }} />
          {pop === 'search' && term && (
            <div className="absolute left-0 right-0 top-12 border border-line bg-panel p-1">
              {results.length ? results.map(r => <Link key={r.to + r.label} to={r.to} onClick={() => setQ('')} className="flex min-h-10 items-center justify-between px-3 text-sm hover:bg-raise"><span className="truncate">{r.label}</span><span className="text-xs text-mute">{r.hint}</span></Link>)
                : <p className="p-3 text-sm text-mute">No match. Try a business name, city or page.</p>}
            </div>
          )}
        </div>
        <div className="ml-auto flex items-center">
          <div className="relative max-sm:hidden">
            <button className="btn !border-0 text-mute" onClick={() => setPop(pop === 'status' ? null : 'status')} aria-expanded={pop === 'status'}><i className="h-1.5 w-1.5 rounded-full bg-watch" />Demo data</button>
            {pop === 'status' && <div className={drop}><dl className="space-y-2 p-2 text-sm">
              {[['Interface', 'Running'], ['Data source', API_URL ? 'Synthetic, from backend' : 'Synthetic, in browser'], ['Scoring service', API_URL ? 'Connected' : 'Not connected'], ['Scoring in use', 'Demo scorecard']].map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-mute">{k}</dt><dd className="text-right">{v}</dd></div>)}
            </dl></div>}
          </div>
          <div className="relative">
            <button className={`${icon} relative`} aria-label={`Notifications, ${unread} unread`} aria-expanded={pop === 'alerts'} onClick={() => setPop(pop === 'alerts' ? null : 'alerts')}><Bell size={18} />{unread > 0 && <span className="num absolute right-1 top-1 grid h-4 w-4 place-items-center rounded-full bg-risk text-xs text-ink">{unread}</span>}</button>
            {pop === 'alerts' && <div className={`${drop} max-sm:-right-12`}>
              {alerts.length ? alerts.map(a => <Link key={a.id} to={a.to} onClick={() => { setRead(r => [...r, a.id]); setPop(null) }} className={`block px-2 py-2.5 text-sm hover:bg-raise ${read.includes(a.id) ? 'text-mute' : ''}`}>{a.text}</Link>) : <p className="p-2 text-sm text-mute">Alerts are turned off in Settings.</p>}
              {unread > 0 && <button className="btn mt-1 w-full" onClick={() => setRead(ALERTS.map(a => a.id))}>Mark all as read</button>}
            </div>}
          </div>
          <div className="relative">
            <button className={icon} aria-label="User profile" aria-expanded={pop === 'user'} onClick={() => setPop(pop === 'user' ? null : 'user')}><span className="num grid h-8 w-8 place-items-center rounded-full border border-line text-xs text-bone">{settings.analyst.split(' ').map(w => w[0]).join('').slice(0, 2)}</span></button>
            {pop === 'user' && <div className={drop}><p className="p-2 text-sm">{settings.analyst}<span className="block text-xs text-mute">Demo workspace, no sign-in</span></p>
              <Link className="block p-2 text-sm hover:bg-raise" to="/app/settings">Edit profile and settings</Link>
              <Link className="block p-2 text-sm hover:bg-raise" to="/">View introduction</Link></div>}
          </div>
        </div>
      </header>

      <aside className="no-print fixed bottom-0 left-0 top-14 hidden w-60 overflow-y-auto border-r border-line bg-ink lg:block">{sidebar}</aside>
      <AnimatePresence>
        {open && <motion.aside initial={{ x: reduced ? 0 : -260 }} animate={{ x: 0 }} exit={{ x: -260 }} transition={{ duration: reduced ? 0 : 0.2 }} className="fixed bottom-0 left-0 top-14 z-20 w-64 overflow-y-auto border-r border-line bg-ink lg:hidden">{sidebar}</motion.aside>}
      </AnimatePresence>
      {open && <button aria-label="Close navigation" className="fixed inset-0 top-14 z-10 bg-ink/70 lg:hidden" onClick={() => setOpen(false)} />}

      <main className="lg:pl-60">
        <motion.div key={loc.pathname} initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-7xl p-4 sm:p-6">
          <Suspense fallback={<p className="text-sm text-mute">Loading page</p>}><Outlet /></Suspense>
          <p className="no-print mt-10 border-t border-line pt-4 text-xs text-mute">{loc.pathname.startsWith('/app/research') ? 'Research Lab. Figures on this page describe a public Taiwanese dataset from 2005 and have no effect on MSME assessments.' : 'Demonstration environment. All entities and figures are synthetic. Scores come from a hand-weighted demo scorecard and are not lending decisions.'}</p>
        </motion.div>
      </main>
    </div>
  )
}
