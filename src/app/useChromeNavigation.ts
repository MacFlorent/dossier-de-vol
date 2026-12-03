import { useNavigate } from 'react-router'

/** Callbacks of the AppChrome's top bar, identical for every route. */
export function useChromeNavigation() {
  const navigate = useNavigate()
  return {
    onGoHome: () => navigate('/'),
    onOpenAircraftDb: () => navigate('/aircraft'),
    onOpenAerodromeDb: () => navigate('/aerodromes'),
  }
}
