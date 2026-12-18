import { useId } from 'react'
import type { Frame, Graph, Row } from './trace'

function Blocks({ row }: { row: Row }) {
  return <div className="ac-row">
    <span className="ac-row-title">{row.label}</span>
    <div className={'ac-cells' + (row.indexes ? ' ac-index' : '') + (row.pointers ? ' ac-pointers' : '')}>
      {!row.cells.length && <span className="ac-vacant">空</span>}
      {row.cells.map((value, i) => {
        const active = row.active?.includes(i)
        const focus = row.focus?.includes(i)
        const included = row.range && i >= row.range[0] && i <= row.range[1]
        const state = active ? 'active' : focus ? 'focus' : included ? 'included' : ''
        const pointers = row.pointers?.filter(([at]) => at === i).map(([, name]) => name)
        return <span key={i} className={'ac-cell ' + state} style={{ minWidth: String(value).length > 4 ? '6ch' : '' }}>
          {row.indexes && <small>{i}</small>}
          {value}
          {!!pointers?.length && <b>{pointers.join('·')}</b>}
        </span>
      })}
    </div>
  </div>
}

function Network({ graph }: { graph: Graph }) {
  const name = 'ac-arrow-' + useId().replaceAll(':', '')
  const { nodes, edges, height, directed, focus } = graph
  return <svg className="ac-graph" viewBox={'0 0 420 ' + height} role="img" aria-label="节点关系与当前访问路径">
    <defs>
      <marker id={name} markerWidth="6" markerHeight="6" refX="5.2" refY="3" orient="auto">
        <path d="M0 0L6 3L0 6Z" fill="var(--muted)" />
      </marker>
    </defs>
    {edges.map(([from, to]) => {
      const a = nodes[from], b = nodes[to]
      const dir = Math.sign(b.x - a.x)
      const emphasis = focus?.includes(from) && focus.includes(to)
      return <line key={from + '-' + to}
        x1={a.x + (directed ? dir * 20 : 0)} y1={a.y}
        x2={b.x - (directed ? dir * 21 : 0)} y2={b.y}
        stroke={emphasis ? 'var(--accent)' : 'var(--muted)'}
        strokeWidth={emphasis ? 2.5 : 1.7} strokeOpacity={directed || emphasis ? 1 : 0.55}
        markerEnd={directed ? 'url(#' + name + ')' : undefined}
      />
    })}
    {nodes.map((node, i) => (
      <g key={i} className={'ac-node ' + (node.state ?? '')}
        style={{ transform: 'translate(' + node.x + 'px, ' + node.y + 'px)' }}>
        <circle r={19} />
        <text dy=".35em" fontSize={String(node.label).length > 3 ? 12 : 15}>{node.label}</text>
        {node.pointer && <text y={-29} fontSize={13}>{node.pointer}</text>}
      </g>
    ))}
    {!nodes.length && <text className="ac-svg-label" x="210" y={height / 2}>等待插入</text>}
  </svg>
}

function Reservoir({ bars }: { bars: NonNullable<Frame['bars']> }) {
  const { heights, left, right } = bars
  const x = (i: number) => 24 + i * 372 / (heights.length - 1)
  const scale = 132 / Math.max(1, ...heights)
  const h = Math.min(heights[left], heights[right]) * scale
  return <svg className="ac-graph" viewBox="0 0 420 156" role="img" aria-label="以两根竖线较低高度为水位形成的容器">
    <path d="M12 144H408" stroke="var(--line)" strokeWidth="2"/>
    <rect x={x(left)} y={144 - h} width={x(right) - x(left)} height={h} fill="var(--blue)" opacity=".24" />
    <line x1={x(left)} x2={x(right)} y1={144 - h} y2={144 - h} stroke="var(--blue)" strokeDasharray="5 3" />
    {heights.map((v, i) => (
      <rect key={i} x={x(i) - 4} width={8} height={v * scale} y={144 - v * scale} rx={3}
        fill={i === left || i === right ? 'var(--accent)' : 'var(--muted)'}
        opacity={i < left || i > right ? .3 : 1} />
    ))}
  </svg>
}

function Intervals({ data }: { data: NonNullable<Frame['intervals']> }) {
  const { source, merged, at } = data
  const max = Math.max(...source.flat(), 1)
  function segment([l, r]: number[], i: number, result: boolean) {
    const x = (v: number) => v * 310 / max + 94
    const y = 16 + (i + (result ? source.length + 0.5 : 0)) * 22
    const color = result ? 'var(--green)' : i === at ? 'var(--accent)' : 'var(--blue)'
    return <g key={Number(result) + '-' + i} opacity={!result && at >= 0 && i > at ? .5 : 1}>
      <text x={38} y={y + 4} className="ac-svg-label">[{l}, {r}]</text>
      <line x1={x(l)} x2={x(r)} y1={y} y2={y} stroke={color} strokeWidth={7} strokeLinecap="round"/>
      <circle cx={x(l)} cy={y} r={5} fill={color}/>
      <circle cx={x(r)} cy={y} r={5} fill={color}/>
    </g>
  }
  const split = source.length * 22 + 8
  return <svg className="ac-graph" viewBox={'0 0 420 ' + (source.length * 44 + 20)} role="img" aria-label="排序后的区间与下方绿色的合并结果">
    {source.map((pair, i) => segment(pair, i, false))}
    <line x1="8" y1={split} x2="412" y2={split} stroke="var(--muted)" strokeDasharray="4 5" opacity=".5"/>
    {merged.map((pair, i) => segment(pair, i, true))}
  </svg>
}

export default function Visualize({ frame }: { frame: Frame }) {
  return <div className="ac-stage">
    <div className="ac-counters">
      {Object.entries(frame.stats).map(([label, value]) => (
        <span key={label}>{label}<b>{value}</b></span>
      ))}
    </div>
    <div className="ac-diagram">
      {frame.graph && <Network graph={frame.graph} />}
      {frame.bars && <Reservoir bars={frame.bars} />}
      {frame.intervals && <Intervals data={frame.intervals} />}
      {frame.rows.map(row => <Blocks key={row.label} row={row} />)}
    </div>
  </div>
}
