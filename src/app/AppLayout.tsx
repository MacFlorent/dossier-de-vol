import type { ReactNode } from 'react'
import { Outlet, useLocation } from 'react-router'
import { AppChrome } from './AppChrome'

/** Page frame shared by every route: full-height column on the app background. */
export function AppFrame({ children }: { children: ReactNode }) {
  return <div className="min-h-screen flex flex-col bg-app">{children}</div>
}

export function AppLayout() {
  const { pathname } = useLocation()
  return (
    <AppFrame>
      <AppChrome isHome={pathname === '/'} />
      <main className="flex-1 overflow-auto w-full max-w-7xl mx-auto">
        <Outlet />
      </main>
    </AppFrame>
  )
}
