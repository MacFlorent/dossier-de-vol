/** Tabs of an open dossier, in display order. */
export type DossierTab = 'branches' | 'fuel' | 'wb' | 'perf'

export const DOSSIER_TABS: readonly { key: DossierTab; label: string }[] = [
  { key: 'branches', label: 'Vols' },
  { key: 'fuel', label: 'Carbu' },
  { key: 'wb', label: 'M&C' },
  { key: 'perf', label: 'Perf' },
]

/** True when `v` (typically a URL segment) names a dossier tab. */
export function isDossierTab(v: string | undefined): v is DossierTab {
  return DOSSIER_TABS.some(t => t.key === v)
}
