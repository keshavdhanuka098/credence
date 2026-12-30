import { lazy, useEffect, useState } from 'react'
import { HashRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Shell from './app/Shell'
import Intro, { intro } from './intro/Intro'
import { SettingsProvider, store, useSettings } from './lib/settings'
import NotFound from './pages/NotFound'
import Story from './story/Story'

const Overview = lazy(() => import('./pages/Overview'))
const Credit = lazy(() => import('./pages/Credit'))
const Businesses = lazy(() => import('./pages/Businesses'))
const Evidence = lazy(() => import('./pages/Evidence'))
const Graph = lazy(() => import('./pages/Graph'))
const Fraud = lazy(() => import('./pages/Fraud'))
const Simulator = lazy(() => import('./pages/Simulator'))
const Models = lazy(() => import('./pages/Models'))
const Benchmark = lazy(() => import('./pages/Benchmark'))
const Reports = lazy(() => import('./pages/Reports'))
const Settings = lazy(() => import('./pages/Settings'))

function IntroGate() {
  const loc = useLocation()
  const nav = useNavigate()
  const { settings } = useSettings()
  const forced = loc.search.includes('intro=1')
  const [show, setShow] = useState<boolean>(() => {
    intro.playing = loc.pathname === '/' || forced || !store.get('credence.intro', false, 'session')
    return intro.playing
  })
  useEffect(() => { if (forced) { intro.playing = true; setShow(true) } }, [forced])
  if (!show) return null
  return <Intro still={settings.reduceMotion} onDone={() => {
    store.set('credence.intro', true, 'session'); intro.playing = false; setShow(false)
    if (loc.pathname === '/') scrollTo(0, 0)
    dispatchEvent(new Event('credence:intro-done'))
    if (forced) nav(loc.pathname, { replace: true })
    requestAnimationFrame(() => ScrollTrigger.refresh())
  }} />
}

export default function App() {
  return (
    <SettingsProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Story />} />
          <Route path="/app" element={<Shell />}>
            <Route index element={<Overview />} />
            <Route path="credit/:id?" element={<Credit />} />
            <Route path="businesses" element={<Businesses />} />
            <Route path="evidence" element={<Evidence />} />
            <Route path="graph" element={<Graph />} />
            <Route path="fraud" element={<Fraud />} />
            <Route path="simulator" element={<Simulator />} />
            <Route path="models" element={<Models />} />
            <Route path="research/credit-benchmark" element={<Benchmark />} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
        <IntroGate />
      </HashRouter>
    </SettingsProvider>
  )
}
