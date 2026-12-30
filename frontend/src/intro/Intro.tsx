import gsap from 'gsap'
import { AlertTriangle, ArrowUpRight, Check, FileText } from 'lucide-react'
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { byId, evidenceFor } from '../data/demo'
import { inr } from '../lib/format'
import { assess, liquidity } from '../lib/model'

export const intro = { playing: false }

const TOTAL = 8
const EXIT = 0.6
const COUNT_END = 7

const NODES: [number, number][] = [[50, 20], [32, 9], [12, 20], [12, 44], [32, 55], [50, 44], [31, 40]]
const LINKS: [[number, number], [number, number], number, number, number | null][] = [
  [[50, 20], [32, 9], 1.35, 0.5, 1], [[32, 9], [12, 20], 1.85, 0.5, 2], [[12, 20], [12, 44], 2.35, 0.5, 3],
  [[12, 44], [32, 55], 2.85, 0.5, 4], [[32, 55], [50, 44], 3.35, 0.5, 5],
  [[23, 32], [31, 40], 4, 0.25, 6], [[31, 40], [50, 20], 4.25, 0.4, null],
]
const MESSAGES: [number, string][] = [[0, 'ESTABLISHING TRUST NETWORK'], [2.4, 'INITIALIZING EVIDENCE ENGINE'], [4.8, 'CHECKING RELATIONSHIPS'], [COUNT_END, 'INTELLIGENCE SYSTEM READY']]

const SKINS = {
  mint: { background: 'linear-gradient(145deg, #a6f0c6, #5cc98d)', color: '#07140e' },
  sun: { background: 'linear-gradient(145deg, #ffd58a, #eda63f)', color: '#1c1204' },
  paper: { background: 'linear-gradient(160deg, #fbfbf5, #e2e4da)', color: '#0d1212' },
  blue: { background: 'linear-gradient(145deg, #2c4a7c, #142443)', color: '#f0f0e8' },
  coral: { background: 'linear-gradient(145deg, #ff9479, #dc5a43)', color: '#1f0803' },
  glass: { background: 'linear-gradient(160deg, #1b2725, #0f1615)', color: '#f0f0e8' },
}

const POSES = {
  l: [[26, -9, 6], [30, -3, -10], [24, 6, 14]],
  r: [[-26, 9, -6], [-30, 3, 10], [-24, -6, -14]],
}

function Widget({ side, i, skin, children }: { side: 'l' | 'r'; i: number; skin: keyof typeof SKINS; children: ReactNode }) {
  const [ry, rz, x] = POSES[side][i]
  return (
    <div className={`iw iw-${side} ${i === 0 ? '' : i === 1 ? 'max-md:hidden' : 'max-md:hidden [@media(max-height:660px)]:hidden'}`} style={{ perspective: 850 }}>
      <div className="md:translate-x-[var(--x)]" style={{ '--x': `${x}px` } as CSSProperties}>
        <div className="iw-float">
          <div className="relative overflow-hidden rounded-3xl p-3.5 shadow-[0_30px_50px_-14px_rgb(0_0_0/.85),inset_0_1px_0_rgb(255_255_255/.25)] lg:p-4"
            style={{ ...SKINS[skin], transform: `rotateY(${ry}deg) rotateZ(${rz}deg)` }}>
            {children}
            <div className="iw-sheen pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent opacity-0" />
          </div>
        </div>
      </div>
    </div>
  )
}

const Count = ({ to }: { to: number }) => <span className="iw-count" data-to={to}>{to}</span>
const Label = ({ children }: { children: ReactNode }) => <p className="text-xs font-semibold opacity-75">{children}</p>
const Big = ({ children }: { children: ReactNode }) => <p className="num text-4xl font-semibold leading-none tracking-tighter lg:text-6xl">{children}</p>

