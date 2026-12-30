import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Logo, Mark } from '../brand/Logo'
import { intro } from '../intro/Intro'
import { byId, entities, links } from '../data/demo'
import { assess, liquidity } from '../lib/model'
import { useSettings } from '../lib/settings'
import { inr, pct } from '../lib/format'
import LazyScene, { hasWebGL } from '../three/LazyScene'
import Developer from './Developer'

gsap.registerPlugin(ScrollTrigger)

const FlowScene = lazy(() => import('../three/FlowScene'))
const CHAPTERS = [['The whole footprint', 'Every line is money moving between two parties over 90 days.'], ['Who pays in', 'Repeat customers are evidence of demand that a bureau file never sees.'], ['Where it goes', 'Supplier payments show what the business must keep spending to operate.'], ['What loops back', 'Funds that return to their origin are flagged for human review, not judged.']]
const STATEMENT = 'A balance shows one moment. Behaviour shows whether a business keeps its word, month after month.'

const LAYERS = [
  { name: 'Predictive intelligence', body: 'Scores risk from cashflow behaviour: coverage, margin, receivable days and volatility. The estimate always travels with its uncertainty.', nodes: ['Cashflow', 'Obligations', 'History'], out: 'Probability of default' },
  { name: 'Evidence intelligence', body: 'Matches invoices to payments, payments to bank lines and turnover to filings. A figure that cannot be traced is shown as unverified, not filled in.', nodes: ['Invoices', 'Payments', 'Filings'], out: 'Verification rate' },
  { name: 'Graph intelligence', body: 'Reads the business through its relationships: who pays it, whom it pays, how concentrated that is, and whether money loops back to where it started.', nodes: ['Buyers', 'Suppliers', 'Flows'], out: 'Relationship flags' },
  { name: 'Counterfactual intelligence', body: 'Asks what would have to change for the outcome to change, so a decision comes with a path forward and not only a number.', nodes: ['Revenue', 'Costs', 'Debt'], out: 'Change in risk' },
]

const Lines = ({ l }: { l: ReactNode[] }) => <>{l.map((x, i) => <span key={i} className="mask"><span className="ln">{x} </span></span>)}</>

function LayerDiagram({ i }: { i: number }) {
  const l = LAYERS[i]
  return (
    <svg key={i} viewBox="0 0 420 260" className="w-full" role="img" aria-label={`${l.nodes.join(', ')} feed ${l.out}`}>
      {l.nodes.map((n, k) => (
        <g key={n}>
          <path d={`M110 ${50 + k * 80} C200 ${50 + k * 80} 200 130 278 130`} fill="none" stroke="var(--color-signal)" className="flow-dash" />
          <circle cx="110" cy={50 + k * 80} r="6" fill="var(--color-bone)" />
          <text x="96" y={54 + k * 80} textAnchor="end" fill="var(--color-mute)" fontSize="13">{n}</text>
        </g>
      ))}
      <circle cx="300" cy="130" r="22" fill="var(--color-panel)" stroke="var(--color-verify)" strokeWidth="2" />
      <path d="m291 130 7 7 12-13" fill="none" stroke="var(--color-verify)" strokeWidth="2.5" />
      <text x="300" y="180" textAnchor="middle" fill="var(--color-bone)" fontSize="13">{l.out}</text>
    </svg>
  )
}

