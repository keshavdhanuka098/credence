import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import * as THREE from 'three'

export interface SceneProps {
  progress?: MutableRefObject<number>
  reduced?: boolean
  dense?: boolean
  emblem?: boolean
  aside?: boolean
}

function build(count: number) {
  let s = 11
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const nodes = Array.from({ length: count }, () => {
    const th = r() * Math.PI * 2, ph = Math.acos(2 * r() - 1), rad = 3 + Math.pow(r(), 0.7) * 6
    return new THREE.Vector3(rad * Math.sin(ph) * Math.cos(th) * 1.35, rad * Math.cos(ph) * 0.65, rad * Math.sin(ph) * Math.sin(th) * 0.7)
  })
  const edges: [number, number][] = []
  nodes.forEach((n, i) => {
    nodes.map((m, j) => [n.distanceToSquared(m), j] as const).filter(([, j]) => j > i).sort((a, b) => a[0] - b[0])
      .slice(0, 2).forEach(([d, j]) => { if (d < 7) edges.push([i, j]) })
  })
  return { nodes, edges, seeds: nodes.map(() => r() * 100) }
}

function Network({ count, progress, reduced }: { count: number; progress?: MutableRefObject<number>; reduced?: boolean }) {
  const { nodes, edges, seeds } = useMemo(() => build(count), [count])
  const mesh = useRef<THREE.InstancedMesh>(null)
  const lineGeo = useRef<THREE.BufferGeometry>(null)
  const pulseGeo = useRef<THREE.BufferGeometry>(null)
  const linePos = useMemo(() => new Float32Array(edges.length * 6), [edges])
  const pulses = Math.min(90, edges.length)
  const pulsePos = useMemo(() => new Float32Array(pulses * 3), [pulses])
  const live = useMemo(() => nodes.map(n => n.clone()), [nodes])
  const dummy = useMemo(() => new THREE.Object3D(), [])

  useLayoutEffect(() => {
    const c = new THREE.Color()
    nodes.forEach((_, i) => mesh.current!.setColorAt(i, c.set(i % 11 === 0 ? '#75d6a1' : i % 7 === 0 ? '#8aa9bd' : '#9aa7bb')))
    if (mesh.current!.instanceColor) mesh.current!.instanceColor.needsUpdate = true
  }, [nodes])

  useFrame(({ clock }) => {
    const t = reduced ? 0 : clock.elapsedTime
    const p = progress ? progress.current : 1
    const form = 1 - Math.pow(1 - Math.min(1, p * 1.6), 3)
    nodes.forEach((n, i) => {
      const v = live[i].copy(n).multiplyScalar(1 + (1 - form) * 0.8)
      v.y += Math.sin(t * 0.4 + seeds[i]) * 0.12
      v.x += Math.cos(t * 0.3 + seeds[i]) * 0.1
      dummy.position.copy(v)
      dummy.scale.setScalar(Math.max(0.001, Math.min(1, p * 4 - (seeds[i] % 1))) * (i % 11 === 0 ? 1.8 : 1))
      dummy.updateMatrix()
      mesh.current!.setMatrixAt(i, dummy.matrix)
    })
    mesh.current!.instanceMatrix.needsUpdate = true
    edges.forEach(([a, b], i) => { live[a].toArray(linePos, i * 6); live[b].toArray(linePos, i * 6 + 3) })
    const lg = lineGeo.current!
    lg.attributes.position.needsUpdate = true
    lg.setDrawRange(0, Math.floor(edges.length * Math.max(0, Math.min(1, p * 2 - 0.4))) * 2)
    for (let i = 0; i < pulses; i++) {
      const [a, b] = edges[(i * 7) % edges.length]
      dummy.position.lerpVectors(live[a], live[b], (t * (0.15 + (i % 5) * 0.04) + i * 0.13) % 1).toArray(pulsePos, i * 3)
    }
    pulseGeo.current!.attributes.position.needsUpdate = true
    pulseGeo.current!.setDrawRange(0, p > 0.3 ? pulses : 0)
  })

  return (
    <>
      <instancedMesh ref={mesh} args={[undefined, undefined, nodes.length]} frustumCulled={false}>
        <octahedronGeometry args={[0.055, 0]} />
        <meshBasicMaterial />
      </instancedMesh>
      <lineSegments frustumCulled={false}>
        <bufferGeometry ref={lineGeo}><bufferAttribute attach="attributes-position" args={[linePos, 3]} /></bufferGeometry>
        <lineBasicMaterial color="#5a7196" transparent opacity={0.24} />
      </lineSegments>
      <points frustumCulled={false}>
        <bufferGeometry ref={pulseGeo}><bufferAttribute attach="attributes-position" args={[pulsePos, 3]} /></bufferGeometry>
        <pointsMaterial color="#6fe3bd" size={0.07} transparent opacity={0.9} />
      </points>
    </>
  )
}

