import { useState, useCallback, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router'
import { listDossiers, deleteDossier, duplicateDossier, downloadDossier, loadDossierFromFile, getAircraft, saveDossier } from '../lib/storage'
import { createNewDossier } from '../lib/dossierTransforms'
import type { FlightDossier } from '../types'
import { Button } from '../components/ui/Button'
import { DeleteIconButton } from '../components/ui/DeleteIconButton'
import { Card } from '../components/ui/Card'
import { NewDossierModal } from '../features/dossier/NewDossierModal'

function dossierRowKey(d: FlightDossier): string {
  return `${d.name}|${d.date}`
}

export function HomeScreen() {
  const navigate = useNavigate()
  const [dossiers, setDossiers] = useState(() => listDossiers())
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [showNewModal, setShowNewModal] = useState(false)
  const jsonFileInputRef = useRef<HTMLInputElement>(null)

  const refresh = () => setDossiers(listDossiers())

  const openDossier = useCallback((dossier: FlightDossier) => {
    saveDossier(dossier)
    navigate(`/dossier/${dossier.id}/branches`)
  }, [navigate])

  const startNewDossier = useCallback((aircraftId: string) => {
    const aircraft = getAircraft(aircraftId)
    if (!aircraft) return
    openDossier(createNewDossier(aircraft, new Date()))
  }, [openDossier])

  const handleDelete = useCallback((id: string) => {
    deleteDossier(id)
    refresh()
  }, [])

  const handleDuplicate = useCallback((dossier: FlightDossier) => {
    openDossier(duplicateDossier(dossier))
  }, [openDossier])

  const handleOpenFile = useCallback(async (file: File) => {
    try {
      const dossier = await loadDossierFromFile(file)
      openDossier(dossier)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Fichier invalide')
    }
  }, [openDossier])

  const collisionKeys = useMemo(() => {
    const counts = new Map<string, number>()
    for (const d of dossiers) {
      const key = dossierRowKey(d)
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return new Set([...counts.entries()].filter(([, count]) => count > 1).map(([key]) => key))
  }, [dossiers])

  const filtered = dossiers.filter(d => d.name.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="min-h-full p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-ink mb-1">dossier de vol</h1>
        <p className="text-muted text-sm">Préparation de vol VFR</p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded border border-red bg-red/10 text-red text-sm">
          {error}
          <button className="ml-2 underline" onClick={() => setError(null)}>Fermer</button>
        </div>
      )}

      <div className="flex gap-2 flex-wrap mb-8">
        <Button variant="primary" size="sm" onClick={() => setShowNewModal(true)}>
          + Nouveau dossier
        </Button>
        <Button variant="ghost" size="sm" onClick={() => jsonFileInputRef.current?.click()}>
          ↑ Charger un json
        </Button>
        <input
          ref={jsonFileInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) handleOpenFile(file)
            e.target.value = ''
          }}
        />
      </div>

      <section>
        <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
          <h2 className="text-sm font-semibold text-muted uppercase tracking-wider">
            Dossiers ({filtered.length})
          </h2>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Rechercher un dossier..."
            className="flex-1 min-w-48 max-w-xs text-sm bg-card border border-line rounded px-3 py-1.5 text-ink focus:border-amber focus:outline-none"
          />
        </div>

        {dossiers.length === 0 ? (
          <Card padding="lg" className="text-center">
            <p className="text-muted">Aucun dossier pour l'instant</p>
          </Card>
        ) : filtered.length === 0 ? (
          <Card padding="lg" className="text-center">
            <p className="text-muted">Aucun dossier ne correspond à la recherche</p>
          </Card>
        ) : (
          <div className="grid gap-3">
            {filtered.map((d) => (
              <Card
                key={d.id}
                padding="md"
                className="flex items-center gap-4 cursor-pointer"
                onClick={() => openDossier(d)}
              >
                <div className="flex-1">
                  <div className="font-medium text-ink">
                    {d.name}
                    {collisionKeys.has(dossierRowKey(d)) && (
                      <span className="ml-2 text-dim text-xs font-mono" title={`id: ${d.id}`}>
                        #{d.id.slice(0, 6)}
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-muted">{d.date}</div>
                </div>
                <div className="flex gap-2" onClick={e => e.stopPropagation()}>
                  <Button variant="ghost" size="sm" onClick={() => downloadDossier(d)}>
                    ↓ Exporter
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => handleDuplicate(d)}>
                    Dupliquer
                  </Button>
                  <DeleteIconButton
                    ariaLabel={`Supprimer ${d.name}`}
                    onDelete={() => handleDelete(d.id)}
                    confirmMessage={`Supprimer le dossier "${d.name}" ?`}
                  />
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {showNewModal && (
        <NewDossierModal
          onSelect={(aircraftId) => {
            setShowNewModal(false)
            startNewDossier(aircraftId)
          }}
          onClose={() => setShowNewModal(false)}
        />
      )}
    </div>
  )
}
