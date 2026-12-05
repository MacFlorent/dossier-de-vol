import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import type { FlightDossier } from '@/types/dossier'
import { downloadJson } from '@/utils/downloadJson'
import { useDossier, useSaveDossier } from '@/features/dossier/queries'
import { dossierFileName, serializeDossier } from '@/features/dossier/dossierFile'
import { DossierHeader } from '@/features/dossier/DossierHeader'
import { isDossierTab } from '@/features/dossier/tabs'
import { DossierScreen } from '@/screens/DossierScreen'
import { AppChrome } from './AppChrome'
import { AppFrame } from './AppLayout'

export function DossierRoute() {
  const { id = '', tab } = useParams()
  const navigate = useNavigate()

  const { data: stored, isPending } = useDossier(id)
  const saveDossier = useSaveDossier()
  // The dossier being edited lives in local state, saved on every change: a re-read of the
  // database never overwrites a keystroke. It only counts while the URL points to it.
  const [edited, setEdited] = useState<FlightDossier | null>(null)
  const dossier = edited?.id === id ? edited : stored

  if (!isDossierTab(tab)) return <Navigate to={`/dossier/${id}/branches`} replace />

  if (isPending && !dossier) {
    return (
      <AppFrame>
        <AppChrome isHome={false} />
        <main className="flex-1 w-full max-w-7xl mx-auto p-6 text-center">
          <p className="text-muted text-sm">Chargement…</p>
        </main>
      </AppFrame>
    )
  }

  if (!dossier) {
    return (
      <AppFrame>
        <AppChrome isHome={false} />
        <main className="flex-1 w-full max-w-7xl mx-auto p-6 text-center">
          <p className="text-ink mb-4">Dossier introuvable</p>
          <Link to="/" className="text-amber underline">Retour à l'accueil</Link>
        </main>
      </AppFrame>
    )
  }

  const onUpdate = (d: FlightDossier) => {
    setEdited(d)
    saveDossier.mutate(d)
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
          onSetTab={(t) => navigate(`/dossier/${id}/${t}`, { replace: t === tab })}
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
