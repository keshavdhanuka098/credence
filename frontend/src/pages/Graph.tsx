import { Background, Controls, Handle, MarkerType, Position, ReactFlow, ReactFlowProvider, useReactFlow, type Edge, type Node, type NodeProps } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { entities, links } from '../data/demo'
import { useSettings } from '../lib/settings'
import { inr } from '../lib/format'
import { PageHead, Panel } from '../components/ui'
import type { GraphEntity } from '../types'

type EntityNode = Node<{ entity: GraphEntity; dim: boolean; active: boolean }, 'entity'>

function EntityView({ data }: NodeProps<EntityNode>) {
  const { entity: e, dim, active } = data
  const border = e.suspicious ? 'border-risk' : e.role === 'Business' ? 'border-bone' : e.role === 'Supplier' ? 'border-signal' : 'border-verify'
  return (
    <div className={`w-36 border bg-panel px-3 py-2 text-left transition-opacity ${border} ${dim ? 'opacity-20' : ''} ${active ? 'ring-2 ring-signal' : ''}`} title={`${e.name}: ${e.role}${e.suspicious ? ', flagged' : ''}`}>
      {(['Left', 'Right'] as const).flatMap(side => (['source', 'target'] as const).map(type => <Handle key={side + type} id={`${type}-${side}`} type={type} position={Position[side]} />))}
      <div className="text-xs leading-tight text-bone">{e.name}</div>
      <div className={`mt-0.5 text-xs ${e.suspicious ? 'text-risk' : 'text-mute'}`}>{e.suspicious ? `Flagged ${e.role.toLowerCase()}` : e.role}</div>
    </div>
  )
}
const nodeTypes = { entity: EntityView }

function Explorer() {
  const [params] = useSearchParams()
  const [selected, setSelected] = useState<string | null>(params.get('node'))
  const [hover, setHover] = useState<string | null>(null)
  const [onlyFlags, setOnlyFlags] = useState(params.get('flags') === '1')
  const [q, setQ] = useState('')
  const flow = useReactFlow()
  const { reduced } = useSettings()
  const focus = hover ?? selected
  const flagged = new Set(links.filter(l => l.flag).flatMap(l => [l.from, l.to]))
  const near = focus ? new Set([focus, ...links.filter(l => l.from === focus || l.to === focus).flatMap(l => [l.from, l.to])]) : null

  const nodes: EntityNode[] = entities.map(e => ({ id: e.id, type: 'entity', position: { x: e.x, y: e.y }, width: 144, height: 48, data: { entity: e, dim: onlyFlags ? !flagged.has(e.id) : !!near && !near.has(e.id), active: e.id === selected } }))
  const edges: Edge[] = links.map(l => {
    const on = onlyFlags ? !!l.flag : !focus || l.from === focus || l.to === focus
    const color = l.flag ? '#e8735c' : focus && on ? '#e8e6df' : '#4a5d7d'
    const rightward = entities.find(e => e.id === l.to)!.x > entities.find(e => e.id === l.from)!.x
    return { id: l.id, source: l.from, target: l.to, sourceHandle: `source-${rightward ? 'Right' : 'Left'}`, targetHandle: `target-${rightward ? 'Left' : 'Right'}`, animated: !reduced && on && (!!l.flag || !!focus), markerEnd: { type: MarkerType.ArrowClosed, color },
      style: { stroke: color, strokeWidth: 1 + Math.min(3, l.volume / 3e6), opacity: on ? 1 : 0.1 } }
  })

  const go = (id: string) => {
    const e = entities.find(x => x.id === id)!
    setSelected(id); setOnlyFlags(false)
    flow.setCenter(e.x + 72, e.y + 24, { zoom: 1.2, duration: reduced ? 0 : 500 })
  }
  useEffect(() => { const n = params.get('node'); if (n) { setSelected(n) } }, [params])

  const matches = q ? entities.filter(e => e.name.toLowerCase().includes(q.toLowerCase())) : []
  const sel = entities.find(e => e.id === (selected ?? ''))
  const hov = entities.find(e => e.id === hover)
  const rel = sel ? links.filter(l => l.from === sel.id || l.to === sel.id) : []
  const name = (id: string) => entities.find(e => e.id === id)!.name

  return (
    <>
      <PageHead title="Transaction graph" sub="Arrows follow the money over the last 90 days. Drag to pan, scroll or pinch to zoom.">
        <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={onlyFlags} onChange={e => setOnlyFlags(e.target.checked)} />Highlight suspicious path</label>
      </PageHead>
      <div className="grid items-start gap-4 xl:grid-cols-[1fr_20rem]">
        <div className="relative h-[65vh] min-h-96 border border-line bg-ink">
          <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView minZoom={0.25} maxZoom={2} nodesDraggable={false} nodesConnectable={false}
            onNodeClick={(_, n) => setSelected(n.id)} onPaneClick={() => setSelected(null)} onNodeMouseEnter={(_, n) => setHover(n.id)} onNodeMouseLeave={() => setHover(null)}>
            <Background color="#233045" gap={32} />
            <Controls showInteractive={false} />
          </ReactFlow>
          {hov && <div className="pointer-events-none absolute right-3 top-3 border border-line bg-panel px-3 py-2 text-xs"><p>{hov.name}</p><p className="num text-mute">{links.filter(l => l.from === hov.id || l.to === hov.id).length} relationships</p></div>}
        </div>
        <div className="space-y-4">
          <div className="relative">
            <input className="field w-full" aria-label="Search entities" placeholder="Search entities" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && matches[0]) { go(matches[0].id); setQ('') } }} />
            {q && <div className="absolute z-10 w-full border border-line bg-panel">{matches.map(m => <button key={m.id} className="block min-h-10 w-full px-3 text-left text-sm hover:bg-raise" onClick={() => { go(m.id); setQ('') }}>{m.name}</button>)}{!matches.length && <p className="p-3 text-sm text-mute">No entity by that name.</p>}</div>}
          </div>
          <Panel title={sel?.name ?? 'Node detail'} note={sel?.role}>
            {sel ? <>
              {sel.suspicious && <p className="mb-3 border-l-2 border-risk pl-3 text-sm">Part of a loop that returns funds to their origin. A flag is a reason to review, not proof of wrongdoing.</p>}
              <ul>{rel.map(l => <li key={l.id} className="border-b border-line py-2 text-sm last:border-0">
                <button className="text-left hover:text-signal" onClick={() => go(l.from === sel.id ? l.to : l.from)}>{l.from === sel.id ? 'Pays' : 'Paid by'} {name(l.from === sel.id ? l.to : l.from)}</button>
                <p className="num text-xs text-mute">{inr(l.volume)} in {l.count} transfers</p>{l.flag && <p className="text-xs text-risk">{l.flag}</p>}
              </li>)}</ul>
              {sel.role === 'Business' && <Link className="btn mt-3 w-full" to={`/app/credit/${sel.id}`}>Open assessment</Link>}
            </> : <p className="text-sm text-mute">Select a node to see who it pays and who pays it.</p>}
          </Panel>
        </div>
      </div>
    </>
  )
}

export default function Graph() { return <ReactFlowProvider><Explorer /></ReactFlowProvider> }
