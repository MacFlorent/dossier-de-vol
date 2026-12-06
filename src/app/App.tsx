import { useLayoutEffect, useState } from 'react'
import { createHashRouter, RouterProvider } from 'react-router'
import { routes } from '@/app/routes'

type Router = ReturnType<typeof createHashRouter>

export function App() {
  const [router, setRouter] = useState<Router | null>(null)

  // The router is created and disposed by the same effect (it listens to window history events).
  // Creating it in useState and disposing it in an effect cleanup breaks under StrictMode: the
  // simulated unmount would dispose the router still in use. Created on mount, not at module
  // load, so it reads the hash current at that time (e.g. after the ErrorBoundary's "home" reset).
  // Layout effect: the state update is applied before the first paint, so no blank frame.
  useLayoutEffect(() => {
    const created = createHashRouter(routes)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the router is an external resource owned by this effect
    setRouter(created)
    return () => created.dispose()
  }, [])

  return router ? <RouterProvider router={router} /> : null
}
