import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import type { DossierTab, FlightDossier } from '@/types'
import { downloadDossier, getAircraft, getDossier, saveDossier } from '@/lib/storage'
import { applyAircraftChange } from '@/lib/dossierTransforms'
import { AppChrome } from '@/components/AppChrome'
import { DossierScreen } from '@/screens/DossierScreen'
import { AppFrame } from './AppLayout'
import { useChromeNavigation } from './useChromeNavigation'

const DOSSIER_TABS: readonly DossierTab[] = ['branches', 'fuel', 'wb', 'perf']

function isDossierTab(tab: string | undefined): tab is DossierTab {
  return DOSSIER_TABS.includes(tab as DossierTab)
}

export function DossierRoute() {
  const { id = '', tab } = useParams()
  const navigate = useNavigate()
  const chromeNav = useChromeNavigation()

  // Loaded once per id; re-synchronised during render when the URL points to another dossier.
  const [loaded, setLoaded] = useState(() => ({ id, dossier: getDossier(id) }))
  if (loaded.id !== id) setLoaded({ id, dossier: getDossier(id) })
  const dossier = loaded.id === id ? loaded.dossier : null

  if (!isDossierTab(tab)) return <Navigate to={`/dossier/${id}/branches`} replace />

  if (!dossier) {
    return (
      <AppFrame>
        <AppChrome screen="dossier" dossier={null} dossierTab={tab} onSetTab={() => {}} {...chromeNav} />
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
      <AppChrome
        screen="dossier"
        dossier={dossier}
        dossierTab={tab}
        // Re-clicking the active tab replaces the entry: one Back leaves the tab.
        onSetTab={(t) => navigate(`/dossier/${id}/${t}`, { replace: t === tab })}
        {...chromeNav}
        onDownload={() => downloadDossier(dossier)}
        onUpdateName={(name) => onUpdate({ ...dossier, name, updatedAt: new Date().toISOString() })}
        onUpdateDate={(date) => onUpdate({ ...dossier, date, updatedAt: new Date().toISOString() })}
        onChangeAircraft={(newAircraftId) => {
          const newAircraft = getAircraft(newAircraftId)
          if (!newAircraft) return
          onUpdate(applyAircraftChange(dossier, newAircraft))
        }}
      />
      <main className="flex-1 overflow-auto w-full max-w-7xl mx-auto pb-16 md:pb-0">
        <DossierScreen dossier={dossier} activeTab={tab} onUpdate={onUpdate} />
      </main>
    </AppFrame>
  )
}