const P = (x: number, y: number) => new THREE.Vector3((x - 32) / 17, (32 - y) / 17, 0)
const SHIELD = [P(50, 20), P(32, 9), P(12, 20), P(12, 44), P(32, 55), P(50, 44)]
const CHECK = [P(23, 32), P(31, 40), P(50, 20)]

function Emblem({ progress, reduced, aside }: { progress?: MutableRefObject<number>; reduced?: boolean; aside?: boolean }) {
  const { width, height } = useThree(s => s.viewport)
  const narrow = width < height
  const position: [number, number, number] = !aside ? [0, narrow ? 0.8 : 0.4, 0] : narrow ? [0, height * 0.25, 0] : [width * 0.27, height * 0.08, 0]
  const g = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const p = progress ? progress.current : 1
    const t = reduced ? 0 : clock.elapsedTime
    g.current!.rotation.y = Math.sin(t * 0.35) * 0.35
    g.current!.scale.setScalar(Math.max(0.001, Math.min(1, p * 1.5)))
    ring.current!.rotation.z = t * 0.12
    ring.current!.visible = p > 0.5
    ring.current!.scale.setScalar(p > 0.75 && p < 1 ? 1 + (p - 0.75) * 6 : 1)
  })
  return (
    <group ref={g} position={position}>
      {[-0.16, 0.16].map(z => <Line key={z} points={SHIELD.map(v => v.clone().setZ(z))} color="#e8e6df" lineWidth={z > 0 ? 2.5 : 1} transparent opacity={z > 0 ? 1 : 0.35} />)}
      <Line points={CHECK.map(v => v.clone().setZ(0.16))} color="#75d6a1" lineWidth={3} />
      {[...SHIELD, P(31, 40)].map((v, i) => (
        <mesh key={i} position={[v.x, v.y, 0.16]}>
          <icosahedronGeometry args={[0.11, 1]} />
          <meshStandardMaterial color={i === 6 ? '#75d6a1' : '#e8e6df'} emissive={i === 6 ? '#135c44' : '#3a3a36'} roughness={0.35} />
        </mesh>
      ))}
      <group ref={ring}>
        <mesh><torusGeometry args={[2.05, 0.006, 6, 96]} /><meshBasicMaterial color="#8aa9bd" transparent opacity={0.5} /></mesh>
        <mesh><torusGeometry args={[2.35, 0.004, 6, 96, Math.PI * 1.4]} /><meshBasicMaterial color="#75d6a1" transparent opacity={0.45} /></mesh>
      </group>
    </group>
  )
}

function Rig({ reduced }: { reduced?: boolean }) {
  const mouse = useRef({ x: 0, y: 0 })
  const { camera, size } = useThree()
  useEffect(() => {
    const on = (e: PointerEvent) => { mouse.current = { x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 } }
    addEventListener('pointermove', on)
    return () => removeEventListener('pointermove', on)
  }, [])
  useFrame(() => {
    const z = size.width < size.height ? 15 : 10.5
    const m = reduced ? { x: 0, y: 0 } : mouse.current
    camera.position.x += (m.x * 1.6 - camera.position.x) * 0.03
    camera.position.y += (-m.y * 1.1 - camera.position.y) * 0.03
    camera.position.z += (z - camera.position.z) * 0.05
    camera.lookAt(0, 0, 0)
  })
  return null
}

export default function TrustScene({ progress, reduced, dense = true, emblem = true, aside }: SceneProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting))
    io.observe(wrap.current!)
    return () => io.disconnect()
  }, [])
  const small = typeof window !== 'undefined' && innerWidth < 700
  return (
    <div ref={wrap} className="absolute inset-0" aria-hidden="true">
      {}
      <Canvas camera={{ position: [0, 0, 11], fov: 45 }} dpr={[1, 1.6]} frameloop={visible ? 'always' : 'never'} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}>
        <ambientLight intensity={0.8} />
        <pointLight position={[4, 4, 6]} intensity={40} color="#cfe0ff" />
        <Network count={!dense || small ? 180 : 380} progress={progress} reduced={reduced} />
        {emblem && <Emblem progress={progress} reduced={reduced} aside={aside} />}
        <Rig reduced={reduced} />
      </Canvas>
    </div>
  )
}
