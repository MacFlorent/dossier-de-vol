import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import type { FlightDossier } from '@/types/dossier'
import { downloadDossier, getDossier, saveDossier } from '@/lib/storage'
import { DossierHeader } from '@/features/dossier/DossierHeader'
import { isDossierTab } from '@/features/dossier/tabs'
import { DossierScreen } from '@/screens/DossierScreen'
import { AppChrome } from './AppChrome'
import { AppFrame } from './AppLayout'

export function DossierRoute() {
  const { id = '', tab } = useParams()
  const navigate = useNavigate()

  // Loaded once per id; re-synchronised during render when the URL points to another dossier.
  const [loaded, setLoaded] = useState(() => ({ id, dossier: getDossier(id) }))
  if (loaded.id !== id) setLoaded({ id, dossier: getDossier(id) })
  const dossier = loaded.id === id ? loaded.dossier : null

  if (!isDossierTab(tab)) return <Navigate to={`/dossier/${id}/branches`} replace />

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
    setLoaded({ id, dossier: d })
    saveDossier(d)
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
          onDownload={() => downloadDossier(dossier)}
        />
      </div>
      <main className="flex-1 overflow-auto w-full max-w-7xl mx-auto pb-16 md:pb-0">
        <DossierScreen dossier={dossier} activeTab={tab} onUpdate={onUpdate} />
      </main>
    </AppFrame>
  )
}
