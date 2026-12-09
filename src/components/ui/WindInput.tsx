import { useState } from 'react'
import type { Wind } from '@/types/wind'
import { parseNumber } from '@/lib/utils/parse'
import { WindDialModal } from './WindDialModal'
import { CompassIcon } from './icons'

interface WindInputProps {
  label?: string
  value: Wind | undefined
  onChange: (wind: Wind | undefined) => void
}

export function WindInput({ label = 'Vent', value, onChange }: WindInputProps) {
  const [dirText, setDirText] = useState(value?.directionDeg?.toString() ?? '')
  const [speedText, setSpeedText] = useState(value?.speedKt?.toString() ?? '')
  const [dialOpen, setDialOpen] = useState(false)

  // Les champs gardent un brouillon texte (on peut taper « 2 » avant « 270 »),
  // mais doivent se recaler quand le parent change `value` (cadran, autre segment).
  // Plutôt qu'un useEffect (rendu avec l'ancien brouillon, puis second rendu),
  // on mémorise la valeur précédente et on remet les brouillons pendant le rendu :
  // React rejoue alors tout de suite le composant, sans affichage intermédiaire.
  // https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  const [prevValue, setPrevValue] = useState(value)
  if (value !== prevValue) {
    setPrevValue(value)
    setDirText(value?.directionDeg?.toString() ?? '')
    setSpeedText(value?.speedKt?.toString() ?? '')
  }

  const commit = (nextDirText: string, nextSpeedText: string) => {
    if (nextDirText === '' && nextSpeedText === '') {
      onChange(undefined)
      return
    }
    if (nextDirText === '' || nextSpeedText === '') return
    // « 1e400 » donne Infinity : tout ce que l'UI produit doit passer le garde `isWind` (valeurs finies).
    const direction = parseNumber(nextDirText)
    const speed = parseNumber(nextSpeedText)
    if (direction.value === undefined || speed.value === undefined) return
    onChange({ directionDeg: direction.value, speedKt: speed.value })
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-muted uppercase tracking-wide">{label}</label>
      <div className="flex items-center gap-1 px-3 py-2 rounded-md bg-card border border-line-strong focus-within:border-amber focus-within:ring-1 focus-within:ring-amber">
        <input
          aria-label="Direction du vent (°M)"
          type="number"
          value={dirText}
          placeholder="—"
          onChange={e => { setDirText(e.target.value); commit(e.target.value, speedText) }}
          className="w-14 bg-transparent text-sm font-mono text-ink focus:outline-none"
        />
        <span className="text-dim">/</span>
        <input
          aria-label="Force du vent (kt)"
          type="number"
          value={speedText}
          placeholder="0"
          onChange={e => { setSpeedText(e.target.value); commit(dirText, e.target.value) }}
          className="w-14 bg-transparent text-sm font-mono text-ink focus:outline-none"
        />
        <span className="text-xs text-dim">kt</span>
        <button
          type="button"
          aria-label="Régler le vent avec le cadran"
          onClick={() => setDialOpen(true)}
          className="ml-auto text-dim hover:text-amber"
        >
          <CompassIcon />
        </button>
      </div>
      <WindDialModal open={dialOpen} onClose={() => setDialOpen(false)} value={value} onChange={onChange} />
    </div>
  )
}
