import React from 'react'
import {
  Bot,
  BrainCircuit,
  CodeXml,
  ScanEye,
  Search,
  ChartNoAxesColumn,
  FileText,
  ShieldCheck,
  Workflow,
  Zap,
  NotebookText,
  Maximize2,
  Minimize2,
} from 'lucide-react'

const icons = {
  Manager: [BrainCircuit, 'purple'],
  Planning: [Workflow, 'purple'],
  Research: [Search, 'blue'],
  Coding: [CodeXml, 'mint'],
  'Data Analyst': [ChartNoAxesColumn, 'orange'],
  Vision: [ScanEye, 'pink'],
  Document: [NotebookText, 'blue'],
  Verification: [ShieldCheck, 'mint'],
  Execution: [Zap, 'orange'],
  Reporting: [FileText, 'pink'],
}
export function AgentIcon({ name, size = 17 }) {
  const [Icon, tone] = icons[name] || [Bot, 'purple']
  return (
    <span className={'glyph ' + tone}>
      <Icon size={size} />
    </span>
  )
}

const nodes = [
  ['Planning', 163, 57],
  ['Research', 82, 153],
  ['Coding', 163, 248],
  ['Data Analyst', 477, 57],
  ['Reporting', 558, 153],
  ['Verification', 477, 248],
]

export function Network({ open, active, full = false, expand }) {
  return (
    <section className={'panel network ' + (full ? 'full' : '')}>
      <div className="panelhead">
        <h2>Agent network</h2>
        <span className="live">
          <i />
          {active.size ? 'Active' : 'Idle'}
        </span>
        <button
          aria-label={full ? 'Close network' : 'Expand network'}
          className="bare push"
          onClick={expand}
        >
          {full ? <Minimize2 /> : <Maximize2 />}
        </button>
      </div>
      <div className="graph">
        <svg viewBox="0 0 640 310" className="diagram" role="group" aria-label="Manager and specialists">
          <defs>
            <radialGradient id="core">
              <stop stopColor="#a47cff" />
              <stop offset=".65" stopColor="#7844e8" />
              <stop offset="1" stopColor="#351a85" />
            </radialGradient>
            <radialGradient id="aura">
              <stop stopColor="#9a67ff" stopOpacity=".6" />
              <stop offset=".5" stopColor="#7339fb" stopOpacity=".14" />
              <stop offset="1" stopColor="#6326f4" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="ring" x2="1" y2=".6">
              <stop stopColor="#eeeaff" />
              <stop offset=".42" stopColor="#9575ff" />
              <stop offset=".8" stopColor="#6222eb" />
              <stop offset="1" stopColor="#d0b6ff" />
            </linearGradient>
          </defs>
          <circle cx="320" cy="148" r="164" fill="url(#aura)" />
          {Array.from({ length: 124 }, (_, i) => (
            <circle
              key={i}
              cx={320 + Math.cos(i * 8.1) * (55 + i * 1.94)}
              cy={148 + Math.sin(i * 6.71) * (54 + i * 0.79)}
              r={i % 4 === 0 ? 1.2 : 0.7}
              fill="#ae8cff"
              opacity={0.16 + (i % 7) * 0.083}
            />
          ))}
          {nodes.map(([name, x, y], i) => {
            const color = icons[name][1]
            const d =
              'M320 148 C' +
              (x < 320 ? 215 : 425) +
              ' 148 ' +
              (x < 320 ? x + 90 : x - 90) +
              ' ' +
              y +
              ' ' +
              x +
              ' ' +
              y
            return (
              <g key={name} className={color}>
                <path
                  id={'line' + i}
                  d={d}
                  stroke="currentColor"
                  opacity=".18"
                  strokeWidth="4"
                  fill="none"
                  style={{ filter: 'blur(3px)' }}
                />
                <path
                  d={d}
                  stroke="currentColor"
                  opacity=".63"
                  strokeWidth="1.4"
                  fill="none"
                  strokeDasharray="4 5"
                />
                {[0, 1].map((n) => (
                  <circle key={n} r={n ? 2 : 3} fill="currentColor" className="particle">
                    <animateMotion
                      dur={4 + (i % 3) + 's'}
                      begin={-(n * 2.3 + i * 0.39) + 's'}
                      repeatCount="indefinite"
                      path={d}
                    />
                  </circle>
                ))}
              </g>
            )
          })}
          {[...nodes, ['Manager', 320, 148]].map(([name, x, y], i) => {
            const [Icon, tone] = icons[name],
              main = i === 6
            return (
              <g
                key={name}
                className={'node ' + tone}
                transform={'translate(' + x + ',' + y + ')'}
                tabIndex="0"
                role="button"
                aria-label={name + ' agent'}
                onClick={() => open(name)}
                onKeyDown={(e) => e.key === 'Enter' && open(name)}
              >
                {main ? (
                  <>
                    {[53, 62, 76, 93].map((r, j) => (
                      <circle
                        key={r}
                        r={r}
                        stroke="url(#ring)"
                        opacity={[0.86, 0.48, 0.32, 0.18][j]}
                        fill="none"
                        strokeDasharray={j === 2 ? '2 5' : undefined}
                      />
                    ))}
                    <g className="spin">
                      <circle r="62" fill="none" stroke="#bba0ff" strokeDasharray="52 122 17 199" />
                      <circle cx="62" r="3.4" fill="#efeaff" className="particle" />
                      <circle cx="-76" r="2.6" fill="#ae85ff" />
                    </g>
                    <circle
                      r="44"
                      fill="url(#core)"
                      stroke="url(#ring)"
                      strokeWidth="2.6"
                      className="core"
                    />
                    <image
                      href="/aura.svg"
                      x="-25"
                      y="-25"
                      height="48"
                      width="50"
                      style={{ filter: 'brightness(0) invert(1)' }}
                    />
                  </>
                ) : (
                  <>
                    <circle r="29" fill="currentColor" opacity=".065" />
                    <circle
                      r="23"
                      stroke="currentColor"
                      strokeOpacity=".75"
                      strokeWidth="1.3"
                      fill="#10121d"
                      className="disc"
                    />
                    <circle r="22" fill="currentColor" opacity=".15" />
                    <Icon x="-11" y="-11" width="22" height="22" />
                  </>
                )}
                {!main && active.has(name) && (
                  <circle cx="17" cy="-17" r="5" stroke="#13141f" strokeWidth="2" fill="#45e9ac" />
                )}
                <text y={main ? 78 : 45} textAnchor="middle">
                  {name}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
    </section>
  )
}
