import { useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import type { FlightDossier } from '@/types/dossier'
import { downloadJson } from '@/lib/utils/downloadJson'
import { AppChrome } from '@/app/AppChrome'
import { AppFrame } from '@/app/AppLayout'
import { useDossier, useSaveDossier } from './queries'
import { dossierFileName, serializeDossier } from './dossierFile'
import { DossierHeader } from './DossierHeader'
import { DossierScreen } from './DossierScreen'
import { isDossierTab, type DossierTab } from './tabs'

/** Page of a dossier still loading or not found: the app bar and a centered message. */
function DossierMessage({ children }: { children: ReactNode }) {
  return (
    <AppFrame>
      <AppChrome isHome={false} />
      <main className="flex-1 w-full max-w-7xl mx-auto p-6 text-center">{children}</main>
    </AppFrame>
  )
}

/** `/dossier/:id/:tab`: loads the dossier once, then hands it over to the editor. */
export function DossierRoute() {
  const { id = '', tab } = useParams()
  const { data: dossier, isPending } = useDossier(id)

  if (!isDossierTab(tab)) return <Navigate to={`/dossier/${id}/branches`} replace />

  if (isPending) {
    return (
      <DossierMessage>
        <p className="text-muted text-sm">Chargement…</p>
      </DossierMessage>
    )
  }

  if (!dossier) {
    return (
      <DossierMessage>
        <p className="text-ink mb-4">Dossier introuvable</p>
        <Link to="/" className="text-amber underline">Retour à l'accueil</Link>
      </DossierMessage>
    )
  }

  // `key`: another dossier id mounts a new editor, so its state starts from that dossier
  // instead of keeping the previous one. A tab change keeps the same editor.
  return <DossierEditor key={id} initial={dossier} tab={tab} />
}

interface DossierEditorProps {
  /** The dossier as loaded; read on mount only, the editor then owns its copy. */
  initial: FlightDossier
  tab: DossierTab
}

/**
 * Open dossier. It lives in local state, saved on every change: a re-read of the database
 * never overwrites a keystroke, and IndexedDB applies the writes in order, so the last one wins.
 */
function DossierEditor({ initial, tab }: DossierEditorProps) {
  const navigate = useNavigate()
  const [dossier, setDossier] = useState(initial)
  const save = useSaveDossier()

  const onUpdate = (d: FlightDossier) => {
    setDossier(d)
    save.mutate(d)
  }

  return (
    <AppFrame>
      {/* App bar and dossier header stick together at the top. */}
      <div className="sticky top-0 z-50">
        <AppChrome isHome={false} compact />
        <DossierHeader
          dossier={dossier}
          tab={tab}
          // Re-clicking the active tab replaces the entry: one Back leaves the tab.
          onSetTab={(t) => navigate(`/dossier/${dossier.id}/${t}`, { replace: t === tab })}
          onUpdate={onUpdate}
          onDownload={() => downloadJson(dossierFileName(dossier), serializeDossier(dossier))}
        />
      </div>
      <main className="flex-1 overflow-auto w-full max-w-7xl mx-auto pb-16 md:pb-0">
        <DossierScreen dossier={dossier} activeTab={tab} onUpdate={onUpdate} />
      </main>
    </AppFrame>
  )
}
