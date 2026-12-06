import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { aircraftRepository } from '@/lib/database'
import { FleetImportModal } from '@/features/aircraft/FleetImportModal'
import { renderWithRouter } from '@/__tests__/renderWithRouter'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { makeAircraft } from '@/__tests__/fixtures/aircraft'

beforeEach(resetDatabase)

describe('FleetImportModal', () => {
  it('unchecks existing aircraft by default and overwrites them when checked', async () => {
    const existing = await aircraftRepository.save(makeAircraft({ registration: 'F-OLD1', type: 'AAA' }))
    const incoming = [
      makeAircraft({ registration: 'f-old1', type: 'BBB' }),
      makeAircraft({ registration: 'F-NEW1' }),
    ]
    const onComplete = vi.fn()
    renderWithRouter(<FleetImportModal aircraft={incoming} onComplete={onComplete} onCancel={vi.fn()} />)

    const boxes = await screen.findAllByRole('checkbox')
    expect(boxes[0]).not.toBeChecked()
    expect(boxes[1]).toBeChecked()
    expect(screen.getByText('Existant ⚠')).toBeInTheDocument()

    await userEvent.click(boxes[0])
    await userEvent.click(screen.getByRole('button', { name: 'Importer 2 avions' }))

    await vi.waitFor(() => expect(onComplete).toHaveBeenCalled())
    const stored = await aircraftRepository.list()
    expect(stored).toHaveLength(2)
    expect((await aircraftRepository.get(existing.id))?.type).toBe('BBB')
  })

  it('calls onCancel', async () => {
    const onCancel = vi.fn()
    renderWithRouter(<FleetImportModal aircraft={[makeAircraft()]} onComplete={vi.fn()} onCancel={onCancel} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Annuler' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
