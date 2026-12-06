import { useState } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NumberInput } from '@/components/ui/NumberInput'

// Hôte : garde la valeur dans un useState, comme le ferait le parent.
function Host({ initial, min, spy }: { initial: number; min?: number; spy: (v: number) => void }) {
  const [value, setValue] = useState(initial)
  return (
    <NumberInput
      label="Taxi"
      value={value}
      min={min}
      onValueChange={v => { spy(v); setValue(v) }}
    />
  )
}

describe('NumberInput', () => {
  it('commits a decimal comma value and keeps the intermediate text', async () => {
    const spy = vi.fn()
    render(<Host initial={10} spy={spy} />)
    const input = screen.getByLabelText('Taxi')
    await userEvent.clear(input)
    await userEvent.type(input, '12,')
    expect(input).toHaveValue('12,')
    await userEvent.type(input, '5')
    expect(input).toHaveValue('12,5')
    expect(spy).toHaveBeenLastCalledWith(12.5)
  })

  it('does not commit an empty field and shows the error', async () => {
    const spy = vi.fn()
    render(<Host initial={10} spy={spy} />)
    const input = screen.getByLabelText('Taxi')
    await userEvent.clear(input)
    expect(spy).not.toHaveBeenCalled()
    expect(input).toHaveValue('')
    expect(screen.getByText('Nombre ≥ 0 attendu')).toBeInTheDocument()
  })

  it.each(['abc', '-5'])('does not commit %s and shows the error', async text => {
    const spy = vi.fn()
    render(<Host initial={10} spy={spy} />)
    const input = screen.getByLabelText('Taxi')
    await userEvent.clear(input)
    await userEvent.type(input, text)
    expect(spy).not.toHaveBeenCalled()
    expect(screen.getByText('Nombre ≥ 0 attendu')).toBeInTheDocument()
  })

  it('does not commit an overflowing value', async () => {
    const spy = vi.fn()
    render(<Host initial={10} spy={spy} />)
    const input = screen.getByLabelText('Taxi')
    await userEvent.clear(input)
    await userEvent.type(input, '1e999')
    // Les préfixes finis (« 1 », « 1e9 »…) sont valides ; l'infini ne l'est jamais.
    expect(spy).not.toHaveBeenCalledWith(Infinity)
    expect(screen.getByText('Nombre ≥ 0 attendu')).toBeInTheDocument()
  })

  it('restores the saved value on blur after an invalid entry', async () => {
    render(<Host initial={10} spy={vi.fn()} />)
    const input = screen.getByLabelText('Taxi')
    await userEvent.clear(input)
    await userEvent.type(input, 'abc')
    await userEvent.tab()
    expect(input).toHaveValue('10')
    expect(screen.queryByText('Nombre ≥ 0 attendu')).not.toBeInTheDocument()
  })

  it('resyncs when the value prop changes', () => {
    const { rerender } = render(<NumberInput label="Taxi" value={10} onValueChange={vi.fn()} />)
    rerender(<NumberInput label="Taxi" value={25} onValueChange={vi.fn()} />)
    expect(screen.getByLabelText('Taxi')).toHaveValue('25')
  })

  it('accepts a negative value when min allows it', async () => {
    const spy = vi.fn()
    render(<Host initial={10} min={-10} spy={spy} />)
    const input = screen.getByLabelText('Taxi')
    await userEvent.clear(input)
    await userEvent.type(input, '-5')
    expect(spy).toHaveBeenLastCalledWith(-5)
    expect(screen.queryByText(/attendu/)).not.toBeInTheDocument()
  })
})
