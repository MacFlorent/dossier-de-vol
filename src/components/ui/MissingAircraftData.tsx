import { Card } from '@/components/ui/Card'

interface Props {
  aircraftId: string
  /** What is missing, in French, e.g. "masse et centrage". */
  what: string
}

/**
 * Shown in place of a computation when the dossier's aircraft lacks the data it needs.
 * A plain `<a>` (not a router `Link`): the app uses a HashRouter, so `#/aircraft/<id>` is
 * enough, and the component renders without a router context.
 */
export function MissingAircraftData({ aircraftId, what }: Props) {
  return (
    <Card padding="sm" className="border-amber/50 bg-amber/5">
      <p className="text-sm text-ink">Données manquantes : {what}.</p>
      <a href={`#/aircraft/${aircraftId}`} className="text-sm text-amber underline">
        Compléter l'avion
      </a>
    </Card>
  )
}
