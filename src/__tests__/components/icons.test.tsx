import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { PrintIcon, DownloadIcon, MapPinIcon, TrashIcon, CloseIcon, ChevronIcon, CompassIcon } from '../../components/ui/icons'

describe('icons', () => {
  it.each([
    ['PrintIcon', PrintIcon],
    ['DownloadIcon', DownloadIcon],
    ['MapPinIcon', MapPinIcon],
    ['TrashIcon', TrashIcon],
    ['CloseIcon', CloseIcon],
    ['ChevronIcon', ChevronIcon],
    ['CompassIcon', CompassIcon],
  ])('%s renders an aria-hidden svg', (_name, Icon) => {
    const { container } = render(<Icon />)
    const svg = container.querySelector('svg')
    expect(svg).toBeInTheDocument()
    expect(svg).toHaveAttribute('aria-hidden', 'true')
  })

  it('ChevronIcon rotates 180deg when direction is "up"', () => {
    const { container } = render(<ChevronIcon direction="up" />)
    expect(container.querySelector('svg')).toHaveStyle({ transform: 'rotate(180deg)' })
  })

  it('ChevronIcon does not rotate when direction is "down" (default)', () => {
    const { container } = render(<ChevronIcon />)
    expect(container.querySelector('svg')).not.toHaveStyle({ transform: 'rotate(180deg)' })
  })
})
