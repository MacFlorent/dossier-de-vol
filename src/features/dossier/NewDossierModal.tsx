import { useMemo } from 'react'
import { listAircraft } from '../../lib/storage'
import { totalFuelCapacity } from '../../lib/aviation/wbCalc'
import { formatDuration } from '../../lib/format'
import { Modal } from '../../components/ui/Modal'

interface Props {
  onSelect: (aircraftId: string) => void
  onClose: () => void
}

export function NewDossierModal({ onSelect, onClose }: Props) {
  const fleet = useMemo(() => listAircraft(), [])

  return (
    <Modal open={true} onClose={onClose} title="Nouveau dossier — choisir un avion">
      {fleet.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">
          Aucun avion dans la flotte. Configurez-en un depuis l'écran « Avions » avant de créer un dossier.
        </p>
      ) : (
        <div className="space-y-1">
          {fleet.map(a => {
            const regime = a.characteristics.regimes[0]
            const autonomyMin = (totalFuelCapacity(a.massBalance) / regime.fuelBurn) * 60
            return (
              <button
                key={a.id}
                onClick={() => onSelect(a.id)}
                className="w-full text-left px-3 py-2 rounded hover:bg-[var(--bg-inset)] transition-colors"
              >
                <div className="text-sm font-medium text-[var(--text-1)]">{a.name}</div>
                <div className="text-xs text-[var(--text-muted)]">{a.registration}</div>
                <div className="text-xs text-[var(--text-dim)] font-mono mt-0.5">
                  {regime.speed} kt · {formatDuration(autonomyMin)} autonomie
                </div>
              </button>
            )
          })}
        </div>
      )}
    </Modal>
  )
}