export default function Story() {
  const root = useRef<HTMLDivElement>(null)
  const nav = useNavigate()
  const reduced = useSettings().settings.reduceMotion
  const flowP = useRef(0)
  const [phase, setPhase] = useState(0)
  const [focus, setFocus] = useState('')
  const [collect, setCollect] = useState(40)
  const [leaving, setLeaving] = useState(false)
  const biz = byId('1002')
  const a = useMemo(() => assess(biz), [biz])
  const after = useMemo(() => ({ ...biz.financials, receivables: biz.financials.receivables * (1 - collect / 100) }), [biz, collect])
  const b = assess(biz, after)
  const series = [liquidity(biz.cash, biz.financials), liquidity(biz.cash + biz.financials.receivables - after.receivables, after)]
  const max = Math.max(...series.flat().map(p => p.balance), 1)
  const min = Math.min(...series.flat().map(p => p.balance), 0)
  const path = (s: typeof series[number]) => s.map((p, i) => `${i ? 'L' : 'M'}${(i / 11) * 400} ${150 - ((p.balance - min) / (max - min)) * 140}`).join(' ')

  const smooth = useRef<Lenis>(null)
  useEffect(() => {
    if (reduced) return
    const lenis = new Lenis({ lerp: 0.085 })
    smooth.current = lenis
    lenis.on('scroll', ScrollTrigger.update)
    const tick = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(tick)
    const release = () => { lenis.start(); lenis.scrollTo(0, { immediate: true, force: true }) }
    if (intro.playing || location.hash.includes('intro=1')) lenis.stop()
    addEventListener('credence:intro-done', release)
    return () => { removeEventListener('credence:intro-done', release); gsap.ticker.remove(tick); lenis.destroy(); smooth.current = null }
  }, [reduced])

  useLayoutEffect(() => {
    if (reduced) return
    let onIntro: (() => void) | undefined
    const mm = gsap.matchMedia()
    const ctx = gsap.context(() => {
      const hero = gsap.timeline({ paused: intro.playing || location.hash.includes('intro=1') })
        .from('.hero .ln', { yPercent: 110, duration: 1.2, stagger: 0.14, ease: 'power4.out' })
        .from('.hero-rise', { y: 30, opacity: 0, duration: 0.8, stagger: 0.15, ease: 'power3.out' }, 0.5)
      onIntro = () => { hero.play() }
      addEventListener('credence:intro-done', onIntro)
      gsap.utils.toArray<HTMLElement>('.reveal').forEach(h => gsap.from(h.querySelectorAll('.ln'), { yPercent: 110, duration: 1.1, stagger: 0.12, ease: 'power4.out', scrollTrigger: { trigger: h, start: 'top 85%' } }))
      gsap.to('.ghost', { xPercent: -30, ease: 'none', scrollTrigger: { trigger: '.problem', start: 'top bottom', end: 'bottom top', scrub: 0.6 } })
      mm.add('(min-height: 520px)', () => {
        ScrollTrigger.create({ trigger: '.flow', start: 'top top', end: '+=260%', pin: true, anticipatePin: 1, onUpdate: t => { flowP.current = t.progress; setPhase(Math.round(t.progress * 3)); setFocus('') } })
      })
      gsap.fromTo('.statement span', { opacity: 0.12 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: '.statement', start: 'top 80%', end: 'bottom 45%', scrub: 0.6 } })
      gsap.fromTo('.layers', { clipPath: 'inset(0% 12% 0% 12%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: { trigger: '.layers', start: 'top bottom', end: 'top top', scrub: 0.6 } })
      gsap.fromTo('.enter', { clipPath: 'circle(8% at 50% 50%)' }, { clipPath: 'circle(100% at 50% 50%)', ease: 'none', scrollTrigger: { trigger: '.enter', start: 'top bottom', end: 'top 15%', scrub: 0.6 } })
      mm.add('(min-width: 1024px) and (min-height: 640px)', () => {
        const track = root.current!.querySelector<HTMLElement>('.track')!
        const dist = () => track.scrollWidth - innerWidth
        gsap.set(track, { flexDirection: 'row' })
        const slide = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '.layers', start: 'top top', end: () => `+=${dist()}`, pin: true, anticipatePin: 1, scrub: 0.6, invalidateOnRefresh: true } })
        gsap.utils.toArray<HTMLElement>('.layer').slice(1).forEach(el => gsap.from(el.children, { y: 70, opacity: 0, duration: 0.8, stagger: 0.15, ease: 'power3.out', scrollTrigger: { trigger: el, containerAnimation: slide, start: 'left 70%', toggleActions: 'play none none reverse' } }))
      })
      gsap.to('.hero-copy', { opacity: 0, y: -80, scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom 30%', scrub: 0.6 } })
      gsap.from('.problem-bar', { scaleX: 0, transformOrigin: 'left', stagger: 0.25, ease: 'none', scrollTrigger: { trigger: '.problem', start: 'top 70%', end: 'center center', scrub: 0.6 } })
      gsap.from('.contrib', { scaleX: 0, transformOrigin: 'left', stagger: 0.12, scrollTrigger: { trigger: '.explain', start: 'top 60%' } })
      gsap.from('.enter-mark', { scale: 0.4, rotate: -30, scrollTrigger: { trigger: '.enter', start: 'top bottom', end: 'center center', scrub: 0.6 } })
      gsap.utils.toArray<HTMLElement>('.rise').forEach(el => gsap.from(el, { y: 56, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', toggleActions: 'play none none reverse' } }))
      ScrollTrigger.sort(); ScrollTrigger.refresh()
    }, root)
    return () => { if (onIntro) removeEventListener('credence:intro-done', onIntro); mm.revert(); ctx.revert() }
  }, [reduced])

  const enter = () => {
    if (reduced) return nav('/app')
    setLeaving(true)
    setTimeout(() => nav('/app'), 700)
  }

  const wrap = 'mx-auto max-w-6xl px-5 sm:px-8'
  const h2 = 'reveal title'
  return (
    <div ref={root}>
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-line/60 bg-ink/90 px-5 sm:px-8">
        <Logo />
        <button className="btn" onClick={enter}>Open dashboard</button>
      </header>

      <main>
        <section className="hero relative flex min-h-svh items-end overflow-hidden">
          <LazyScene reduced={reduced} aside />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink via-ink/60 to-transparent" />
          <div className="hero-copy relative w-full px-5 pb-10 sm:px-10">
            <h1 className="display"><Lines l={['Trust is not', <em>a number.</em>]} /></h1>
            <p className="[text-shadow:0_0_6px_#000,0_0_12px_#000] hero-rise mt-6 max-w-md text-lg text-mute">Financial intelligence built on evidence, behaviour and explainable machine learning.</p>
            <div className="hero-rise mt-7 flex flex-wrap gap-3">
              <button className="btn btn-primary" onClick={() => { if (smooth.current) smooth.current.scrollTo('.problem', { duration: 1.4 }); else document.querySelector('.problem')?.scrollIntoView() }}>Explore the intelligence engine</button>
              <button className="btn" onClick={enter}>Enter Credence</button>
            </div>
          </div>
        </section>
        <dl className="num grid grid-cols-2 gap-px border-y border-line bg-line text-xs lg:grid-cols-4">
          {[['Data', 'Synthetic'], ['Model', 'Demo scorecard'], ['Evidence', 'Invoice to bank line'], ['Explanation', 'Factor by factor']].map(([k, v]) => <div key={k} className="bg-ink px-5 py-4"><div className="rise"><dt className="text-mute">{k}</dt><dd>{v}</dd></div></div>)}
        </dl>

        <div aria-hidden="true" className="overflow-hidden pt-16"><p className="ghost outline display whitespace-nowrap">Thin file is not weak business</p></div>
        <section className={`problem grid gap-12 py-24 lg:grid-cols-2 ${wrap}`}>
          <div>
            <h2 className={h2}><Lines l={['Millions of businesses.', <em>Insufficient financial evidence.</em>]} /></h2>
            <p className="rise mt-6 max-w-lg leading-relaxed text-mute">Traditional assessment leans on bureau history, audited statements and collateral. A young workshop or family trader may have little of the first two and none of the third, yet collect from the same buyers every month.</p>
            <p className="rise mt-4 max-w-lg leading-relaxed text-mute">The evidence exists. It sits in bank lines, invoices and tax filings that a bureau score never reads.</p>
          </div>
          <div className="self-center">
            <p className="mb-5 text-sm text-mute">What one illustrative seven-person business can show a lender</p>
            {[['Bureau credit history', 8, 'bg-mute'], ['Audited statements', 14, 'bg-mute'], ['Bank transactions', 92, 'bg-verify'], ['Invoices and payments', 84, 'bg-verify'], ['Tax filings', 71, 'bg-verify']].map(([k, v, c]) => (
              <div key={k as string} className="rise mb-4">
                <div className="mb-1.5 flex justify-between text-sm"><span>{k}</span><span className="num text-mute">{v}%</span></div>
                <div className="h-1.5 bg-raise"><div className={`problem-bar h-full ${c}`} style={{ width: `${v}%` }} /></div>
              </div>
            ))}
            <p className="text-xs text-mute">Coverage of the last 12 months. Demonstration figures.</p>
          </div>
        </section>

        <p className={`statement py-40 font-serif text-4xl italic leading-tight sm:text-7xl ${wrap}`}>{STATEMENT.split(' ').map((w, i) => <span key={i}>{w} </span>)}</p>

        <section className="flow relative h-svh min-h-[520px] overflow-hidden border-t border-line grid-bg">
          {hasWebGL() && <Suspense fallback={null}><FlowScene progress={flowP} phase={phase} focus={focus} onPick={setFocus} reduced={reduced} /></Suspense>}
          <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-ink to-transparent px-5 pt-20 sm:px-10">
            <h2 className="title">Financial behaviour <em className="text-verify">leaves a footprint.</em></h2>
          </div>
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 bg-gradient-to-t from-ink via-ink/80 to-transparent p-5 sm:p-10">
            <div className="max-w-sm" aria-live="polite">
              <h3 className="text-2xl">{focus ? entities.find(e => e.id === focus)!.name : CHAPTERS[phase][0]}</h3>
              <p className="mt-1 text-sm text-mute">{focus ? `Receives ${inr(links.filter(l => l.to === focus).reduce((t, l) => t + l.volume, 0))} and pays ${inr(links.filter(l => l.from === focus).reduce((t, l) => t + l.volume, 0))} over 90 days.` : CHAPTERS[phase][1]}</p>
              <div className="mt-3 flex gap-1">{CHAPTERS.map(([t], i) => <button key={t} aria-label={t} aria-pressed={phase === i} className="h-8 w-12" onClick={() => { flowP.current = i / 3; setPhase(i); setFocus('') }}><span className={`block h-0.5 ${phase === i ? 'bg-verify' : 'bg-line'}`} /></button>)}</div>
            </div>
            <div className="text-xs text-mute">
              <select className="field mb-2 block" aria-label="Inspect an entity" value={focus} onChange={e => setFocus(e.target.value)}><option value="">Inspect an entity</option>{entities.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
              <span className="text-verify">● Money in</span> <span className="ml-3 text-signal">● Money out</span> <span className="ml-3 text-risk">● Flagged loop</span>
            </div>
          </div>
        </section>

        <section className="layers overflow-hidden border-y border-line bg-bone text-ink">
          <h2 className="sr-only">Four intelligence layers</h2>
          <div className="track flex flex-col">
            {LAYERS.map((l, i) => (
              <article key={l.name} className="layer grid shrink-0 content-center gap-8 px-5 py-20 sm:px-10 lg:min-h-svh lg:w-[88vw] lg:grid-cols-2 lg:items-center">
                <div>
                  <p className="font-serif text-7xl italic">0{i + 1}</p>
                  <h3 className="title">{l.name}</h3>
                  <p className="mt-5 max-w-md">{l.body}</p>
                </div>
                <div className="grid-bg bg-ink p-4 text-bone"><LayerDiagram i={i} /></div>
              </article>
            ))}
          </div>
        </section>

        <section className={`explain grid gap-12 py-32 lg:grid-cols-[2fr_3fr] ${wrap}`}>
          <div>
            <h2 className={h2}><Lines l={['Every score', <em>should have a reason.</em>]} /></h2>
            <p className="rise mt-6 text-mute">The score starts at a reference value. Each factor adds or removes points, and each points back to the records behind it.</p>
            <p className="rise num mt-8 text-7xl">{a.score}</p>
            <p className="text-sm text-mute">Illustrative score for a fictitious business, {biz.name}. Not a lending decision.</p>
          </div>
          <div className="self-center">
            <div className="flex justify-between border-b border-line pb-2 text-sm text-mute"><span>Reference score</span><span className="num">{a.baseScore}</span></div>
            {a.contributions.map(c => (
              <div key={c.key} className="rise border-b border-line py-3">
                <div className="flex justify-between gap-3 text-sm"><span>{c.label} <span className="text-mute">{c.value}</span></span><span className={`num ${c.points >= 0 ? 'text-verify' : 'text-risk'}`}>{c.points >= 0 ? '+' : ''}{c.points.toFixed(0)}</span></div>
                <div className="mt-2 h-1.5"><div className={`contrib h-full ${c.points >= 0 ? 'bg-verify' : 'bg-risk'}`} style={{ width: `${Math.min(100, Math.abs(c.points) * 1.4)}%` }} /></div>
                <p className="num mt-1.5 text-xs text-mute">{c.evidence.join('  ')}</p>
              </div>
            ))}
          </div>
        </section>

        <section className={`py-24 ${wrap}`}>
          <h2 className={h2}><Lines l={['What if the future', <em>could be simulated?</em>]} /></h2>
          <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_2fr]">
            <div className="rise">
              <label className="block text-sm" htmlFor="collect">Share of receivables collected now: <span className="num">{collect}%</span></label>
              <input id="collect" type="range" min={0} max={80} step={5} value={collect} onChange={e => setCollect(+e.target.value)} />
              <dl className="num mt-6 space-y-3 text-sm">
                {[['Score', a.score, b.score], ['Heuristic low end', a.scoreLow, b.scoreLow], ['Receivables', inr(biz.financials.receivables), inr(after.receivables)]].map(([k, x, y]) => (
                  <div key={k as string} className="flex justify-between border-b border-line pb-2"><dt className="font-sans text-mute">{k}</dt><dd>{x} <span className="text-mute">to</span> <span className="text-verify">{y}</span></dd></div>
                ))}
              </dl>
              <p className="mt-4 text-xs text-mute">Collected cash is added to the opening balance, and less remains to be collected later.</p>
            </div>
            <figure className="rise">
              <svg viewBox="-4 0 408 160" className="w-full" role="img" aria-label="Twelve month cash projection before and after">
                <path d={path(series[0])} fill="none" stroke="var(--color-mute)" strokeDasharray="4 4" />
                <path d={path(series[1])} fill="none" stroke="var(--color-verify)" strokeWidth="2" />
              </svg>
              <figcaption className="mt-3 text-sm text-mute">Projected cash over 12 months. Dashed: today. Solid: scenario.</figcaption>
            </figure>
          </div>
        </section>

        <section className="enter relative flex min-h-svh flex-col items-center justify-center gap-8 overflow-hidden px-6 text-center grid-bg">
          <div className="enter-mark"><Mark size={140} /></div>
          <h2 className={h2}><Lines l={['See the evidence', <em>for yourself.</em>]} /></h2>
          <button className="btn btn-primary" onClick={enter}>Enter Credence</button>
          <p className="max-w-md text-xs text-mute">Demonstration environment. All businesses, records, scores and metrics are synthetic.</p>
        </section>
      </main>
      <Developer />
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-ink transition-opacity duration-700" style={{ opacity: leaving ? 1 : 0 }}>
        <div className="transition-transform duration-700" style={{ transform: `scale(${leaving ? 1 : 3})` }}><Mark size={96} /></div>
      </div>
    </div>
  )
}
