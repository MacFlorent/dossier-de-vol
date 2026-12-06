import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AerodromeWeatherCard } from '@/features/dossier/perf/AerodromeWeatherCard'
import type { TerrainPerfInputs } from '@/types/dossier'
import type { Runway } from '@/types/aerodrome'

const runways: Runway[] = [
  { ident: '09', headingMagDeg: 90, lengthFt: 3000, surface: 'hard', todaM: 900, ldaM: 850 },
  { ident: '27', headingMagDeg: 270, lengthFt: 3000, surface: 'hard', todaM: 900, ldaM: 850 },
]

function makeInputs(overrides: Partial<TerrainPerfInputs> = {}): TerrainPerfInputs {
  return { surface: 'hard', ...overrides }
}

const baseProps = { pa: 538, da: 600 }

describe('AerodromeWeatherCard', () => {
  it('has "Conditions" as its title', () => {
    render(<AerodromeWeatherCard {...baseProps} runways={runways} inputs={makeInputs()} onUpdate={vi.fn()} />)
    expect(screen.getByText('Conditions')).toBeInTheDocument()
  })

  it('shows the pressure and density altitude passed in', () => {
    render(<AerodromeWeatherCard {...baseProps} runways={runways} inputs={makeInputs()} onUpdate={vi.fn()} />)
    expect(screen.getByText('538 ft')).toBeInTheDocument()
    expect(screen.getByText('600 ft')).toBeInTheDocument()
  })

  it('auto-selects the best-headwind runway once both direction and speed are known', () => {
    const onUpdate = vi.fn()
    render(
      <AerodromeWeatherCard {...baseProps} runways={runways}
        inputs={makeInputs({ wind: { directionDeg: 270, speedKt: 0 } })}
        onUpdate={onUpdate} />
    )
    fireEvent.change(screen.getByLabelText(/force du vent/i), { target: { value: '20' } })
    expect(onUpdate).toHaveBeenCalledWith(expect.objectContaining({ selectedRunway: '27', surface: 'hard', todaM: 900, ldaM: 850 }))
  })

  it('does not re-select a runway once one was chosen manually, even if wind changes', async () => {
    const onUpdate = vi.fn()
    render(
      <AerodromeWeatherCard {...baseProps} runways={runways}
        inputs={makeInputs({ selectedRunway: '09', wind: { directionDeg: 270, speedKt: 20 } })}
        onUpdate={onUpdate} />
    )
    const speedInput = screen.getByLabelText(/force du vent/i)
    await userEvent.clear(speedInput)
    await userEvent.type(speedInput, '5')
    for (const call of onUpdate.mock.calls) {
      expect(call[0].selectedRunway).toBe('09')
    }
  })

  it('shows a manual wind-component fallback input when the aerodrome has no runways', () => {
    render(<AerodromeWeatherCard {...baseProps} runways={[]} inputs={makeInputs()} onUpdate={vi.fn()} />)
    expect(screen.getByLabelText(/vent \(kt\) — manuel/i)).toBeInTheDocument()
  })

  it('shows the standard atmosphere as hints in empty QNH and temperature fields', () => {
    render(<AerodromeWeatherCard {...baseProps} runways={runways} inputs={makeInputs()} onUpdate={vi.fn()} />)
    expect(screen.getByLabelText('QNH (hPa)')).toHaveValue('')
    expect(screen.getByLabelText('QNH (hPa)')).toHaveAttribute('placeholder', '1013')
    expect(screen.getByLabelText('Temp (°C)')).toHaveAttribute('placeholder', '15')
  })

  it('removes the QNH from the inputs when the field is cleared', async () => {
    const onUpdate = vi.fn()
    render(<AerodromeWeatherCard {...baseProps} runways={runways} inputs={makeInputs({ qnhHpa: 1020 })} onUpdate={onUpdate} />)
    await userEvent.clear(screen.getByLabelText('QNH (hPa)'))
    expect(onUpdate).toHaveBeenLastCalledWith({ surface: 'hard' })
  })

  it('stores a temperature of 0 and displays it', async () => {
    const onUpdate = vi.fn()
    render(<AerodromeWeatherCard {...baseProps} runways={runways} inputs={makeInputs()} onUpdate={onUpdate} />)
    const field = screen.getByLabelText('Temp (°C)')
    await userEvent.type(field, '0')
    expect(onUpdate).toHaveBeenLastCalledWith({ surface: 'hard', oatC: 0 })
    expect(field).toHaveValue('0')
  })

  it('refuses a QNH out of bounds', async () => {
    const onUpdate = vi.fn()
    render(<AerodromeWeatherCard {...baseProps} runways={runways} inputs={makeInputs()} onUpdate={onUpdate} />)
    await userEvent.type(screen.getByLabelText('QNH (hPa)'), '2000')
    expect(onUpdate).not.toHaveBeenCalledWith(expect.objectContaining({ qnhHpa: 2000 }))
    expect(screen.getByText('Nombre ≤ 1100 attendu')).toBeInTheDocument()
  })

  it('keeps the wind sign hint visible while a manual headwind is typed', async () => {
    render(<AerodromeWeatherCard {...baseProps} runways={[]} inputs={makeInputs()} onUpdate={vi.fn()} />)
    await userEvent.type(screen.getByLabelText(/vent [(]kt[)] — manuel/i), '5')
    expect(screen.getByText('+face / −arrière')).toBeInTheDocument()
  })
})
