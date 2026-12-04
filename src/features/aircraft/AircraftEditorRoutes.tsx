import { Link, useParams, useSearchParams } from 'react-router'
import { aircraftLabel } from '@/lib/aircraft'
import { AircraftFactory } from '@/types/aircraft'
import { AircraftEditor } from './AircraftEditor'
import { useAircraft } from './queries'

function NotFound({ failed = false }: { failed?: boolean }) {
  return (
    <div className="p-6 max-w-3xl mx-auto">
      {/* A failed query is not a missing aircraft: the global banner reports the error itself. */}
      <p className="text-muted mb-3">{failed ? "Impossible de charger l'avion" : 'Avion introuvable'}</p>
      <Link to="/aircraft" className="text-amber text-sm">Retour à la flotte</Link>
    </div>
  )
}

function Loading() {
  return <p className="p-6 text-muted">Chargement…</p>
}

/** `/aircraft/new[?duplicate=<id>]`: creation, optionally prefilled with a copy of an existing aircraft. */
export function NewAircraftRoute() {
  const [searchParams] = useSearchParams()
  const duplicateId = searchParams.get('duplicate')
  // Keyed on the source: a different source rebuilds the form (and its fresh id).
  return duplicateId === null ? (
    <AircraftEditor key="new" initial={AircraftFactory.empty()} mode="new" />
  ) : (
    <DuplicateAircraftEditor key={duplicateId} sourceId={duplicateId} />
  )
}

function DuplicateAircraftEditor({ sourceId }: { sourceId: string }) {
  const { data: source, isPending, isError } = useAircraft(sourceId)
  if (isPending) return <Loading />
  if (isError) return <NotFound failed />
  if (!source) return <NotFound />
  // Everything but the id and the registration.
  const copy = { ...source, id: crypto.randomUUID(), registration: '' }
  return <AircraftEditor initial={copy} mode="duplicate" sourceLabel={aircraftLabel(source)} />
}

/** `/aircraft/:id`: edition of an existing aircraft. */
export function EditAircraftRoute() {
  const { id = '' } = useParams()
  const { data: aircraft, isPending, isError } = useAircraft(id)
  if (isPending) return <Loading />
  if (isError) return <NotFound failed />
  if (!aircraft) return <NotFound />
  return <AircraftEditor key={id} initial={aircraft} mode="edit" />
}
