import { useRef, useState } from 'react'
import { normalizeIcao } from '@/lib/aerodrome'
import { downloadJson } from '@/lib/utils/downloadJson'
import { AerodromeEditForm } from '@/features/aerodromes/AerodromeEditForm'
import { AerodromeFileError, parseAerodromeFile, serializeAerodromes } from '@/features/aerodromes/aerodromeFile'
import {
  useAerodromeList, useDeleteAerodrome, useImportAerodromes, useSaveAerodrome,
} from '@/features/aerodromes/queries'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { DeleteIconButton } from '@/components/ui/DeleteIconButton'
import type { Aerodrome } from '@/types/aerodrome'

function AerodromeCard({ aerodrome }: { aerodrome: Aerodrome }) {
  const [editing, setEditing] = useState(false)
  const save = useSaveAerodrome()
  const remove = useDeleteAerodrome()
  const runwayCount = aerodrome.runways.length

  return (
    <Card padding="md">
      <div className="flex items-center gap-3 mb-2">
        <span className="font-mono text-amber font-semibold">{aerodrome.icao}</span>
        <span className="text-ink flex-1">{aerodrome.name}</span>
        {aerodrome.elevationFt !== undefined && <Badge variant="neutral">{aerodrome.elevationFt} ft</Badge>}
        <Badge variant="neutral">{runwayCount} piste{runwayCount !== 1 ? 's' : ''}</Badge>
        <Button variant="ghost" size="sm" onClick={() => setEditing((e) => !e)}>
          {editing ? 'Fermer' : 'Modifier'}
        </Button>
        <DeleteIconButton
          ariaLabel={`Supprimer ${aerodrome.icao}`}
          onDelete={() => remove.mutate(aerodrome.icao)}
          confirmMessage={`Supprimer ${aerodrome.icao} de la base ?`}
        />
      </div>

      {editing && (
        <div className="mt-3 border-t border-line pt-3">
          <AerodromeEditForm
            initial={aerodrome}
            onSave={(a) => save.mutate(a, { onSuccess: () => setEditing(false) })}
            onCancel={() => setEditing(false)}
          />
        </div>
      )}
    </Card>
  )
}

export function AerodromeList() {
  const { data: aerodromes, isPending, isError } = useAerodromeList()
  const importAerodromes = useImportAerodromes()
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const importRef = useRef<HTMLInputElement>(null)

  const handleImport = async (file: File) => {
    try {
      const incoming = parseAerodromeFile(await file.text())
      const { added, updated } = await importAerodromes.mutateAsync(incoming)
      setError(null)
      setNotice(`Import terminé — ${added} ajouté(s), ${updated} mis à jour`)
    } catch (e) {
      if (e instanceof AerodromeFileError) {
        setNotice(null)
        setError(e.message)
      } else throw e
    }
  }

  const handleExport = () => {
    if (!aerodromes) return
    downloadJson(`aerodromes-${new Date().toISOString().slice(0, 10)}.json`, serializeAerodromes(aerodromes))
  }

  const icaoQuery = normalizeIcao(search)
  const nameQuery = search.trim().toLowerCase()
  const filtered = (aerodromes ?? []).filter(
    (a) => a.icao.includes(icaoQuery) || a.name.toLowerCase().includes(nameQuery),
  )

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-lg font-semibold text-ink mb-6">Base aérodromes</h1>

      {error && (
        <div className="mb-4 p-3 rounded border border-red bg-red/10 text-red text-sm">
          {error} <button className="ml-2 underline" onClick={() => setError(null)}>Fermer</button>
        </div>
      )}
      {notice && (
        <div className="mb-4 p-3 rounded border border-green bg-green/10 text-green text-sm">
          {notice} <button className="ml-2 underline" onClick={() => setNotice(null)}>Fermer</button>
        </div>
      )}

      <div className="flex flex-wrap gap-3 mb-6">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher ICAO ou nom..."
          className="flex-1 min-w-48 text-sm bg-card border border-line rounded px-3 py-1.5 text-ink focus:border-amber focus:outline-none"
        />
        <Button variant="ghost" size="sm" onClick={handleExport} disabled={!aerodromes || aerodromes.length === 0}>
          ↓ Exporter
        </Button>
        <Button variant="ghost" size="sm" onClick={() => importRef.current?.click()}>↑ Importer</Button>
        <input
          ref={importRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void handleImport(file)
            e.target.value = ''
          }}
        />
      </div>

      {isPending ? (
        <p className="text-muted text-sm">Chargement…</p>
      ) : isError ? (
        <p className="text-red text-sm">Impossible de charger les aérodromes.</p>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-dim">{filtered.length} aérodrome{filtered.length !== 1 ? 's' : ''}</p>
          {filtered.map((a) => <AerodromeCard key={a.icao} aerodrome={a} />)}
        </div>
      )}
    </div>
  )
}
