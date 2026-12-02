import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import 'leaflet/dist/leaflet.css'
import './index.css'
import { App } from './App'
import { initAerodromeDb } from './lib/icao/aerodromeDb'
import { createQueryClient } from '@/app/queryClient'
import { installGlobalErrorHandlers } from '@/app/errors/errorReporter'
import { ErrorBoundary } from '@/app/errors/ErrorBoundary'
import { ErrorBanner } from '@/app/errors/ErrorBanner'

initAerodromeDb()
installGlobalErrorHandlers()

const queryClient = createQueryClient()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ErrorBanner />
        <App />
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
)
