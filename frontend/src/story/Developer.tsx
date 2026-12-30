import { useState } from 'react'
import { ArrowUpRight, Check, Copy, Mail, MessageCircle, UserRound } from 'lucide-react'
import photo from '../assets/developer.jpg'

const EMAIL = 'keshavdhanuka74@gmail.com'

const LINKS = [
  { label: 'Email', text: EMAIL, href: `mailto:${EMAIL}`, Icon: Mail },
  { label: 'WhatsApp', text: '+91 84209 30585', href: 'https://wa.me/918420930585', Icon: MessageCircle },
  { label: 'LinkedIn', text: 'keshov-dhanuka', href: 'https://www.linkedin.com/in/keshov-dhanuka-439844355/', Icon: UserRound },
]

const STACK = ['React', 'TypeScript', 'Tailwind CSS', 'Three.js', 'FastAPI', 'SQLite', 'scikit-learn', 'XGBoost']

export default function Developer() {
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle')

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(EMAIL)
      setCopy('copied')
    } catch {
      setCopy('failed')
    }
    setTimeout(() => setCopy('idle'), 2500)
  }

  return (
    <footer aria-labelledby="developer-name" className="relative border-t border-line bg-panel px-6 py-20">
      <div className="mx-auto grid max-w-5xl gap-12 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="text-xs uppercase tracking-widest text-signal">Developer</p>
          <div className="mt-5 flex flex-wrap items-center gap-5">
            <img src={photo} alt="Portrait of Keshov Dhanuka" width={112} height={112} loading="lazy" className="h-28 w-28 shrink-0 rounded-full border border-line object-cover" />
            <h2 id="developer-name" className="text-4xl">Keshov <em>Dhanuka</em></h2>
          </div>
          <p className="mt-6 max-w-md text-mute">Developer of Credence, a credit intelligence prototype for Indian MSMEs with a separate research benchmark for credit default models.</p>
          <h3 className="mt-8 text-sm">Built with</h3>
          <ul className="mt-3 flex flex-wrap gap-2 text-xs text-mute">
            {STACK.map(s => <li key={s} className="rounded border border-line px-2.5 py-1">{s}</li>)}
          </ul>
        </div>

        <div className="self-end">
          <h3 className="text-sm">Get in touch</h3>
          <ul className="mt-3 space-y-3 text-sm">
            {LINKS.map(({ label, text, href, Icon }) => {
              const external = href.startsWith('http')
              return (
                <li key={label}>
                  <a href={href} target={external ? '_blank' : undefined} rel={external ? 'noreferrer' : undefined} className="group flex min-h-16 items-center gap-4 rounded border border-line px-4 py-3 transition-colors hover:border-mute hover:bg-raise">
                    <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-verify" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs text-mute">{label}</span>
                      <span className="block break-all">{text}</span>
                    </span>
                    <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 text-mute group-hover:text-bone" />
                    {external && <span className="sr-only">(opens in a new tab)</span>}
                  </a>
                </li>
              )
            })}
          </ul>
          <button type="button" onClick={copyEmail} className="btn mt-4">
            {copy === 'copied' ? <Check aria-hidden="true" className="h-4 w-4" /> : <Copy aria-hidden="true" className="h-4 w-4" />}
            {copy === 'copied' ? 'Email copied' : 'Copy email'}
          </button>
          <p role="status" className="mt-2 text-xs text-mute">
            {copy === 'failed' ? 'Could not copy. Select the address above instead.' : <span className="sr-only">{copy === 'copied' ? 'Email address copied' : ''}</span>}
          </p>
        </div>
      </div>
    </footer>
  )
}
