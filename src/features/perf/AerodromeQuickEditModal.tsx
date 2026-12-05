import { Modal } from '@/components/ui/Modal'
import { AerodromeEditForm } from '@/features/aerodromes/AerodromeEditForm'
import { findAerodrome, useAerodromeMap, useSaveAerodrome } from '@/features/aerodromes/queries'
import { AerodromeFactory } from '@/types/aerodrome'

interface Props {
  icao: string
  onClose: () => void
}

/**
 * Edits the aerodrome of a Perf tab. An ICAO missing from the base opens an empty form (no
 * position or elevation invented). Saving invalidates the aerodrome query: the tab shows the
 * new values.
 */
export function AerodromeQuickEditModal({ icao, onClose }: Props) {
  const { data: aerodromeMap, isError } = useAerodromeMap()
  const save = useSaveAerodrome()

  return (
    <Modal open onClose={onClose} title={`Aérodrome ${icao}`}>
      {aerodromeMap ? (
        // The form reads `initial` once: it is mounted only once the base is loaded.
        <AerodromeEditForm
          initial={findAerodrome(aerodromeMap, icao) ?? AerodromeFactory.empty(icao)}
          onSave={(a) => save.mutate(a, { onSuccess: onClose })}
          onCancel={onClose}
        />
      ) : isError ? (
        <p className="text-sm text-red">Base d'aérodromes indisponible.</p>
      ) : (
        <p className="text-muted text-sm">Chargement…</p>
      )}
    </Modal>
  )
}
