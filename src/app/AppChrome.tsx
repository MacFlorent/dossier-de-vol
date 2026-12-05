import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'

interface AppChromeProps {
  /** On the home screen, « ← Accueil » is hidden. */
  isHome: boolean
  /**
   * Compact bar, used above the dossier header: no tagline, and a bottom border on the bar itself.
   * The header below then draws the outer bottom border. Not sticky: the wrapper holding the
   * bar and the header is the sticky element.
   */
  compact?: boolean
}

/** Top bar of the app: logo, reference data links and the way back home. */
export function AppChrome({ isHome, compact = false }: AppChromeProps) {
  const navigate = useNavigate()
  const goHome = () => navigate('/')

  return (
    <header
      className={`${compact ? '' : 'sticky top-0 z-50 '}flex flex-col no-print`}
      style={{ backgroundColor: 'var(--color-chrome)', borderBottom: compact ? undefined : '1px solid var(--color-line)' }}
    >
      <div className={`flex items-center gap-3 px-4 py-2 ${compact ? 'border-b border-line' : ''}`}>
        <button
          onClick={goHome}
          className="text-amber font-semibold text-sm tracking-wide hover:opacity-80 transition-opacity"
        >
          dossier de vol
        </button>
        {!compact && (
          <span className="text-dim text-xs">préparation de vol VFR</span>
        )}
        <div className="ml-auto flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate('/aircraft')}>
            Avions
          </Button>
          <Button variant="ghost" size="sm" onClick={() => navigate('/aerodromes')}>
            Aérodromes
          </Button>
          {!isHome && (
            <Button variant="ghost" size="sm" onClick={goHome}>
              ← Accueil
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
