import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { TimelineDot } from '../../components/ui/TimelineDot'

describe('TimelineDot', () => {
  it('renders a dot with the given color', () => {
    render(<TimelineDot color="var(--color-route)" connected={false} />)
    // jsdom 31 no longer resolves var() in toHaveStyle; check the inline style value directly.
    expect(screen.getByTestId('segment-timeline-dot').style.backgroundColor).toBe('var(--color-route)')
  })

  it('does not render a connecting line when not connected', () => {
    render(<TimelineDot color="var(--color-route)" connected={false} />)
    expect(screen.queryByTestId('segment-timeline-line')).not.toBeInTheDocument()
  })

  it('renders a connecting line with the same color when connected', () => {
    render(<TimelineDot color="var(--color-amber)" connected={true} />)
    // jsdom 31 no longer resolves var() in toHaveStyle; check the inline style value directly.
    expect(screen.getByTestId('segment-timeline-line').style.backgroundColor).toBe('var(--color-amber)')
  })
})
