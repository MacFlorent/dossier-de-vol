import type { Aircraft } from '@/types/aircraft'
import { aircraftCruiseSummary, aircraftLabel } from '@/lib/aircraft'
import { useAircraftList } from '@/features/aircraft/queries'
import { Modal } from '@/components/ui/Modal'

interface Props {
  onSelect: (aircraft: Aircraft) => void
  onClose: () => void
}

export function NewDossierModal({ onSelect, onClose }: Props) {
  const { data: fleet, isPending } = useAircraftList()

  return (
    <Modal open={true} onClose={onClose} title="Nouveau dossier — choisir un avion">
      {isPending ? (
        <p className="text-sm text-muted">Chargement…</p>
      ) : !fleet || fleet.length === 0 ? (
        <p className="text-sm text-muted">
          Aucun avion dans la flotte. Configurez-en un depuis l'écran « Avions » avant de créer un dossier.
        </p>
      ) : (
        <div className="space-y-1">
          {fleet.map(a => {
            const summary = aircraftCruiseSummary(a)
            return (
              <button
                key={a.id}
                onClick={() => onSelect(a)}
                className="w-full text-left px-3 py-2 rounded hover:bg-inset transition-colors"
              >
                <div className="text-sm font-medium text-ink">{aircraftLabel(a)}</div>
                {summary && <div className="text-xs text-dim font-mono mt-0.5">{summary}</div>}
              </button>
            )
          })}
        </div>
      )}
    </Modal>
  )
}
