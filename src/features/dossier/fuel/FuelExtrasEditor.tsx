import type { FuelExtra } from '@/types/dossier'
import { createFuelExtra } from '@/lib/fuel'
import { Button } from '@/components/ui/Button'
import { NumberInput } from '@/components/ui/NumberInput'
import { DeleteIconButton } from '@/components/ui/DeleteIconButton'

interface Props {
  extras: FuelExtra[]
  onChange: (extras: FuelExtra[]) => void
}

export function FuelExtrasEditor({ extras, onChange }: Props) {
  const updateExtra = (id: string, changes: Partial<FuelExtra>) =>
    onChange(extras.map(e => (e.id === id ? { ...e, ...changes } : e)))

  return (
    <>
      <p className="text-xs text-dim uppercase tracking-wider mb-2">Phases supplémentaires</p>
      {extras.map(extra => (
        <div key={extra.id} className="flex gap-2 items-start mb-2">
          <input type="text" value={extra.label} placeholder="Évolutions, attente..."
            onChange={e => updateExtra(extra.id, { label: e.target.value })}
            className="flex-1 text-sm bg-card border border-line rounded px-2 py-1 text-ink focus:border-amber focus:outline-none" />
          <NumberInput aria-label="Durée de la phase (min)" className="w-16 text-right"
            value={extra.durationMin}
            onValueChange={durationMin => updateExtra(extra.id, { durationMin })} />
          <span className="text-xs text-dim py-1.5">min</span>
          <DeleteIconButton ariaLabel="Supprimer phase supplémentaire"
            onDelete={() => onChange(extras.filter(e => e.id !== extra.id))} />
        </div>
      ))}
      <Button variant="ghost" size="sm" onClick={() => onChange([...extras, createFuelExtra()])}>+ Ajouter phase</Button>
    </>
  )
}
