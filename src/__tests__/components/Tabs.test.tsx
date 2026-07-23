import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TabBar } from '../../components/ui/Tabs'

const tabs = [{ key: 'a', label: 'Vols' }, { key: 'b', label: 'Carbu' }]

describe('TabBar', () => {
  it('renders a button per tab and calls onChange when clicked', async () => {
    const onChange = vi.fn()
    render(<TabBar tabs={tabs} active="a" onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'Carbu' }))
    expect(onChange).toHaveBeenCalledWith('b')
  })

  it('renders a badge next to the tab label when provided', () => {
    render(<TabBar tabs={[{ key: 'a', label: 'Vols', badge: 2 }]} active="a" onChange={vi.fn()} />)
    expect(screen.getByText('2')).toBeInTheDocument()
  })

  it('gives the active tab a filled pill instead of an underline', () => {
    render(<TabBar tabs={tabs} active="a" onChange={vi.fn()} />)
    const active = screen.getByRole('button', { name: 'Vols' })
    expect(active).not.toHaveClass('border-b-2')
    expect(active.className).toMatch(/bg-\[var\(--amber\)\]/)
  })
})
