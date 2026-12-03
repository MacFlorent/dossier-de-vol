import { useEffect, useState } from 'react'
import { subscribeToErrors, type ReportedError } from '@/app/errors/errorReporter'

export function ErrorBanner() {
  const [current, setCurrent] = useState<ReportedError | null>(null)

  useEffect(
    () =>
      subscribeToErrors(reported => {
        // Les erreurs de rendu sont gérées par l'écran de repli de l'ErrorBoundary.
        if (reported.source !== 'render') setCurrent(reported)
      }),
    [],
  )

  if (!current) return null

  return (
    <div
      role="alert"
      className="fixed top-0 inset-x-0 z-50 flex items-center justify-between gap-4 bg-card border-b border-red text-red px-4 py-2 text-sm"
    >
      <span className="break-words">{current.error.message}</span>
      <button
        type="button"
        onClick={() => setCurrent(null)}
        className="text-muted hover:text-ink text-xs font-medium"
      >
        Fermer
      </button>
    </div>
  )
}
