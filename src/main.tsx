import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import 'leaflet/dist/leaflet.css'
import './index.css'
import { App } from './App'
import { createQueryClient } from '@/app/queryClient'
import { installGlobalErrorHandlers } from '@/app/errors/errorReporter'
import { ErrorBoundary } from '@/app/errors/ErrorBoundary'
import { ErrorBanner } from '@/app/errors/ErrorBanner'

installGlobalErrorHandlers()

// ancienne base d'aérodromes, remplacée par IndexedDB ; supprimable après quelques versions
localStorage.removeItem('dossier-de-vol:aerodromes_v2')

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
