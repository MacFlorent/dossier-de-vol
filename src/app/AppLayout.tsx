import type { ReactNode } from 'react'
import { Outlet, useLocation } from 'react-router'
import type { Screen } from '@/types'
import { AppChrome } from '@/components/AppChrome'
import { useChromeNavigation } from './useChromeNavigation'

/** Maps a router pathname to the legacy `Screen` value still consumed by `AppChrome`. */
// eslint-disable-next-line react-refresh/only-export-components -- Screen bridge kept next to its only consumer until AppChrome migrates
export function screenFromPath(pathname: string): Screen {
  if (pathname === '/aircraft') return 'aircraft-db'
  if (pathname.startsWith('/aircraft/')) return 'aircraft-editor'
  if (pathname === '/aerodromes') return 'aerodrome-db'
  if (pathname.startsWith('/dossier/')) return 'dossier'
  return 'home'
}

/** Page frame shared by every route: full-height column on the app background. */
export function AppFrame({ children }: { children: ReactNode }) {
  return <div className="min-h-screen flex flex-col bg-app">{children}</div>
}

export function AppLayout() {
  const { pathname } = useLocation()
  const chromeNav = useChromeNavigation()
  return (
    <AppFrame>
      <AppChrome
        screen={screenFromPath(pathname)}
        dossier={null}
        dossierTab="branches"
        onSetTab={() => {}}
        {...chromeNav}
      />
      <main className="flex-1 overflow-auto w-full max-w-7xl mx-auto">
        <Outlet />
      </main>
    </AppFrame>
  )
}
