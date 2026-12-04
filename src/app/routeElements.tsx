import { Navigate, useParams, useRouteError } from 'react-router'

/** `/dossier/:id`: the bare dossier URL opens the first tab. */
export function DossierIndexRedirect() {
  const { id = '' } = useParams()
  return <Navigate to={`/dossier/${id}/branches`} replace />
}

/** Root route error boundary: hands route render errors over to the app `ErrorBoundary`. */
export function RethrowRouteError(): never {
  throw useRouteError()
}
