import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { aircraftLabel } from '@/lib/aircraft'
import { downloadJson } from '@/utils/downloadJson'
import { TEMPLATES } from '@/features/aircraft/templates'
import { FleetImportModal } from '@/features/aircraft/FleetImportModal'
import { FleetFileError, parseFleetFile, serializeFleet } from '@/features/aircraft/fleetFile'
import { useAircraftList, useDeleteAircraft } from '@/features/aircraft/queries'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { DeleteIconButton } from '@/components/ui/DeleteIconButton'
import type { Aircraft } from '@/types/aircraft'

/** "115 kt · 25 L/h · 110 L": absent data is left out, never shown as 0. */
function aircraftSummary(aircraft: Aircraft): string {
  const parts: string[] = []
  const regime = aircraft.regimes[0]
  if (regime) parts.push(`${regime.tasKt} kt · ${regime.fuelBurnLH} L/h`)
  const fuelStations = (aircraft.wb?.stations ?? []).filter((s) => s.kind === 'fuel')
  if (fuelStations.length > 0) {
    parts.push(`${fuelStations.reduce((sum, s) => sum + s.capacityL, 0)} L`)
  }
  return parts.join(' · ')
}

export function AircraftList() {
  const navigate = useNavigate()
  const { data: aircraft, isPending } = useAircraftList()
  const deleteAircraft = useDeleteAircraft()
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [importModal, setImportModal] = useState<Aircraft[] | null>(null)
  const fleetFileInputRef = useRef<HTMLInputElement>(null)

  const onNewAircraft = () => navigate('/aircraft/new')

  const handleFleetFile = async (file: File) => {
    try {
      setImportModal(parseFleetFile(await file.text()))
    } catch (e) {
      if (e instanceof FleetFileError) setError(e.message)
      else throw e
    }
  }

  const handleExport = () => {
    if (!aircraft) return
    downloadJson(`flotte-dossier-de-vol-${new Date().toISOString().slice(0, 10)}.json`, serializeFleet(aircraft))
  }

  const filtered = (aircraft ?? []).filter((a) => aircraftLabel(a).toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-lg font-semibold text-ink mb-6">Flotte</h1>

      {error && (
        <div className="mb-4 p-3 rounded border border-red bg-red/10 text-red text-sm">
          {error} <button className="ml-2 underline" onClick={() => setError(null)}>Fermer</button>
        </div>
      )}

      <div className="flex flex-wrap gap-3 mb-6">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher un avion..."
          className="flex-1 min-w-48 text-sm bg-card border border-line rounded px-3 py-1.5 text-ink focus:border-amber focus:outline-none"
        />
        <Button variant="ghost" size="sm" onClick={handleExport} disabled={!aircraft || aircraft.length === 0}>↓ Exporter</Button>
        <Button variant="ghost" size="sm" onClick={() => fleetFileInputRef.current?.click()}>↑ Importer</Button>
        <input
          ref={fleetFileInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void handleFleetFile(file)
            e.target.value = ''
          }}
        />
        <Button variant="secondary" size="sm" onClick={onNewAircraft}>+ Nouvel avion</Button>
      </div>

      {isPending ? (
        <p className="text-muted text-sm">Chargement…</p>
      ) : aircraft && aircraft.length === 0 ? (
        <Card padding="lg" className="text-center">
          <p className="text-muted mb-4">Aucun avion configuré</p>
          <p className="text-dim text-xs mb-4">
            Templates disponibles : {TEMPLATES.map((t) => t.label).join(', ')}
          </p>
          <Button onClick={onNewAircraft}>Configurer un avion</Button>
        </Card>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-dim">{filtered.length} avion{filtered.length !== 1 ? 's' : ''}</p>
          <div className="grid gap-3">
            {filtered.map((a) => (
              <Card key={a.id} padding="md" className="flex items-center gap-4">
                <div className="flex-1">
                  <div className="font-medium text-ink">{aircraftLabel(a)}</div>
                  <div className="text-sm text-muted">{aircraftSummary(a)}</div>
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => navigate(`/aircraft/${a.id}`)}>Modifier</Button>
                  <Button variant="ghost" size="sm" onClick={() => navigate(`/aircraft/new?duplicate=${encodeURIComponent(a.id)}`)}>Dupliquer</Button>
                  <DeleteIconButton
                    ariaLabel={`Supprimer ${aircraftLabel(a)}`}
                    onDelete={() => deleteAircraft.mutate(a.id)}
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
          onComplete={() => setImportModal(null)}
          onCancel={() => setImportModal(null)}
        />
      )}
    </div>
  )
}
