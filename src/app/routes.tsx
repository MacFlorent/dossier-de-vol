import { Navigate, type RouteObject } from 'react-router'
import { HomeScreen } from '@/screens/HomeScreen'
import { AircraftScreen } from '@/features/fleet/AircraftScreen'
import { AerodromeScreen } from '@/features/aerodromes/AerodromeScreen'
import { AppLayout } from './AppLayout'
import { DossierRoute } from './DossierRoute'
import { DossierIndexRedirect, EditAircraftRoute, NewAircraftRoute } from './routeElements'

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <HomeScreen /> },
      { path: '/aircraft', element: <AircraftScreen /> },
      { path: '/aircraft/new', element: <NewAircraftRoute /> },
      { path: '/aircraft/:id', element: <EditAircraftRoute /> },
      { path: '/aerodromes', element: <AerodromeScreen /> },
    ],
  },
  { path: '/dossier/:id', element: <DossierIndexRedirect /> },
  { path: '/dossier/:id/:tab', element: <DossierRoute /> },
  { path: '*', element: <Navigate to="/" replace /> },
]
