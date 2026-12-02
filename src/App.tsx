import { useState } from 'react'
import { createHashRouter, RouterProvider } from 'react-router'
import { routes } from '@/app/routes'

export function App() {
  // Created on mount (not at module load) so the router reads the hash current at that time.
  const [router] = useState(() => createHashRouter(routes))
  return <RouterProvider router={router} />
}
