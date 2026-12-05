import { describe, it, expect } from 'vitest'
import { DOSSIER_TABS, isDossierTab } from '@/features/dossier/tabs'

describe('dossier tabs', () => {
  it('lists the four tabs in display order with their French labels', () => {
    expect(DOSSIER_TABS.map(t => t.label)).toEqual(['Vols', 'Carbu', 'M&C', 'Perf'])
  })

  it('isDossierTab accepts the tab keys and rejects anything else', () => {
    for (const t of DOSSIER_TABS) expect(isDossierTab(t.key)).toBe(true)
    expect(isDossierTab('dossier')).toBe(false)
    expect(isDossierTab('')).toBe(false)
    expect(isDossierTab(undefined)).toBe(false)
  })
})