export default function Intro({ still, onDone }: { still: boolean; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const done = useRef(onDone)
  done.current = onDone
  const tl = useRef<gsap.core.Timeline>(null)

  const biz = byId('1002')
  const a = assess(biz)
  const cash = liquidity(biz.cash, biz.financials).map(p => p.balance)
  const lo = Math.min(...cash, 0), hi = Math.max(...cash, 1)
  const spark = cash.map((v, i) => `${i ? 'L' : 'M'}${(i / (cash.length - 1)) * 100} ${30 - ((v - lo) / (hi - lo)) * 28}`).join(' ')
  const verified = Math.round(biz.verification * 100)
  const { revenue, receivables } = biz.financials
  const flags = biz.anomalies
  const invoices = evidenceFor(biz).filter(r => r.kind === 'Invoice')
  const feed = [...invoices.filter(r => r.status === 'Verified').slice(0, 2), ...invoices.filter(r => r.status !== 'Verified').slice(0, 1)]
  const paid = invoices.find(r => r.status === 'Verified')!

  useLayoutEffect(() => {
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    gsap.ticker.lagSmoothing(0)
    const ctx = gsap.context(self => {
      const q = self.selector!
      const num = q('.i-num')[0] as HTMLElement
      const msg = q('.i-msg')[0] as HTMLElement
      const state = { v: 0 }
      const t = gsap.timeline({ paused: true, onComplete: () => done.current() })
      tl.current = t

      t.to(state, { v: 100, duration: COUNT_END, ease: 'sine.inOut', onUpdate: () => { num.textContent = String(Math.round(state.v)) } }, 0)
      t.fromTo('.i-progress', { strokeDashoffset: 1 }, { strokeDashoffset: 0, autoRound: false, duration: COUNT_END, ease: 'sine.inOut' }, 0)
      MESSAGES.forEach(([at, text]) => t.call(() => { msg.textContent = text }, undefined, at + 0.01))

      if (!still) {
        t.from('.i-logo', { scale: 1.25, duration: 5, ease: 'power2.out' }, 0)
        const nodes = q('.i-node'), lines = q('.i-link'), head = q('.i-head')[0]
        nodes.forEach((n: Element, i: number) => t.fromTo(n, { scale: 0, opacity: 0, transformOrigin: 'center' }, { scale: 0.6, opacity: 0.35, duration: 0.5, ease: 'back.out(3)' }, 0.25 + i * 0.1))
        const light = (i: number, at: number) => t.to(nodes[i], { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(4)' }, at)
        light(0, 1.1)
        gsap.set(lines, { opacity: 0 })
        LINKS.forEach(([from, to, at, duration, dot], i) => {
          t.set(lines[i], { opacity: 1 }, at)
          t.fromTo(lines[i], { strokeDashoffset: 1 }, { strokeDashoffset: 0, autoRound: false, duration, ease: 'sine.inOut' }, at)
          t.fromTo(head, { attr: { cx: from[0], cy: from[1] } }, { attr: { cx: to[0], cy: to[1] }, duration, ease: 'sine.inOut', immediateRender: false }, at)
          if (dot !== null) light(dot, at + duration - 0.05)
        })
        t.set(head, { opacity: 1 }, 1.35).to(head, { opacity: 0, duration: 0.25 }, 4.65)
        t.fromTo('.i-guide', { opacity: 0 }, { opacity: 1, duration: 0.2 }, 3.85).to('.i-guide', { opacity: 0, duration: 0.4 }, 4.7)
        t.fromTo('.i-mark', { scale: 1 }, { scale: 1.12, duration: 0.22, ease: 'power2.out', yoyo: true, repeat: 1, svgOrigin: '31 32', immediateRender: false }, 4.65)
        t.fromTo('.i-ring', { scale: 0.7, opacity: 0.9, svgOrigin: '31 32' }, { scale: 2.1, opacity: 0, duration: 1.3, stagger: 0.18, ease: 'power3.out', immediateRender: false }, 4.6)
        t.fromTo('.i-halo', { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1.25, duration: 0.45, ease: 'power2.out' }, 4.55).to('.i-halo', { opacity: 0.55, scale: 1, duration: 1.4, ease: 'sine.out' }, 5)
        t.from('.i-orbit', { opacity: 0, scale: 0.6, svgOrigin: '31 32', duration: 1.6, ease: 'power3.out' }, 0.4)
        t.fromTo('.i-spin', { rotate: 0, svgOrigin: '31 32' }, { rotate: 200, duration: TOTAL, ease: 'none' }, 0)
        t.from('.i-letter', { y: 10, opacity: 0, filter: 'blur(10px)', duration: 0.9, stagger: 0.07, ease: 'expo.out' }, 4.8)
        t.fromTo('.i-word', { letterSpacing: '0.6em' }, { letterSpacing: '0.3em', duration: 1.8, ease: 'expo.out' }, 4.8)

        t.from('.iw-l', { x: -340, y: 60, rotate: -25, scale: 0.7, opacity: 0, duration: 1.2, stagger: 0.45, ease: 'back.out(1.3)' }, 0.6)
        t.from('.iw-r', { x: 340, y: 60, rotate: 25, scale: 0.7, opacity: 0, duration: 1.2, stagger: 0.45, ease: 'back.out(1.3)' }, 0.85)
        q('.iw-float').forEach((el: Element, i: number) => t.fromTo(el, { y: i % 2 ? -5 : 5 }, { y: i % 2 ? 5 : -5, duration: TOTAL / 3, ease: 'sine.inOut', yoyo: true, repeat: 2 }, 0))
        t.fromTo('.iw-sheen', { xPercent: 0, opacity: 1 }, { xPercent: 500, opacity: 1, duration: 1.1, stagger: 0.12, ease: 'power2.inOut' }, 4.7)
        t.from('.iw-fill', { scaleX: 0, transformOrigin: 'left', duration: 2.2, stagger: 0.25, ease: 'power3.out' }, 1.4)
        t.from('.iw-cell', { scale: 0, opacity: 0, transformOrigin: 'center', duration: 0.4, stagger: 0.07, ease: 'back.out(3)' }, 1.4)
        t.from('.iw-seg', { scaleY: 0, opacity: 0, transformOrigin: 'bottom', duration: 0.5, stagger: 0.1, ease: 'back.out(2.5)' }, 1.6)
        t.from('.iw-stamp', { scale: 3, rotate: 20, opacity: 0, duration: 0.45, ease: 'power4.in' }, 4.15)
        t.fromTo('.iw-money', { strokeDashoffset: 0 }, { strokeDashoffset: -110, duration: TOTAL, ease: 'none' }, 0)
        t.fromTo('.i-spark', { strokeDashoffset: 1 }, { strokeDashoffset: 0, autoRound: false, duration: 2.6, ease: 'power1.inOut' }, 1.8)
        t.from('.i-area', { opacity: 0, duration: 1.2 }, 3.4)
        t.from('.iw-row', { x: 14, opacity: 0, duration: 0.6, stagger: 0.3, ease: 'power3.out' }, 2.6)
        q('.iw-count').forEach((el: Element) => {
          const c = { v: 0 }, to = Number((el as HTMLElement).dataset.to)
          el.textContent = '0'
          t.to(c, { v: to, duration: 2.8, ease: 'power3.out', onUpdate: () => { el.textContent = String(Math.round(c.v)) } }, 1.2)
        })
        t.to('.iw-l', { x: -140, opacity: 0, duration: EXIT, ease: 'power2.in' }, TOTAL - EXIT)
        t.to('.iw-r', { x: 140, opacity: 0, duration: EXIT, ease: 'power2.in' }, TOTAL - EXIT)
        t.to('.i-core', { scale: 1.08, duration: EXIT, ease: 'power2.in' }, TOTAL - EXIT)
      }
      t.to(root.current, { opacity: 0, duration: EXIT, ease: 'power2.inOut' }, TOTAL - EXIT)
    }, root)

    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => tl.current!.play()) })
    return () => { cancelAnimationFrame(raf); ctx.revert(); gsap.ticker.lagSmoothing(500, 33); document.body.style.overflow = overflow }
  }, [still])

  const column = 'pointer-events-none absolute inset-y-0 flex w-[43vw] flex-col justify-center gap-4 max-md:top-5 max-md:bottom-auto md:w-52 lg:w-64'
  return (
    <div ref={root} className="grid-bg fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-ink px-6 max-md:justify-end max-md:pb-20" role="dialog" aria-modal="true" aria-label="Credence is loading">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(60% 55% at 50% 42%, transparent, var(--color-ink) 100%)' }} />
      <div aria-hidden="true" className={`${column} left-3 lg:left-10`}>
        <Widget side="l" i={0} skin="mint">
          <Label>Evidence verified</Label>
          <Big><Count to={verified} />%</Big>
          <div className="mt-3 grid grid-cols-[repeat(13,1fr)] gap-[3px]">
            {Array.from({ length: 26 }, (_, k) => <span key={k} className={`iw-cell aspect-square rounded-[3px] ${k < Math.round(biz.verification * 26) ? 'bg-ink' : 'bg-ink/20'}`} />)}
          </div>
        </Widget>
        <Widget side="l" i={1} skin="paper">
          <div className="flex items-center justify-between"><Label>Invoice {paid.id.replace('INV-', '#')}</Label><FileText size={15} /></div>
          <p className="num mt-1 text-3xl font-semibold tracking-tight">{inr(paid.amount)}</p>
          <p className="text-xs opacity-70">{paid.counterparty}</p>
          <div className="mt-2 space-y-1 border-t border-dashed border-ink/25 pt-2">{[80, 55].map(w => <div key={w} className="iw-fill h-1.5 rounded-full bg-ink/15" style={{ width: `${w}%` }} />)}</div>
          <span className="iw-stamp absolute bottom-3 right-3 inline-flex -rotate-12 items-center gap-1 rounded-lg border-2 border-[#127a4a] px-2 py-0.5 text-xs font-bold tracking-widest text-[#127a4a]"><Check size={13} strokeWidth={3.5} />VERIFIED</span>
        </Widget>
        <Widget side="l" i={2} skin="blue">
          <div className="flex items-start justify-between"><Label>Cash, next 12 months</Label><ArrowUpRight size={16} /></div>
          <p className="num text-3xl font-semibold tracking-tight">{inr(biz.cash)} <span className="text-xs font-normal opacity-70">today</span></p>
          <svg viewBox="0 -2 100 36" preserveAspectRatio="none" className="mt-1 h-14 w-full">
            <defs><linearGradient id="i-fade" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#8fd8ff" stopOpacity=".6" /><stop offset="1" stopColor="#8fd8ff" stopOpacity="0" /></linearGradient></defs>
            <path className="i-area" d={`${spark} L100 34 L0 34Z`} fill="url(#i-fade)" />
            <path className="i-spark" d={spark} pathLength={1} strokeDasharray="1" fill="none" stroke="#b9e6ff" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </Widget>
      </div>
      <div aria-hidden="true" className={`${column} right-3 lg:right-10`}>
        <Widget side="r" i={0} skin="sun">
          <Label>Trust score</Label>
          <Big><Count to={a.score} /></Big>
          <div className="mt-3 flex h-7 items-end gap-[3px]">
            {Array.from({ length: 20 }, (_, k) => <span key={k} className={`iw-seg flex-1 rounded-full ${k < Math.round(a.score / 50) ? 'bg-ink' : 'bg-ink/20'}`} style={{ height: `${35 + k * 3.4}%` }} />)}
          </div>
          <p className="mt-2 truncate text-xs font-medium opacity-75">{biz.name}</p>
        </Widget>
        <Widget side="r" i={1} skin="glass">
          <Label>Live ledger check</Label>
          {feed.map(r => {
            const ok = r.status === 'Verified'
            return (
              <div key={r.id} className="iw-row mt-2 flex items-center gap-2 text-xs">
                <span className={`grid size-6 shrink-0 place-items-center rounded-full ${ok ? 'bg-verify text-ink' : 'bg-watch text-ink'}`}>{ok ? <Check size={13} strokeWidth={3} /> : <AlertTriangle size={12} strokeWidth={2.5} />}</span>
                <span className="min-w-0 flex-1 truncate">{r.counterparty}</span>
                <span className="num font-semibold">{inr(r.amount)}</span>
              </div>
            )
          })}
        </Widget>
        <Widget side="r" i={2} skin="coral">
          <div className="flex items-center gap-3">
            <Big><Count to={flags} /></Big>
            <p className="text-xs font-semibold leading-tight">money loops<br />flagged for review</p>
          </div>
          <svg viewBox="0 0 200 70" className="mt-2 w-full" fill="none" stroke="currentColor">
            <path d="M25 52 100 14l75 38Z" strokeOpacity=".3" strokeWidth="2" />
            <path className="iw-money" d="M25 52 100 14l75 38Z" strokeWidth="5" strokeLinecap="round" strokeDasharray="1 21" />
            {[[25, 52], [100, 14], [175, 52]].map(([x, y]) => <g key={x}><circle cx={x} cy={y} r="11" fill="#1f0803" stroke="none" /><circle cx={x} cy={y} r="4" fill="#ff9479" stroke="none" /></g>)}
          </svg>
        </Widget>
      </div>

      <div className="i-core relative flex flex-col items-center">
        <div className="i-logo relative aspect-square w-[min(68vw,42svh,340px)]">
          <div className="i-halo absolute inset-[12%] rounded-full opacity-50" style={{ background: 'radial-gradient(closest-side, color-mix(in srgb, var(--color-verify) 34%, transparent), transparent)' }} />
          <svg viewBox="-19 -18 100 100" fill="none" aria-hidden="true" className="relative h-full w-full overflow-visible">
            <g className="i-orbit">
              <circle cx="31" cy="32" r="46" stroke="var(--color-line)" strokeWidth="0.5" />
              <circle className="i-progress" cx="31" cy="32" r="46" pathLength={1} strokeDasharray="1" transform="rotate(-90 31 32)" stroke="var(--color-verify)" strokeWidth="1.1" strokeLinecap="round" />
              <g className="i-spin">
                <circle cx="31" cy="32" r="41" stroke="var(--color-signal)" strokeOpacity=".45" strokeWidth="0.4" strokeDasharray="0.6 4.4" />
                <circle cx="72" cy="32" r="1.3" fill="var(--color-signal)" />
                <circle cx="-10" cy="32" r="0.9" fill="var(--color-verify)" />
              </g>
            </g>
            {[0, 1].map(k => <circle key={k} className="i-ring" cx="31" cy="32" r="28" stroke="var(--color-verify)" strokeWidth="0.5" opacity="0" />)}
            <g className="i-mark" style={{ filter: 'drop-shadow(0 0 5px rgb(117 214 161 / .35))' }}>
              {LINKS.map(([from, to], i) => <path key={i} className="i-link" d={`M${from} L${to}`} pathLength={1} strokeDasharray="1" stroke={i > 4 ? 'var(--color-verify)' : 'var(--color-bone)'} strokeWidth={i > 4 ? 3.4 : 3} strokeLinecap="round" />)}
              <circle className="i-guide" cx="23" cy="32" r="2.6" fill="var(--color-verify)" opacity="0" />
              {NODES.map(([cx, cy], i) => <circle key={i} className="i-node" cx={cx} cy={cy} r="4.5" fill={i === 6 ? 'var(--color-verify)' : 'var(--color-bone)'} />)}
              <circle className="i-head" cx="50" cy="20" r="2.4" fill="#fff" opacity="0" style={{ filter: 'drop-shadow(0 0 4px var(--color-verify))' }} />
            </g>
          </svg>
        </div>
        <p className="i-word mt-4 flex pl-[0.3em] font-display text-3xl tracking-[0.3em] sm:text-4xl" aria-label="Credence">{'CREDENCE'.split('').map((c, i) => <span key={i} aria-hidden="true" className="i-letter inline-block">{c}</span>)}</p>
        <p className="num mt-3 text-5xl sm:text-6xl"><span className="i-num">0</span><span className="text-2xl text-mute">%</span></p>
        <p className="i-msg mt-2 h-4 text-center text-xs tracking-[0.2em] text-mute" role="status">{MESSAGES[0][1]}</p>
      </div>
      <button className="absolute bottom-2 right-4 min-h-10 text-xs text-mute hover:text-bone" onClick={() => done.current()}>Skip intro</button>
    </div>
  )
}
