import { Canvas, useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { entities, links } from '../data/demo'

const mid = (k: 'x' | 'y') => (Math.min(...entities.map(e => e[k])) + Math.max(...entities.map(e => e[k]))) / 2
const span = Math.max(...entities.map(e => e.x)) - Math.min(...entities.map(e => e.x))
const POS = new Map(entities.map((e, i) => [e.id, new THREE.Vector3((e.x - mid('x')) / span * 14, (mid('y') - e.y) / span * 14, Math.sin(i * 2.3) * 1.8)]))
const role = (id: string) => entities.find(e => e.id === id)!.role
const centre = (ids: string[]) => ids.reduce((v, id) => v.add(POS.get(id)!), new THREE.Vector3()).divideScalar(ids.length || 1)
const STOPS = [
  { at: new THREE.Vector3(), z: 14 },
  { at: centre(entities.filter(e => e.role === 'Customer').map(e => e.id)), z: 10 },
  { at: centre(entities.filter(e => e.role === 'Supplier').map(e => e.id)), z: 10 },
  { at: centre(links.filter(l => l.flag).map(l => l.from)), z: 8 },
]
const LABELS = new Map(entities.map(e => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 64
  const g = c.getContext('2d')!; g.font = '28px monospace'; g.textAlign = 'center'; g.fillStyle = '#93a3a6'; g.fillText(e.name, 256, 40, 500)
  return [e.id, new THREE.CanvasTexture(c)]
}))
type P = { progress: MutableRefObject<number>; phase: number; focus: string; onPick: (id: string) => void; reduced: boolean }

function Graph({ progress, phase, focus, onPick, reduced }: P) {
  const dots = useRef<(THREE.Mesh | null)[]>([])
  const look = useRef(new THREE.Vector3())
  const on = (l: typeof links[number]) => focus ? l.from === focus || l.to === focus
    : phase === 1 ? role(l.from) === 'Customer' : phase === 2 ? role(l.to) === 'Supplier' : phase === 3 ? !!l.flag : true
  useFrame(({ camera, clock, size, pointer }) => {
    const s = progress.current * 3, i = Math.min(2, Math.floor(s)), k = THREE.MathUtils.smoothstep(s - i, 0, 1)
    const at = STOPS[i].at.clone().lerp(STOPS[i + 1].at, k)
    const z = THREE.MathUtils.lerp(STOPS[i].z, STOPS[i + 1].z, k) * Math.max(1, 1.2 * size.height / size.width)
    const e = reduced ? 1 : 0.08
    look.current.lerp(at, e)
    camera.position.lerp(at.set(at.x + (reduced ? 0 : pointer.x), at.y + (reduced ? 0 : pointer.y * 0.6), z), e)
    camera.lookAt(look.current)
    links.forEach((l, n) => [0, 1, 2].forEach(j => {
      const d = dots.current[n * 3 + j]
      d?.position.lerpVectors(POS.get(l.from)!, POS.get(l.to)!, ((reduced ? 0 : clock.elapsedTime * 0.22) + j / 3 + n * 0.07) % 1)
    }))
  })
  return (
    <>
      {links.map((l, n) => {
        const color = l.flag && (phase === 3 || focus) ? '#e8735c' : role(l.to) === 'Supplier' ? '#8aa9bd' : '#75d6a1'
        return (
          <group key={l.id}>
            <Line points={[POS.get(l.from)!, POS.get(l.to)!]} color={color} lineWidth={1 + Math.min(3, l.volume / 3e6)} transparent opacity={on(l) ? 0.6 : 0.07} />
            {[0, 1, 2].map(j => <mesh key={j} visible={on(l)} ref={m => { dots.current[n * 3 + j] = m }}><sphereGeometry args={[0.06, 8, 8]} /><meshBasicMaterial color={color} /></mesh>)}
          </group>
        )
      })}
      {entities.map(e => {
        const lit = links.some(l => on(l) && (l.from === e.id || l.to === e.id))
        return (
          <mesh key={e.id} position={POS.get(e.id)!} onClick={() => onPick(e.id)}>
            <octahedronGeometry args={[e.role === 'Business' ? 0.34 : 0.22]} />
            <meshBasicMaterial color={e.suspicious && phase === 3 ? '#e8735c' : '#f0f0e8'} wireframe={e.role !== 'Business'} transparent opacity={lit ? 1 : 0.2} />
            <sprite position={[0, -0.6, 0]} scale={[2.6, 0.33, 1]} raycast={() => null}><spriteMaterial map={LABELS.get(e.id)} transparent opacity={lit ? 1 : 0} depthWrite={false} /></sprite>
          </mesh>
        )
      })}
    </>
  )
}

export default function FlowScene(p: P) {
  const wrap = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting))
    io.observe(wrap.current!)
    return () => io.disconnect()
  }, [])
  return <div ref={wrap} className="absolute inset-0" aria-hidden="true"><Canvas camera={{ position: [0, 0, 14], fov: 45 }} dpr={[1, 1.5]} frameloop={visible ? 'always' : 'never'}><Graph {...p} /></Canvas></div>
}
