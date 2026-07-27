import { useState } from 'react'
import type { FlightDossier, DossierTab, Screen } from '../types'
import { TabBar } from './ui/Tabs'
import { Button } from './ui/Button'
import { ChangeAircraftModal } from './ui/ChangeAircraftModal'
import { computeDossierTotals } from '../lib/aviation/dossierTotals'
import { totalFuelCapacity } from '../lib/aviation/wbCalc'
import { formatDuration } from '../lib/format'
import { useMediaQuery } from '../lib/useMediaQuery'
import { PrintIcon, DownloadIcon } from './ui/icons'

const DOSSIER_TABS: { key: DossierTab; label: string }[] = [
  { key: 'branches', label: 'Vols' },
  { key: 'fuel', label: 'Carbu' },
  { key: 'wb', label: 'M&C' },
  { key: 'perf', label: 'Perf' },
]

interface AppChromeProps {
  screen: Screen
  dossier: FlightDossier | null
  dossierTab: DossierTab
  onGoHome: () => void
  onSetTab: (tab: DossierTab) => void
  onDownload?: () => void
  onUpdateName?: (name: string) => void
  onUpdateDate?: (date: string) => void
  onChangeAircraft?: (newAircraftId: string) => void
  onOpenAerodromeDb?: () => void
  onOpenAircraftDb?: () => void
}

function StatBadge({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center rounded-md border border-[var(--border)] bg-[var(--bg-inset)] px-3 py-1">
      <p className="font-mono font-semibold text-sm text-[var(--text-1)]">{value}</p>
      <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider">{label}</p>
    </div>
  )
}

function PrintJsonActions({ onDownload }: { onDownload?: () => void }) {
  return (
    <div className="flex gap-2">
      <Button variant="secondary" size="sm" onClick={() => window.print()}>
        <PrintIcon /> Imprimer
      </Button>
      {onDownload && (
        <Button variant="secondary" size="sm" onClick={onDownload}>
          <DownloadIcon /> JSON
        </Button>
      )}
    </div>
  )
}

