import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MissingAircraftData } from '@/components/ui/MissingAircraftData'

describe('MissingAircraftData', () => {
  it('names the missing data', () => {
    render(<MissingAircraftData aircraftId="ac-1" what="masse et centrage" />)
    expect(screen.getByText('Données manquantes : masse et centrage.')).toBeInTheDocument()
  })

  it('links to the aircraft editor through the hash router', () => {
    render(<MissingAircraftData aircraftId="ac-1" what="masse et centrage" />)
    expect(screen.getByRole('link', { name: "Compléter l'avion" })).toHaveAttribute('href', '#/aircraft/ac-1')
  })
})
