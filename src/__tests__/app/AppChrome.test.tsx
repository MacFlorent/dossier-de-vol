import { describe, it, expect } from 'vitest'
import { screen, fireEvent } from '@testing-library/react'
import { AppChrome } from '@/app/AppChrome'
import { renderWithRouter } from '@/__tests__/renderWithRouter'

describe('AppChrome — top bar', () => {
  it('shows the tagline and no top bar border when not compact', () => {
    const { container } = renderWithRouter(<AppChrome isHome={false} />)
    const topBar = container.querySelector('header > div')
    expect(topBar).not.toBeNull()
    expect(topBar).not.toHaveClass('border-b')
    expect(screen.getByText('préparation de vol VFR')).toBeInTheDocument()
  })

  it('hides the tagline and adds the top bar border when compact', () => {
    const { container } = renderWithRouter(<AppChrome isHome={false} compact />)
    expect(container.querySelector('header > div')).toHaveClass('border-b')
    expect(screen.queryByText('préparation de vol VFR')).not.toBeInTheDocument()
  })

  it('is sticky when not compact', () => {
    const { container } = renderWithRouter(<AppChrome isHome />)
    expect(container.querySelector('header')).toHaveClass('sticky')
  })

  it('is not sticky when compact: the wrapper around it and the dossier header is', () => {
    const { container } = renderWithRouter(<AppChrome isHome={false} compact />)
    expect(container.querySelector('header')).not.toHaveClass('sticky')
  })

  it('does not render the dossier identity block nor the mobile tab bar', () => {
    renderWithRouter(<AppChrome isHome />)
    expect(screen.queryByRole('button', { name: 'Changer' })).not.toBeInTheDocument()
    expect(screen.queryByTestId('mobile-tab-bar')).not.toBeInTheDocument()
  })
})

describe('AppChrome — navigation', () => {
  it('does not show « ← Accueil » on the home screen', () => {
    renderWithRouter(<AppChrome isHome />)
    expect(screen.queryByRole('button', { name: '← Accueil' })).not.toBeInTheDocument()
  })

  it('« ← Accueil » navigates home outside the home screen', () => {
    const { location } = renderWithRouter(<AppChrome isHome={false} />)
    fireEvent.click(screen.getByRole('button', { name: '← Accueil' }))
    expect(location()).toBe('/')
  })

  it('the logo navigates home', () => {
    const { location } = renderWithRouter(<AppChrome isHome={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'dossier de vol' }))
    expect(location()).toBe('/')
  })

  it('« Avions » navigates to /aircraft', () => {
    const { location } = renderWithRouter(<AppChrome isHome />)
    fireEvent.click(screen.getByRole('button', { name: 'Avions' }))
    expect(location()).toBe('/aircraft')
  })

  it('« Aérodromes » navigates to /aerodromes', () => {
    const { location } = renderWithRouter(<AppChrome isHome />)
    fireEvent.click(screen.getByRole('button', { name: 'Aérodromes' }))
    expect(location()).toBe('/aerodromes')
  })
})
