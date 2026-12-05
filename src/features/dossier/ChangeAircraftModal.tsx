import { useState } from 'react'
import type { Aircraft } from '@/types/aircraft'
import { aircraftCruiseSummary, aircraftLabel } from '@/lib/aircraft'
import { useAircraftList } from '@/features/aircraft/queries'
import { Button } from '@/components/ui/Button'

interface ChangeAircraftModalProps {
  currentAircraftId: string
  onConfirm: (aircraft: Aircraft) => void
  onClose: () => void
}

export function ChangeAircraftModal({ currentAircraftId, onConfirm, onClose }: ChangeAircraftModalProps) {
  const [pending, setPending] = useState<Aircraft | null>(null)
  const { data, isPending } = useAircraftList()
  // The current aircraft comes first: picking it reloads its snapshot from the fleet.
  const all = data ?? []
  const fleet = [...all.filter(a => a.id === currentAircraftId), ...all.filter(a => a.id !== currentAircraftId)]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={onClose}
    >
      <div
        className="bg-card rounded-lg p-4 w-80 shadow-xl"
        onClick={e => e.stopPropagation()}
      >
        {pending ? (
          <>
            <p className="text-sm text-ink mb-4">
              {pending.id === currentAircraftId ? (
                <>Recharger <strong>{aircraftLabel(pending)}</strong> depuis la flotte ? Le chargement et les performances saisis sont conservés quand c'est possible.</>
              ) : (
                <>Changer l'avion pour <strong>{aircraftLabel(pending)}</strong> ? Les données carburant (GS de base), masse &amp; centrage et performances seront réinitialisées.</>
              )}
            </p>
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" size="sm" onClick={() => setPending(null)}>Annuler</Button>
              <Button variant="danger" size="sm" onClick={() => { onConfirm(pending); onClose() }}>Confirmer</Button>
            </div>
          </>
        ) : (
          <>
            <h3 className="text-sm font-semibold text-ink mb-3">Changer d'avion</h3>
            {isPending ? (
              <p className="text-sm text-muted">Chargement…</p>
            ) : fleet.length === 0 ? (
              <p className="text-sm text-muted">Aucun avion dans la flotte.</p>
            ) : (
              <div className="space-y-1">
                {fleet.map(a => {
                  const summary = aircraftCruiseSummary(a)
                  return (
                    <button
                      key={a.id}
                      onClick={() => setPending(a)}
                      className="w-full text-left px-3 py-2 rounded hover:bg-inset transition-colors"
                    >
                      <div className="text-sm font-medium text-ink">{aircraftLabel(a)}</div>
                      {a.id === currentAircraftId && <div className="text-xs text-amber mt-0.5">Recharger depuis la flotte</div>}
                      {summary && <div className="text-xs text-dim font-mono mt-0.5">{summary}</div>}
                    </button>
                  )
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
