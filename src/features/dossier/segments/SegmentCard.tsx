import { useState } from 'react'
import type { FlightSegment } from '@/types/dossier'
import type { Wind } from '@/types/wind'
import { computeSegmentTiming } from '@/lib/aviation/windTriangle'
import { isSegmentComplete } from '@/lib/branch'
import { parseNumber } from '@/utils/parse'
import { formatDuration } from '@/lib/format'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Input } from '@/components/ui/Input'
import { WindInput } from '@/components/ui/WindInput'
import { ChevronIcon } from '@/components/ui/icons'
import { DeleteIconButton } from '@/components/ui/DeleteIconButton'

interface SegmentCardProps {
  segment: FlightSegment
  /** True airspeed; absent when the aircraft has no cruise regime (no GS, WCA nor duration). */
  tas?: number
  isLastEnroute: boolean
  onChange: (seg: FlightSegment) => void
  onRemove?: () => void
  onMoveUp?: () => void
  onMoveDown?: () => void
  canMoveUp?: boolean
  canMoveDown?: boolean
  alternateLabel?: string
}

interface NumberFieldProps {
  label: string
  value: number | undefined
  onValueChange: (value: number | undefined) => void
}

/**
 * Numeric input that keeps what the user types (a trailing "12," must survive) and reports
 * a number, or undefined when the text is blank or invalid. The text is resynchronised during
 * render when the value changes from outside (no effect needed).
 */
function NumberField({ label, value, onValueChange }: NumberFieldProps) {
  const [text, setText] = useState(value?.toString() ?? '')
  if (parseNumber(text).value !== value) setText(value?.toString() ?? '')
  return (
    <Input label={label} type="text" inputMode="decimal" value={text}
      onChange={e => {
        setText(e.target.value)
        onValueChange(parseNumber(e.target.value).value)
      }} />
  )
}

export function SegmentCard({
  segment, tas, isLastEnroute, onChange, onRemove, onMoveUp, onMoveDown, canMoveUp, canMoveDown, alternateLabel,
}: SegmentCardProps) {
  const [collapsed, setCollapsed] = useState(false)
  const isAlternate = segment.role === 'ALTERNATE'
  const displayName = isAlternate ? (alternateLabel ?? segment.name) : segment.name
  // No wind = the key is left out, not stored as undefined.
  const setWind = (wind: Wind | undefined) => {
    const next: FlightSegment = { ...segment, wind }
    if (!wind) delete next.wind
    onChange(next)
  }
  // Same for distance and heading: blank or invalid input removes the key.
  const setNumber = (key: 'distanceNm' | 'headingMagDeg', value: number | undefined) => {
    const next: FlightSegment = { ...segment, [key]: value }
    if (value === undefined) delete next[key]
    onChange(next)
  }
  // GS, WCA and duration need the TAS and a complete segment (distance and heading).
  const timing = tas === undefined || !isSegmentComplete(segment) ? undefined : computeSegmentTiming(segment, tas)

  return (
    <Card padding="sm" className={isAlternate ? 'border-amber/50 bg-amber/5' : ''}>
      <div className="flex items-center gap-2 mb-2">
        <button
          type="button"
          onClick={() => setCollapsed(c => !c)}
          aria-label={collapsed ? 'Déplier segment' : 'Replier segment'}
          className="text-dim hover:text-ink px-1">
          <ChevronIcon direction={collapsed ? 'up' : 'down'} />
        </button>
        {isAlternate && <Badge variant="warning">ALT</Badge>}
        {collapsed ? (
          <span className="flex-1 text-sm text-ink truncate">
            {[
              displayName || 'Segment',
              `${segment.distanceNm ?? '—'} nm`,
              ...(timing ? [`${timing.gs.toFixed(0)} kt`, formatDuration(timing.timeMin)] : []),
            ].join(' · ')}
          </span>
        ) : isAlternate ? (
          <span className="flex-1 text-sm font-medium text-ink truncate">{displayName}</span>
        ) : (
          <input value={segment.name} onChange={e => onChange({ ...segment, name: e.target.value })}
            placeholder="Nom du segment"
            className="flex-1 text-sm font-medium bg-transparent border-b border-line focus:border-amber focus:outline-none text-ink" />
        )}
        {!isAlternate && (
          <div className="flex gap-1">
            <button type="button" onClick={onMoveUp} disabled={!canMoveUp}
              className="text-dim hover:text-ink disabled:opacity-30 px-1">↑</button>
            <button type="button" onClick={onMoveDown} disabled={!canMoveDown}
              className="text-dim hover:text-ink disabled:opacity-30 px-1">↓</button>
          </div>
        )}
        <DeleteIconButton
          ariaLabel="Supprimer segment"
          onDelete={onRemove ?? (() => {})}
          disabled={isAlternate || isLastEnroute}
        />
      </div>
      {!collapsed && (
        <>
          <div className="grid grid-cols-2 gap-2 mb-2" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
            <NumberField label="Dist (nm)" value={segment.distanceNm}
              onValueChange={v => setNumber('distanceNm', v)} />
            <NumberField label="Cap°M" value={segment.headingMagDeg}
              onValueChange={v => setNumber('headingMagDeg', v)} />
            <WindInput value={segment.wind} onChange={setWind} />
          </div>
          <div className="flex gap-4 text-xs text-dim">
            {timing ? (
              <>
                <span>GS: <span className={`font-mono ${timing.gs <= 0 ? 'text-red' : 'text-ink-2'}`}>{timing.gs.toFixed(0)} kt{timing.gs <= 0 && ' ⚠'}</span></span>
                <span>WCA: <span className="font-mono text-ink-2">{timing.wca > 0 ? '+' : ''}{timing.wca.toFixed(1)}°</span></span>
                <span>Durée: <span className="font-mono text-ink-2">{formatDuration(timing.timeMin)}</span></span>
              </>
            ) : (
              <>
                <span>GS: <span className="font-mono text-ink-2">—</span></span>
                <span>WCA: <span className="font-mono text-ink-2">—</span></span>
                <span>Durée: <span className="font-mono text-ink-2">—</span></span>
              </>
            )}
          </div>
        </>
      )}
    </Card>
  )
}
