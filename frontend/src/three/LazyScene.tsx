import { Component, Suspense, lazy, type ReactNode } from 'react'
import { Mark } from '../brand/Logo'
import type { SceneProps } from './TrustScene'

export const loadScene = () => import('./TrustScene')
const TrustScene = lazy(loadScene)

let webgl: boolean | undefined
export function hasWebGL() {
  if (webgl === undefined) {
    try { const c = document.createElement('canvas'); webgl = !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { webgl = false }
  }
  return webgl
}

function Fallback({ emblem = true }: { emblem?: boolean }) {
  return (
    <div className="absolute inset-0 grid place-items-center grid-bg" aria-hidden="true">
      {emblem && <Mark size={150} />}
    </div>
  )
}

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

export default function LazyScene(props: SceneProps) {
  const fb = <Fallback emblem={props.emblem} />
  if (!hasWebGL()) return fb
  return <Boundary fallback={fb}><Suspense fallback={null}><TrustScene {...props} /></Suspense></Boundary>
}
