import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AerodromeTerrainCard } from '../../features/perf/AerodromeTerrainCard'
import type { TerrainPerfInputs } from '@/types/dossier'
import type { Runway } from '@/types/aerodrome'

const runways: Runway[] = [
  { ident: '09', headingMagDeg: 90, lengthFt: 3000, surface: 'hard', todaM: 900, ldaM: 850 },
  { ident: '27', headingMagDeg: 270, lengthFt: 3000, surface: 'hard', todaM: 900, ldaM: 850 },
]

function makeInputs(overrides: Partial<TerrainPerfInputs> = {}): TerrainPerfInputs {
  return { surface: 'hard', ...overrides }
}

const baseProps = { title: 'LFPN — Toussus-le-Noble', elevation: 538 }

describe('AerodromeTerrainCard', () => {
  it('shows the given title', () => {
    render(<AerodromeTerrainCard {...baseProps} runways={runways} inputs={makeInputs()} onUpdate={vi.fn()} onEditReferential={vi.fn()} />)
    expect(screen.getByText('LFPN — Toussus-le-Noble')).toBeInTheDocument()
  })

  it('shows headwind and crosswind components on each runway button once wind is set', () => {
    render(
      <AerodromeTerrainCard {...baseProps} runways={runways}
        inputs={makeInputs({ wind: { directionDeg: 270, speedKt: 20 } })}
        onUpdate={vi.fn()} onEditReferential={vi.fn()} />
    )
    expect(screen.getByText(/27.*270°.*\+20kt face.*0kt trav\./)).toBeInTheDocument()
  })

  it('clicking a runway button selects it manually', async () => {
    const onUpdate = vi.fn()
    render(<AerodromeTerrainCard {...baseProps} runways={runways} inputs={makeInputs()} onUpdate={onUpdate} onEditReferential={vi.fn()} />)
    await userEvent.click(screen.getByText(/^09/))
    expect(onUpdate).toHaveBeenCalledWith(expect.objectContaining({ selectedRunway: '09', surface: 'hard', todaM: 900, ldaM: 850 }))
  })

  it('does not store a headwind when a runway is selected', async () => {
    const onUpdate = vi.fn()
    render(<AerodromeTerrainCard {...baseProps} runways={runways}
      inputs={makeInputs({ wind: { directionDeg: 270, speedKt: 20 } })} onUpdate={onUpdate} onEditReferential={vi.fn()} />)
    await userEvent.click(screen.getByText(/^27/))
    expect(onUpdate).toHaveBeenCalledOnce()
    expect(onUpdate.mock.calls[0][0]).not.toHaveProperty('windKt')
    expect(onUpdate.mock.calls[0][0]).not.toHaveProperty('manualHeadwindKt')
  })

  it('calls onEditReferential when the edit icon is clicked', async () => {
    const onEditReferential = vi.fn()
    render(<AerodromeTerrainCard {...baseProps} runways={runways} inputs={makeInputs()} onUpdate={vi.fn()} onEditReferential={onEditReferential} />)
    await userEvent.click(screen.getByLabelText(/éditer référentiel/i))
    expect(onEditReferential).toHaveBeenCalledOnce()
  })
})
