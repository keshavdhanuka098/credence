import { motion } from 'framer-motion'

const NODES: [number, number][] = [[50, 20], [32, 9], [12, 20], [12, 44], [32, 55], [50, 44]]

export function Mark({ size = 28, mono = false, animate = false, delay = 0 }: {
  size?: number; mono?: boolean; animate?: boolean; delay?: number
}) {
  const ink = mono ? 'currentColor' : 'var(--color-bone)'
  const verify = mono ? 'currentColor' : 'var(--color-verify)'
  const draw = (d: number, dur: number) =>
    animate ? { initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { delay: delay + d, duration: dur } } : {}
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <motion.path d="M50 20 32 9 12 20v24l20 11 18-11" stroke={ink} strokeWidth="3" strokeLinejoin="round" {...draw(0.2, 2.6)} />
      <motion.path d="m23 32 8 8 19-20" stroke={verify} strokeWidth="3" {...draw(2.8, 1.2)} />
      {[...NODES, [31, 40] as [number, number]].map(([cx, cy], i) => (
        <motion.circle key={i} cx={cx} cy={cy} r="4.5" fill={i === 6 ? verify : ink}
          {...(animate ? { initial: { opacity: 0, scale: 0 }, animate: { opacity: 1, scale: 1 }, transition: { delay: delay + i * 0.35 } } : {})} />
      ))}
    </svg>
  )
}

export function Logo({ size = 28, mono = false }: { size?: number; mono?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5" aria-label="Credence">
      <Mark size={size} mono={mono} />
      <span className="font-display tracking-[0.18em] max-[420px]:hidden" style={{ fontSize: size * 0.62 }}>CREDENCE</span>
    </span>
  )
}
