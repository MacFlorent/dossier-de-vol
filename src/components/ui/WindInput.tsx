import { useEffect, useState } from 'react'
import type { Wind } from '../../types'
import { WindDialModal } from './WindDialModal'
import { CompassIcon } from './icons'

interface WindInputProps {
  label?: string
  value: Wind | null
  onChange: (wind: Wind | null) => void
}

export function WindInput({ label = 'Vent', value, onChange }: WindInputProps) {
  const [dirText, setDirText] = useState(value?.directionDeg?.toString() ?? '')
  const [speedText, setSpeedText] = useState(value?.speedKt?.toString() ?? '')
  const [dialOpen, setDialOpen] = useState(false)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- TODO(refactor): resync text drafts from controlled value; needs key-based reset
    setDirText(value?.directionDeg?.toString() ?? '')
    setSpeedText(value?.speedKt?.toString() ?? '')
  }, [value])

  const commit = (nextDirText: string, nextSpeedText: string) => {
    if (nextDirText === '' && nextSpeedText === '') {
      onChange(null)
      return
    }
    if (nextDirText === '' || nextSpeedText === '') return
    const directionDeg = Number(nextDirText)
    const speedKt = Number(nextSpeedText)
    if (Number.isNaN(directionDeg) || Number.isNaN(speedKt)) return
    onChange({ directionDeg, speedKt })
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">{label}</label>
      <div className="flex items-center gap-1 px-3 py-2 rounded-md bg-[var(--bg-card)] border border-[var(--border-strong)] focus-within:border-[var(--amber)] focus-within:ring-1 focus-within:ring-[var(--amber)]">
        <input
          aria-label="Direction du vent (°M)"
          type="number"
          value={dirText}
          placeholder="—"
          onChange={e => { setDirText(e.target.value); commit(e.target.value, speedText) }}
          className="w-14 bg-transparent text-sm font-mono text-[var(--text-1)] focus:outline-none"
        />
        <span className="text-[var(--text-dim)]">/</span>
        <input
          aria-label="Force du vent (kt)"
          type="number"
          value={speedText}
          placeholder="0"
          onChange={e => { setSpeedText(e.target.value); commit(dirText, e.target.value) }}
          className="w-14 bg-transparent text-sm font-mono text-[var(--text-1)] focus:outline-none"
        />
        <span className="text-xs text-[var(--text-dim)]">kt</span>
        <button
          type="button"
          aria-label="Régler le vent avec le cadran"
          onClick={() => setDialOpen(true)}
          className="ml-auto text-[var(--text-dim)] hover:text-[var(--amber)]"
        >
          <CompassIcon />
        </button>
      </div>
      <WindDialModal open={dialOpen} onClose={() => setDialOpen(false)} value={value} onChange={onChange} />
    </div>
  )
}
