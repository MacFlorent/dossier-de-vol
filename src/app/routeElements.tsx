import { useMemo } from 'react'
import { Navigate, useParams, useRouteError, useSearchParams } from 'react-router'
import { duplicateAircraft, getAircraft } from '@/lib/storage'
import { AircraftEditorScreen } from '@/screens/AircraftEditorScreen'

/** `/aircraft/new[?duplicate=<id>]`: creation, optionally prefilled with a copy of an existing aircraft. */
export function NewAircraftRoute() {
  const [searchParams] = useSearchParams()
  const duplicateId = searchParams.get('duplicate')
  // Keyed on the source id so a fresh form (and a fresh copy id) is built when it changes.
  return <NewAircraftEditor key={duplicateId ?? ''} duplicateId={duplicateId} />
}

function NewAircraftEditor({ duplicateId }: { duplicateId: string | null }) {
  const prefill = useMemo(() => {
    const source = duplicateId ? getAircraft(duplicateId) : null
    return source ? duplicateAircraft(source) : undefined
  }, [duplicateId])
  return <AircraftEditorScreen editingAircraftId={null} prefillAircraft={prefill} />
}

/** `/aircraft/:id`: edition of an existing aircraft. */
export function EditAircraftRoute() {
  const { id = '' } = useParams()
  return <AircraftEditorScreen key={id} editingAircraftId={id} />
}

/** `/dossier/:id`: the bare dossier URL opens the first tab. */
export function DossierIndexRedirect() {
  const { id = '' } = useParams()
  return <Navigate to={`/dossier/${id}/branches`} replace />
}

/** Root route error boundary: hands route render errors over to the app `ErrorBoundary`. */
export function RethrowRouteError(): never {
  throw useRouteError()
}
