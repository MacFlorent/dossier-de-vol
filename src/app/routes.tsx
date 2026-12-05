import { Navigate, type RouteObject } from 'react-router'
import { HomeScreen } from '@/features/home/HomeScreen'
import { AircraftList } from '@/features/aircraft/AircraftList'
import { EditAircraftRoute, NewAircraftRoute } from '@/features/aircraft/AircraftEditorRoutes'
import { AerodromeList } from '@/features/aerodromes/AerodromeList'
import { DossierRoute } from '@/features/dossier/DossierRoute'
import { AppLayout } from './AppLayout'
import { DossierIndexRedirect, RethrowRouteError } from './routeElements'

export const routes: RouteObject[] = [
  {
    // Pathless root: without it, React Router catches route render errors itself and shows
    // its own (English) error page. Its ErrorBoundary rethrows, so the error reaches the app
    // ErrorBoundary (src/main.tsx), which reports it and shows the French fallback.
    ErrorBoundary: RethrowRouteError,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <HomeScreen /> },
          { path: '/aircraft', element: <AircraftList /> },
          { path: '/aircraft/new', element: <NewAircraftRoute /> },
          { path: '/aircraft/:id', element: <EditAircraftRoute /> },
          { path: '/aerodromes', element: <AerodromeList /> },
        ],
      },
      { path: '/dossier/:id', element: <DossierIndexRedirect /> },
      { path: '/dossier/:id/:tab', element: <DossierRoute /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]
