import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AerodromeTerrainCard } from '@/features/dossier/perf/AerodromeTerrainCard'
import type { TerrainPerfInputs } from '@/types/dossier'
import type { Runway } from '@/types/aerodrome'

const runways: Runway[] = [
  { ident: '09', headingMagDeg: 90, lengthFt: 3000, surface: 'hard', todaM: 900, ldaM: 850 },
  { ident: '27', headingMagDeg: 270, lengthFt: 3000, surface: 'hard', todaM: 900, ldaM: 850 },
]

function makeInputs(overrides: Partial<TerrainPerfInputs> = {}): TerrainPerfInputs {
  return { surface: 'hard', ...overrides }
}

const baseProps = { title: 'LFPN — Toussus-le-Noble', aerodromeElevationFt: 538 }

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

  it('shows the aerodrome elevation as a hint in the empty elevation field', () => {
    render(<AerodromeTerrainCard {...baseProps} runways={runways} inputs={makeInputs()} onUpdate={vi.fn()} onEditReferential={vi.fn()} />)
    expect(screen.getByLabelText('Élév. (ft)')).toHaveValue('')
    expect(screen.getByLabelText('Élév. (ft)')).toHaveAttribute('placeholder', '538')
  })

  it('stores the entered TODA and removes it when cleared', async () => {
    const onUpdate = vi.fn()
    render(<AerodromeTerrainCard {...baseProps} runways={runways} inputs={makeInputs({ todaM: 900 })} onUpdate={onUpdate} onEditReferential={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('TODA (m)'), '5')
    expect(onUpdate).toHaveBeenLastCalledWith({ surface: 'hard', todaM: 9005 })
    await userEvent.clear(screen.getByLabelText('TODA (m)'))
    expect(onUpdate).toHaveBeenLastCalledWith({ surface: 'hard' })
  })

  it('refuses an elevation out of bounds', async () => {
    const onUpdate = vi.fn()
    render(<AerodromeTerrainCard {...baseProps} runways={runways} inputs={makeInputs()} onUpdate={onUpdate} onEditReferential={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Élév. (ft)'), '99999')
    expect(onUpdate).not.toHaveBeenCalledWith(expect.objectContaining({ elevationFt: 99999 }))
    expect(screen.getByText('Nombre ≤ 15000 attendu')).toBeInTheDocument()
  })

  describe('active runway warning', () => {
    const wind = { directionDeg: 270, speedKt: 20 }
    const renderCard = (rw: Runway[], inputs: TerrainPerfInputs) =>
      render(<AerodromeTerrainCard {...baseProps} runways={rw} inputs={inputs} onUpdate={vi.fn()} onEditReferential={vi.fn()} />)

    it('is shown when a wind is set, runways exist and none is selected', () => {
      renderCard(runways, makeInputs({ wind }))
      expect(screen.getByText('Choisir une piste active')).toBeInTheDocument()
    })

    it('is hidden once a runway is selected', () => {
      renderCard(runways, makeInputs({ wind, selectedRunway: '27' }))
      expect(screen.queryByText('Choisir une piste active')).not.toBeInTheDocument()
    })

    it('is hidden without wind', () => {
      renderCard(runways, makeInputs())
      expect(screen.queryByText('Choisir une piste active')).not.toBeInTheDocument()
    })

    it('is hidden when the aerodrome has no runways', () => {
      renderCard([], makeInputs({ wind }))
      expect(screen.queryByText('Choisir une piste active')).not.toBeInTheDocument()
    })
  })
})
