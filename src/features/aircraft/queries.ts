import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { aircraftRepository } from '@/lib/database'
import { mergeFleet } from '@/features/aircraft/fleetFile'
import type { Aircraft } from '@/types/aircraft'

export const aircraftKeys = {
  all: ['aircraft'] as const,
  detail: (id: string) => ['aircraft', id] as const,
}

export function useAircraftList() {
  return useQuery({ queryKey: aircraftKeys.all, queryFn: () => aircraftRepository.list() })
}

/** `data` is `null` for an unknown id: TanStack Query forbids `undefined` as query data. */
export function useAircraft(id: string) {
  return useQuery({
    queryKey: aircraftKeys.detail(id),
    queryFn: async () => (await aircraftRepository.get(id)) ?? null,
  })
}

export function useSaveAircraft() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (aircraft: Aircraft) => aircraftRepository.save(aircraft),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aircraftKeys.all }),
  })
}

export function useDeleteAircraft() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => aircraftRepository.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aircraftKeys.all }),
  })
}

/** Merges the selected aircraft into the stored fleet (all-or-nothing). */
export function useImportFleet() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (selected: Aircraft[]) => {
      const { toSave, added, updated } = mergeFleet(await aircraftRepository.list(), selected)
      await aircraftRepository.saveMany(toSave)
      return { added, updated }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aircraftKeys.all }),
  })
}
