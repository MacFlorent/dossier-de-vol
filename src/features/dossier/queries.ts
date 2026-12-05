import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { dossierRepository } from '@/lib/database'
import type { FlightDossier } from '@/types/dossier'

export const dossierKeys = {
  all: ['dossiers'] as const,
  detail: (id: string) => ['dossiers', id] as const,
}

export function useDossierList() {
  return useQuery({ queryKey: dossierKeys.all, queryFn: () => dossierRepository.list() })
}

/** `data` is `null` (not `undefined`) when the dossier does not exist: a query function may not return `undefined`. */
export function useDossier(id: string) {
  return useQuery({
    queryKey: dossierKeys.detail(id),
    queryFn: async () => (await dossierRepository.get(id)) ?? null,
  })
}

/**
 * Cache policy after a dossier is saved: the detail cache is written with the saved value rather
 * than invalidated, since a re-read could overwrite a keystroke made since. Only the list is
 * invalidated (`exact`, so the details are not refetched).
 */
function cacheSavedDossier(queryClient: QueryClient, saved: FlightDossier) {
  queryClient.setQueryData(dossierKeys.detail(saved.id), saved)
  return queryClient.invalidateQueries({ queryKey: dossierKeys.all, exact: true })
}

/** The open dossier is edited in local state and saved on every change. */
export function useSaveDossier() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (dossier: FlightDossier) => dossierRepository.save(dossier),
    onSuccess: (saved) => cacheSavedDossier(queryClient, saved),
  })
}

/**
 * Saves a dossier read from a file. Nothing is overwritten: when a dossier with the same id is
 * stored already, the imported one gets a new id. Resolves to the dossier as saved.
 */
export function useImportDossier() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (dossier: FlightDossier) => {
      const exists = (await dossierRepository.get(dossier.id)) !== undefined
      return dossierRepository.save(exists ? { ...dossier, id: crypto.randomUUID() } : dossier)
    },
    onSuccess: (saved) => cacheSavedDossier(queryClient, saved),
  })
}

export function useDeleteDossier() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => dossierRepository.delete(id),
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: dossierKeys.detail(id), exact: true })
      return queryClient.invalidateQueries({ queryKey: dossierKeys.all, exact: true })
    },
  })
}
