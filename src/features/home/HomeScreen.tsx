import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { DossierFactory, type FlightDossier } from '@/types/dossier'
import type { Aircraft } from '@/types/aircraft'
import { duplicateDossier } from '@/lib/dossier'
import { downloadJson } from '@/lib/utils/downloadJson'
import { useDeleteDossier, useDossierList, useImportDossier, useSaveDossier } from '@/features/dossier/queries'
import { DossierFileError, dossierFileName, parseDossierFile, serializeDossier } from '@/features/dossier/dossierFile'
import { Button } from '@/components/ui/Button'
import { DeleteIconButton } from '@/components/ui/DeleteIconButton'
import { Card } from '@/components/ui/Card'
import { NewDossierModal } from './NewDossierModal'

function dossierRowKey(d: FlightDossier): string {
  return `${d.name}|${d.date}`
}

export function HomeScreen() {
  const navigate = useNavigate()
  const { data: dossiers, isPending } = useDossierList()
  const saveDossier = useSaveDossier()
  const importDossier = useImportDossier()
  const deleteDossier = useDeleteDossier()
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [showNewModal, setShowNewModal] = useState(false)
  const jsonFileInputRef = useRef<HTMLInputElement>(null)

  const openDossier = (id: string) => navigate(`/dossier/${id}/branches`)

  /**
   * Saves first, then opens: the dossier route reads it back from the database. `mutate`
   * rather than `mutateAsync`: a write error is reported once, by the global banner.
   */
  const saveAndOpen = (dossier: FlightDossier) => {
    saveDossier.mutate(dossier, { onSuccess: (saved) => openDossier(saved.id) })
  }

  const startNewDossier = (aircraft: Aircraft) => saveAndOpen(DossierFactory.create(aircraft, new Date()))

  const handleOpenFile = async (file: File) => {
    let dossier: FlightDossier
    try {
      dossier = parseDossierFile(await file.text())
    } catch (e) {
      // A bad file is the user's to fix: shown in the banner. Anything else is a bug: rethrown.
      if (e instanceof DossierFileError) {
        setError(e.message)
        return
      }
      throw e
    }
    // Never overwrites a stored dossier: a copy of an existing one is saved under a new id.
    importDossier.mutate(dossier, { onSuccess: (saved) => openDossier(saved.id) })
  }

  const collisionKeys = useMemo(() => {
    const counts = new Map<string, number>()
    for (const d of dossiers ?? []) {
      const key = dossierRowKey(d)
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return new Set([...counts.entries()].filter(([, count]) => count > 1).map(([key]) => key))
  }, [dossiers])

  const filtered = (dossiers ?? []).filter((d) => d.name.toLowerCase().includes(search.toLowerCase()))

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
            if (file) void handleOpenFile(file)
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
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un dossier..."
            className="flex-1 min-w-48 max-w-xs text-sm bg-card border border-line rounded px-3 py-1.5 text-ink focus:border-amber focus:outline-none"
          />
        </div>

        {isPending ? (
          <p className="text-muted text-sm">Chargement…</p>
        ) : !dossiers || dossiers.length === 0 ? (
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
                onClick={() => openDossier(d.id)}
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
                <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                  <Button variant="ghost" size="sm" onClick={() => downloadJson(dossierFileName(d), serializeDossier(d))}>
                    ↓ Exporter
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => saveAndOpen(duplicateDossier(d, new Date()))}>
                    Dupliquer
                  </Button>
                  <DeleteIconButton
                    ariaLabel={`Supprimer ${d.name}`}
                    onDelete={() => deleteDossier.mutate(d.id)}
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
          onSelect={(aircraft) => {
            setShowNewModal(false)
            startNewDossier(aircraft)
          }}
          onClose={() => setShowNewModal(false)}
        />
      )}
    </div>
  )
}
