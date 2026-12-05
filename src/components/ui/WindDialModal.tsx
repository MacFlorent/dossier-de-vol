import { useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { Wind } from '@/types/wind'
import { pointToWind, windToPoint } from '../../lib/aviation/windDial'
import { Modal } from './Modal'

const RADIUS_PX = 80
const MAX_SPEED_KT = 30
const CENTER = 100
const TICK_DEGREES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]
const CARDINALS: [string, number][] = [['N', 0], ['E', 90], ['S', 180], ['W', 270]]

interface WindDialModalProps {
  open: boolean
  onClose: () => void
  value: Wind | undefined
  onChange: (wind: Wind) => void
}

export function WindDialModal({ open, onClose, value, onChange }: WindDialModalProps) {
  const svgRef = useRef<SVGSVGElement>(null)

  const updateFromPointer = (e: { clientX: number; clientY: number }) => {
    const rect = svgRef.current!.getBoundingClientRect()
    const dx = e.clientX - (rect.left + rect.width / 2)
    const dy = e.clientY - (rect.top + rect.height / 2)
    onChange(pointToWind(dx, dy, RADIUS_PX, MAX_SPEED_KT))
  }

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return
    // jsdom does not implement pointer capture — guard so tests don't throw.
    if (typeof e.currentTarget.setPointerCapture === 'function') {
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    updateFromPointer(e)
  }

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.buttons !== 1) return
    updateFromPointer(e)
  }

  const roundedSpeedKt = value ? Math.round(value.speedKt) : 0
  const roundedDirectionDeg = value ? Math.round(value.directionDeg) : 0
  const showArrow = value !== undefined && roundedSpeedKt > 0
  const base = showArrow ? windToPoint(value, RADIUS_PX, MAX_SPEED_KT) : { x: 0, y: 0 }

  return (
    <Modal open={open} onClose={onClose} title="Vent">
      <div className="flex flex-col items-center gap-3">
        <p className="text-sm font-mono text-ink">
          {value ? `${roundedDirectionDeg}° / ${roundedSpeedKt} kt` : '— / — kt'}
        </p>
        <svg
          ref={svgRef}
          width={200}
          height={200}
          viewBox="0 0 200 200"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          className="touch-none cursor-pointer"
        >
          <circle cx={CENTER} cy={CENTER} r={RADIUS_PX} fill="var(--color-inset)" stroke="var(--color-line-strong)" />
          {TICK_DEGREES.map(deg => {
            const rad = (deg * Math.PI) / 180
            const x1 = CENTER + Math.sin(rad) * (RADIUS_PX - 6)
            const y1 = CENTER - Math.cos(rad) * (RADIUS_PX - 6)
            const x2 = CENTER + Math.sin(rad) * RADIUS_PX
            const y2 = CENTER - Math.cos(rad) * RADIUS_PX
            return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--color-line-strong)" />
          })}
          {CARDINALS.map(([label, deg]) => {
            const rad = (deg * Math.PI) / 180
            const x = CENTER + Math.sin(rad) * (RADIUS_PX + 12)
            const y = CENTER - Math.cos(rad) * (RADIUS_PX + 12)
            return (
              <text key={label} x={x} y={y} textAnchor="middle" dominantBaseline="middle"
                fontSize="11" fill="var(--color-dim)">
                {label}
              </text>
            )
          })}
          {showArrow && (
            <line
              data-testid="wind-arrow"
              x1={CENTER + base.x} y1={CENTER + base.y}
              x2={CENTER} y2={CENTER}
              stroke="var(--color-amber)" strokeWidth={3} strokeLinecap="round"
              markerEnd="url(#wind-arrowhead)"
            />
          )}
          <defs>
            <marker id="wind-arrowhead" markerWidth={8} markerHeight={8} refX={4} refY={4} orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill="var(--color-amber)" />
            </marker>
          </defs>
        </svg>
      </div>
    </Modal>
  )
}
