import { useState } from 'react'
import { aircraftLabel, normalizeRegistration } from '@/lib/aircraft'
import { useAircraftList, useImportFleet } from '@/features/aircraft/queries'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import type { Aircraft } from '@/types/aircraft'

interface Props {
  aircraft: Aircraft[]
  onComplete: () => void
  onCancel: () => void
}

export function FleetImportModal({ aircraft, onComplete, onCancel }: Props) {
  const { data: existing } = useAircraftList()
  // The default selection depends on the stored fleet: wait for it before mounting the form.
  if (!existing) return null
  return <ImportForm aircraft={aircraft} existing={existing} onComplete={onComplete} onCancel={onCancel} />
}

interface FormProps extends Props {
  existing: Aircraft[]
}

function ImportForm({ aircraft, existing, onComplete, onCancel }: FormProps) {
  const importFleet = useImportFleet()
  const existingRegistrations = new Set(existing.map((a) => normalizeRegistration(a.registration)))
  const isExisting = (a: Aircraft) => existingRegistrations.has(normalizeRegistration(a.registration))

  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(aircraft.filter((a) => !isExisting(a)).map((a) => a.id)),
  )

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleImport = () => {
    importFleet.mutate(
      aircraft.filter((a) => selected.has(a.id)),
      { onSuccess: onComplete },
    )
  }

  const selectedCount = selected.size

  return (
    <Modal
      open={true}
      onClose={onCancel}
      title={`Import flotte — ${aircraft.length} avion${aircraft.length > 1 ? 's' : ''} trouvé${aircraft.length > 1 ? 's' : ''}`}
    >
      <table className="w-full text-sm mb-3">
        <thead>
          <tr className="text-xs text-dim text-left border-b border-line">
            <th className="pb-2 w-8"></th>
            <th className="pb-2 pr-3">Avion</th>
            <th className="pb-2">Statut</th>
          </tr>
        </thead>
        <tbody>
          {aircraft.map((a) => (
            <tr key={a.id} className="border-b border-line cursor-pointer hover:bg-card" onClick={() => toggle(a.id)}>
              <td className="py-2 pr-2">
                <input
                  type="checkbox"
                  checked={selected.has(a.id)}
                  onChange={() => toggle(a.id)}
                  onClick={(e) => e.stopPropagation()}
                  className="accent-amber"
                />
              </td>
              <td className="py-2 pr-3 text-ink">{aircraftLabel(a)}</td>
              <td className="py-2">
                {isExisting(a) ? <Badge variant="warning">Existant ⚠</Badge> : <Badge variant="success">Nouveau</Badge>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="text-xs text-dim mb-4">Les avions « Existant » cochés seront écrasés.</p>

      <div className="flex justify-end gap-3">
        <Button variant="ghost" onClick={onCancel}>Annuler</Button>
        <Button variant="primary" onClick={handleImport} disabled={selectedCount === 0 || importFleet.isPending}>
          Importer {selectedCount > 0 ? `${selectedCount} avion${selectedCount > 1 ? 's' : ''}` : ''}
        </Button>
      </div>
    </Modal>
  )
}
