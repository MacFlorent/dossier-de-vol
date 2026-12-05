import { useState, useMemo } from 'react'
import { useAerodromeList } from '@/features/aerodromes/queries'
import { normalizeIcao } from '@/lib/aerodrome'
import { ROLE_LABELS, ROLE_CYCLE, type AeroRole } from '@/lib/aviation/aerodromeRoles'
import { Button } from '@/components/ui/Button'

interface AddAerodromeModalProps {
  onAdd: (a: { icao: string; role: AeroRole }) => void
  onClose: () => void
}

export function AddAerodromeModal({ onAdd, onClose }: AddAerodromeModalProps) {
  const [query, setQuery] = useState('')
  const [role, setRole] = useState<AeroRole>('OVERFLY')
  const [freeMode, setFreeMode] = useState(false)
  const [identifier, setIdentifier] = useState('')
  const { data: db } = useAerodromeList()
  const suggestions = useMemo(() => {
    if (query.length < 1 || !db) return []
    const q = query.toUpperCase()
    return db.filter(a => a.icao.startsWith(q) || a.name.toUpperCase().includes(q)).slice(0, 8)
  }, [query, db])

  const submit = (icao?: string) => {
    const value = normalizeIcao(icao ?? identifier)
    if (!value) return
    onAdd({ icao: value, role })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="bg-card rounded-lg p-4 w-80 shadow-xl" onClick={e => e.stopPropagation()}>
        <h3 className="text-sm font-semibold text-ink mb-3">Ajouter un aérodrome</h3>
        <div className="flex gap-1 mb-3">
          {ROLE_CYCLE.map(r => (
            <button key={r} onClick={() => setRole(r)}
              className={`flex-1 px-2 py-1 text-xs rounded border transition-colors ${
                role === r ? 'border-amber text-amber bg-amber/10'
                           : 'border-line text-muted'
              }`}>
              {ROLE_LABELS[r]}
            </button>
          ))}
        </div>
        {!freeMode ? (
          <>
            <input autoFocus value={query} onChange={e => setQuery(e.target.value)}
              placeholder="ICAO ou nom..."
              className="w-full text-sm bg-card border border-line rounded px-3 py-1.5 text-ink focus:border-amber focus:outline-none mb-2" />
            {suggestions.map(a => (
              <button key={a.icao} onClick={() => submit(a.icao)}
                className="w-full text-left px-3 py-1.5 text-sm hover:bg-inset rounded flex gap-2">
                <span className="font-mono text-amber">{a.icao}</span>
                <span className="text-ink-2 truncate">{a.name}</span>
              </button>
            ))}
            <button onClick={() => setFreeMode(true)} className="mt-2 text-xs text-dim underline">
              Identifiant libre
            </button>
          </>
        ) : (
          <>
            <input autoFocus value={identifier} onChange={e => setIdentifier(e.target.value.toUpperCase())}
              placeholder="Identifiant (ex: LFXX)"
              className="w-full text-sm bg-card border border-line rounded px-3 py-1.5 text-ink focus:border-amber focus:outline-none mb-2" />
            <div className="flex gap-2">
              <Button size="sm" onClick={() => submit()}>Ajouter</Button>
              <Button variant="ghost" size="sm" onClick={() => setFreeMode(false)}>Retour</Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