export function AppChrome({ screen, dossier, dossierTab, onGoHome, onSetTab, onDownload, onUpdateName, onUpdateDate, onChangeAircraft, onOpenAerodromeDb, onOpenAircraftDb }: AppChromeProps) {
  const [editingName, setEditingName] = useState(false)
  const [nameValue, setNameValue] = useState('')
  const [editingDate, setEditingDate] = useState(false)
  const [dateValue, setDateValue] = useState('')
  const [showChangeModal, setShowChangeModal] = useState(false)
  const isDesktop = useMediaQuery('(min-width: 768px)')

  const totals = dossier ? computeDossierTotals(dossier) : null
  const showDossierChrome = screen === 'dossier' && dossier !== null

  const handleNameClick = () => {
    if (!dossier || !onUpdateName) return
    setNameValue(dossier.name)
    setEditingName(true)
  }

  const handleNameConfirm = () => {
    if (nameValue.trim()) onUpdateName?.(nameValue.trim())
    setEditingName(false)
  }

  const handleNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleNameConfirm()
    if (e.key === 'Escape') setEditingName(false)
  }

  const handleDateClick = () => {
    if (!dossier || !onUpdateDate) return
    setDateValue(dossier.date)
    setEditingDate(true)
  }

  const handleDateConfirm = () => {
    if (dateValue) onUpdateDate?.(dateValue)
    setEditingDate(false)
  }

  const handleDateKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleDateConfirm()
    if (e.key === 'Escape') setEditingDate(false)
  }

  return (
    <header
      className="sticky top-0 z-50 flex flex-col no-print"
      style={{ backgroundColor: 'var(--bg-chrome)', borderBottom: '1px solid var(--border)' }}
    >
      {/* Thin top bar */}
      <div className={`flex items-center gap-3 px-4 py-2 ${showDossierChrome ? 'border-b border-[var(--border)]' : ''}`}>
        <button
          onClick={onGoHome}
          className="text-[var(--amber)] font-semibold text-sm tracking-wide hover:opacity-80 transition-opacity"
        >
          dossier de vol
        </button>
        {!showDossierChrome && (
          <span className="text-[var(--text-dim)] text-xs">préparation de vol VFR</span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {onOpenAircraftDb && (
            <Button variant="ghost" size="sm" onClick={onOpenAircraftDb}>
              Avions
            </Button>
          )}
          {onOpenAerodromeDb && (
            <Button variant="ghost" size="sm" onClick={onOpenAerodromeDb}>
              Aérodromes
            </Button>
          )}
          {screen !== 'home' && (
            <Button variant="ghost" size="sm" onClick={onGoHome}>
              ← Accueil
            </Button>
          )}
        </div>
      </div>

      {/* Dossier block — identité + synthèse */}
      {screen === 'dossier' && dossier && totals && (
        <div className="max-w-7xl w-full mx-auto px-4 py-3 flex flex-col gap-2.5">
          {/* Row 1 — identité */}
          <div className="flex items-center gap-3 flex-wrap">
            {editingName ? (
              <input
                autoFocus
                value={nameValue}
                onChange={e => setNameValue(e.target.value)}
                onBlur={handleNameConfirm}
                onKeyDown={handleNameKeyDown}
                className="text-sm bg-transparent border-b border-[var(--amber)] text-[var(--text-2)] focus:outline-none flex-1 min-w-0"
              />
            ) : (
              <span
                className={`text-[var(--text-2)] text-sm truncate flex-1 min-w-0 ${onUpdateName ? 'cursor-pointer hover:text-[var(--text-1)]' : ''}`}
                onClick={handleNameClick}
                title={onUpdateName ? 'Cliquer pour renommer' : undefined}
              >
                {dossier.name}
              </span>
            )}

            {editingDate ? (
              <input
                autoFocus
                type="date"
                value={dateValue}
                onChange={e => setDateValue(e.target.value)}
                onBlur={handleDateConfirm}
                onKeyDown={handleDateKeyDown}
                className="text-xs bg-transparent border-b border-[var(--amber)] text-[var(--text-2)] focus:outline-none shrink-0"
              />
            ) : (
              <span
                className={`text-[var(--text-dim)] text-xs shrink-0 ${onUpdateDate ? 'cursor-pointer hover:text-[var(--text-1)]' : ''}`}
                onClick={handleDateClick}
                title={onUpdateDate ? 'Cliquer pour modifier' : undefined}
              >
                {dossier.date}
              </span>
            )}

            <div className="flex flex-col shrink-0 leading-tight">
              <span className="text-[var(--text-2)] text-xs">
                {dossier.aircraft.name} · {dossier.aircraft.registration}
              </span>
              <span className="text-[var(--text-dim)] text-[10px] font-mono">
                {dossier.aircraft.characteristics.regimes[0].speed} kt ·{' '}
                {formatDuration(
                  (totalFuelCapacity(dossier.aircraft.massBalance) / dossier.aircraft.characteristics.regimes[0].fuelBurn) * 60
                )}{' '}
                autonomie
              </span>
            </div>
            {onChangeAircraft && (
              <Button variant="ghost" size="sm" className="shrink-0" onClick={() => setShowChangeModal(true)}>
                Changer
              </Button>
            )}
            {!isDesktop && <div className="ml-auto shrink-0"><PrintJsonActions onDownload={onDownload} /></div>}
          </div>

          {/* Row 2 — synthèse + actions (desktop) */}
          <div className="flex items-center gap-2 flex-wrap">
            <StatBadge label="Branches" value={String(totals.branchCount)} />
            <StatBadge label="Distance" value={`${totals.totalDistanceNm.toFixed(0)} nm`} />
            <StatBadge label="Temps total" value={formatDuration(totals.totalFlightTimeMin)} />
            <StatBadge label="Autonomie requise" value={formatDuration(totals.totalRequiredEnduranceMin)} />
            {isDesktop && <div className="ml-auto"><PrintJsonActions onDownload={onDownload} /></div>}
          </div>
        </div>
      )}

      {/* Desktop: tab row + actions already rendered above; Mobile: bottom tab bar */}
      {isDesktop && screen === 'dossier' && dossier && (
        <TabBar
          tabs={DOSSIER_TABS}
          active={dossierTab}
          onChange={(key) => onSetTab(key as DossierTab)}
          className="max-w-7xl w-full mx-auto px-4 pb-2"
        />
      )}
      {!isDesktop && screen === 'dossier' && dossier && (
        <nav
          data-testid="mobile-tab-bar"
          className="fixed left-0 right-0 bottom-0 z-50 h-16 flex bg-[var(--bg-card)] border-t border-[var(--border)] no-print"
        >
          {DOSSIER_TABS.map(t => (
            <button
              key={t.key}
              data-tab={t.key}
              onClick={() => onSetTab(t.key)}
              className={`flex-1 flex flex-col items-center justify-center gap-1 text-xs ${
                t.key === dossierTab ? 'text-[var(--amber)] font-semibold' : 'text-[var(--text-muted)]'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${t.key === dossierTab ? 'bg-[var(--amber)]' : 'bg-transparent'}`} />
              {t.label}
            </button>
          ))}
        </nav>
      )}
      {showChangeModal && dossier && onChangeAircraft && (
        <ChangeAircraftModal
          currentAircraftId={dossier.aircraft.id}
          onConfirm={onChangeAircraft}
          onClose={() => setShowChangeModal(false)}
        />
      )}
    </header>
  )
}
