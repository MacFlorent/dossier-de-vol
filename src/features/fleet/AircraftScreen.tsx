import { useState, useCallback, useRef } from 'react'
import type { Aircraft } from '../../types'
import { listAircraft, deleteAircraft, downloadFleet } from '../../lib/storage'
import { TEMPLATES } from '../../lib/templates'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { DeleteIconButton } from '../../components/ui/DeleteIconButton'
import { FleetImportModal } from './FleetImportModal'
import { totalFuelCapacity } from '../../lib/aviation/wbCalc'

interface Props {
  onNewAircraft: () => void
  onEditAircraft: (id: string) => void
  onDuplicateAircraft: (ac: Aircraft) => void
}

function isValidAircraftShape(ac: unknown): ac is Aircraft {
  if (!ac || typeof ac !== 'object') return false
  const candidate = ac as Partial<Aircraft>
  return (
    Array.isArray(candidate.characteristics?.regimes) &&
    candidate.characteristics!.regimes.length > 0 &&
    Array.isArray(candidate.massBalance?.stations)
  )
}

export function AircraftScreen({ onNewAircraft, onEditAircraft, onDuplicateAircraft }: Props) {
  const [aircraft, setAircraft] = useState(() => listAircraft())
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [importModal, setImportModal] = useState<Aircraft[] | null>(null)
  const fleetFileInputRef = useRef<HTMLInputElement>(null)

  const refresh = () => setAircraft(listAircraft())

  const handleDelete = useCallback((id: string) => {
    deleteAircraft(id)
    refresh()
  }, [])

  const handleFleetFile = useCallback((file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string)
        if (data.version !== 1 || !Array.isArray(data.aircraft) || data.aircraft.length === 0) {
          setError('Fichier de flotte invalide (version manquante ou liste vide)')
          return
        }
        const validAircraft = (data.aircraft as unknown[]).filter(isValidAircraftShape)
        if (validAircraft.length === 0) {
          setError('Fichier de flotte invalide — aucun avion valide dans le fichier')
          return
        }
        setImportModal(validAircraft)
      } catch {
        setError('Fichier invalide — JSON malformé')
      }
    }
    reader.readAsText(file)
  }, [])

  const filtered = aircraft.filter(a =>
    a.name.toLowerCase().includes(search.toLowerCase()) ||
    a.registration.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-lg font-semibold text-[var(--text-1)] mb-6">Flotte</h1>

      {error && (
        <div className="mb-4 p-3 rounded border border-[var(--red)] bg-[var(--red)]/10 text-[var(--red)] text-sm">
          {error} <button className="ml-2 underline" onClick={() => setError(null)}>Fermer</button>
        </div>
      )}

      <div className="flex flex-wrap gap-3 mb-6">
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Rechercher nom ou immatriculation..."
          className="flex-1 min-w-48 text-sm bg-[var(--bg-card)] border border-[var(--border)] rounded px-3 py-1.5 text-[var(--text-1)] focus:border-[var(--amber)] focus:outline-none"
        />
        <Button variant="ghost" size="sm" onClick={downloadFleet} disabled={aircraft.length === 0}>↓ Exporter</Button>
        <Button variant="ghost" size="sm" onClick={() => fleetFileInputRef.current?.click()}>↑ Importer</Button>
        <input
          ref={fleetFileInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) handleFleetFile(file)
            e.target.value = ''
          }}
        />
        <Button variant="secondary" size="sm" onClick={onNewAircraft}>+ Nouvel avion</Button>
      </div>

      {aircraft.length === 0 ? (
        <Card padding="lg" className="text-center">
          <p className="text-[var(--text-muted)] mb-4">Aucun avion configuré</p>
          <p className="text-[var(--text-dim)] text-xs mb-4">
            Templates disponibles : {TEMPLATES.map(t => t.label).join(', ')}
          </p>
          <Button onClick={onNewAircraft}>Configurer un avion</Button>
        </Card>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-[var(--text-dim)]">{filtered.length} avion{filtered.length !== 1 ? 's' : ''}</p>
          <div className="grid gap-3">
            {filtered.map((ac) => (
              <Card key={ac.id} padding="md" className="flex items-center gap-4">
                <div className="flex-1">
                  <div className="font-medium text-[var(--text-1)]">{ac.name}</div>
                  <div className="text-sm text-[var(--text-muted)]">
                    {ac.registration} · {ac.characteristics.regimes[0].speed}kt · {ac.characteristics.regimes[0].fuelBurn}L/h · {totalFuelCapacity(ac.massBalance)}L
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => onEditAircraft(ac.id)}>Modifier</Button>
                  <Button variant="ghost" size="sm" onClick={() => onDuplicateAircraft(ac)}>Dupliquer</Button>
                  <DeleteIconButton
                    ariaLabel={`Supprimer ${ac.name}`}
                    onDelete={() => handleDelete(ac.id)}
                    confirmMessage="Supprimer cet avion ?"
                  />
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {importModal && (
        <FleetImportModal
          aircraft={importModal}
          onComplete={() => { setImportModal(null); refresh() }}
          onCancel={() => setImportModal(null)}
        />
      )}
    </div>
  )
}
