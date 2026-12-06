import { useState } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NumberInput, OptionalNumberInput } from '@/components/ui/NumberInput'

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

  it('refuses a value above max', async () => {
    const spy = vi.fn()
    render(<NumberInput label="Taxi" value={10} max={60} onValueChange={spy} />)
    const input = screen.getByLabelText('Taxi')
    await userEvent.clear(input)
    await userEvent.type(input, '61')
    expect(spy).not.toHaveBeenCalledWith(61)
    expect(screen.getByText('Nombre ≤ 60 attendu')).toBeInTheDocument()
  })
})

function OptionalHost({ initial, max, spy }: { initial: number | undefined; max?: number; spy: (v: number | undefined) => void }) {
  const [value, setValue] = useState(initial)
  return (
    <OptionalNumberInput
      label="Charge"
      value={value}
      max={max}
      onValueChange={v => { spy(v); setValue(v) }}
    />
  )
}

describe('OptionalNumberInput', () => {
  it('commits undefined when the field is emptied, without error', async () => {
    const spy = vi.fn()
    render(<OptionalHost initial={10} spy={spy} />)
    const input = screen.getByLabelText('Charge')
    await userEvent.clear(input)
    expect(spy).toHaveBeenLastCalledWith(undefined)
    expect(input).toHaveValue('')
    expect(screen.queryByText(/attendu/)).not.toBeInTheDocument()
  })

  it('keeps a blank field blank on blur when the stored value is undefined', async () => {
    render(<OptionalHost initial={undefined} spy={vi.fn()} />)
    const input = screen.getByLabelText('Charge')
    await userEvent.click(input)
    await userEvent.tab()
    expect(input).toHaveValue('')
  })

  it.each(['abc', '-5'])('does not commit %s and shows the error', async text => {
    const spy = vi.fn()
    render(<OptionalHost initial={10} spy={spy} />)
    const input = screen.getByLabelText('Charge')
    await userEvent.clear(input)
    spy.mockClear()
    await userEvent.type(input, text)
    expect(spy).not.toHaveBeenCalledWith(expect.any(Number))
    expect(screen.getByText('Nombre ≥ 0 attendu')).toBeInTheDocument()
  })

  it('restores the stored value on blur after an invalid entry', async () => {
    render(<OptionalHost initial={10} spy={vi.fn()} />)
    const input = screen.getByLabelText('Charge')
    // Pas de clear : vider enregistrerait undefined. « 10abc » est invalide, 10 reste enregistré.
    await userEvent.type(input, 'abc')
    expect(screen.getByText('Nombre ≥ 0 attendu')).toBeInTheDocument()
    await userEvent.tab()
    expect(input).toHaveValue('10')
    expect(screen.queryByText(/attendu/)).not.toBeInTheDocument()
  })

  it('restores an empty field on blur when the stored value is undefined', async () => {
    render(<OptionalHost initial={undefined} spy={vi.fn()} />)
    const input = screen.getByLabelText('Charge')
    await userEvent.type(input, 'abc')
    await userEvent.tab()
    expect(input).toHaveValue('')
  })

  it('refuses a value above max and accepts max itself', async () => {
    const spy = vi.fn()
    render(<OptionalHost initial={10} max={110} spy={spy} />)
    const input = screen.getByLabelText('Charge')
    await userEvent.clear(input)
    spy.mockClear()
    await userEvent.type(input, '120')
    expect(spy).not.toHaveBeenCalledWith(120)
    expect(screen.getByText('Nombre ≤ 110 attendu')).toBeInTheDocument()
    await userEvent.clear(input)
    await userEvent.type(input, '110')
    expect(spy).toHaveBeenLastCalledWith(110)
    expect(screen.queryByText(/attendu/)).not.toBeInTheDocument()
  })

  it('resyncs when the value prop changes, including to undefined', () => {
    const { rerender } = render(<OptionalNumberInput label="Charge" value={10} onValueChange={vi.fn()} />)
    rerender(<OptionalNumberInput label="Charge" value={25} onValueChange={vi.fn()} />)
    expect(screen.getByLabelText('Charge')).toHaveValue('25')
    rerender(<OptionalNumberInput label="Charge" value={undefined} onValueChange={vi.fn()} />)
    expect(screen.getByLabelText('Charge')).toHaveValue('')
  })
})
