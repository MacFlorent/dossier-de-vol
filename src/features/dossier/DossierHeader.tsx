import { useState } from 'react'
import type { FlightDossier } from '@/types/dossier'
import type { Aircraft } from '@/types/aircraft'
import { TabBar } from '@/components/ui/Tabs'
import { Button } from '@/components/ui/Button'
import { PrintIcon, DownloadIcon } from '@/components/ui/icons'
import { computeDossierTotals } from '@/lib/aviation/dossierTotals'
import { aircraftCruiseSummary, aircraftLabel } from '@/lib/aircraft'
import { applyAircraftChange } from '@/lib/dossier'
import { formatDuration } from '@/lib/utils/format'
import { useMediaQuery } from './useMediaQuery'
import { ChangeAircraftModal } from './ChangeAircraftModal'
import { DOSSIER_TABS, type DossierTab } from './tabs'

interface DossierHeaderProps {
  dossier: FlightDossier
  tab: DossierTab
  onSetTab: (t: DossierTab) => void
  /** Receives the whole modified dossier (rename, date, aircraft change), `updatedAt` already refreshed. */
  onUpdate: (d: FlightDossier) => void
  onDownload: () => void
}

/** "—" when the duration is unknown (aircraft without cruise regime, or a segment incomplete). */
function formatOptionalDuration(min: number | undefined): string {
  return min === undefined ? '—' : formatDuration(min)
}

function StatBadge({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center rounded-md border border-line bg-inset px-3 py-1">
      <p className="font-mono font-semibold text-sm text-ink">{value}</p>
      <p className="text-[10px] text-dim uppercase tracking-wider">{label}</p>
    </div>
  )
}

function PrintJsonActions({ onDownload }: { onDownload: () => void }) {
  return (
    <div className="flex gap-2">
      <Button variant="secondary" size="sm" onClick={() => window.print()}>
        <PrintIcon /> Imprimer
      </Button>
      <Button variant="secondary" size="sm" onClick={onDownload}>
        <DownloadIcon /> JSON
      </Button>
    </div>
  )
}

/**
 * Header of an open dossier, under the app bar: identity (name, date, aircraft), summary,
 * print/JSON actions, and the tabs (top row on desktop, fixed bottom bar on mobile).
 */
export function DossierHeader({ dossier, tab, onSetTab, onUpdate, onDownload }: DossierHeaderProps) {
  const [editingName, setEditingName] = useState(false)
  const [nameValue, setNameValue] = useState('')
  const [editingDate, setEditingDate] = useState(false)
  const [dateValue, setDateValue] = useState('')
  const [showChangeModal, setShowChangeModal] = useState(false)
  const isDesktop = useMediaQuery('(min-width: 768px)')

  const totals = computeDossierTotals(dossier)
  const cruiseSummary = aircraftCruiseSummary(dossier.aircraft)

  const handleNameClick = () => {
    setNameValue(dossier.name)
    setEditingName(true)
  }

  const handleNameConfirm = () => {
    const name = nameValue.trim()
    if (name) onUpdate({ ...dossier, name, updatedAt: new Date().toISOString() })
    setEditingName(false)
  }

  const handleNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleNameConfirm()
    if (e.key === 'Escape') setEditingName(false)
  }

  const handleDateClick = () => {
    setDateValue(dossier.date)
    setEditingDate(true)
  }

  const handleDateConfirm = () => {
    if (dateValue) onUpdate({ ...dossier, date: dateValue, updatedAt: new Date().toISOString() })
    setEditingDate(false)
  }

  const handleDateKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleDateConfirm()
    if (e.key === 'Escape') setEditingDate(false)
  }

  const handleChangeAircraft = (aircraft: Aircraft) => onUpdate(applyAircraftChange(dossier, aircraft))

  return (
    <div
      className="flex flex-col no-print"
      style={{ backgroundColor: 'var(--color-chrome)', borderBottom: '1px solid var(--color-line)' }}
    >
      {/* Identité + synthèse */}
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
              className="text-sm bg-transparent border-b border-amber text-ink-2 focus:outline-none flex-1 min-w-0"
            />
          ) : (
            <span
              className="text-ink-2 text-sm truncate flex-1 min-w-0 cursor-pointer hover:text-ink"
              onClick={handleNameClick}
              title="Cliquer pour renommer"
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
              className="text-xs bg-transparent border-b border-amber text-ink-2 focus:outline-none shrink-0"
            />
          ) : (
            <span
              className="text-dim text-xs shrink-0 cursor-pointer hover:text-ink"
              onClick={handleDateClick}
              title="Cliquer pour modifier"
            >
              {dossier.date}
            </span>
          )}

          <div className="flex flex-col shrink-0 leading-tight">
            <span className="text-ink-2 text-xs">{aircraftLabel(dossier.aircraft)}</span>
            {cruiseSummary && <span className="text-dim text-[10px] font-mono">{cruiseSummary}</span>}
          </div>
          <Button variant="ghost" size="sm" className="shrink-0" onClick={() => setShowChangeModal(true)}>
            Changer
          </Button>
          {!isDesktop && <div className="ml-auto shrink-0"><PrintJsonActions onDownload={onDownload} /></div>}
        </div>

        {/* Row 2 — synthèse + actions (desktop) */}
        <div className="flex items-center gap-2 flex-wrap">
          <StatBadge label="Branches" value={String(totals.branchCount)} />
          <StatBadge label="Distance" value={totals.totalDistanceNm === undefined ? '—' : `${totals.totalDistanceNm.toFixed(0)} nm`} />
          <StatBadge label="Temps total" value={formatOptionalDuration(totals.totalFlightTimeMin)} />
          <StatBadge label="Autonomie requise" value={formatOptionalDuration(totals.totalRequiredEnduranceMin)} />
          {isDesktop && <div className="ml-auto"><PrintJsonActions onDownload={onDownload} /></div>}
        </div>
      </div>

      {/* Desktop: tab row under the summary; mobile: bottom tab bar */}
      {isDesktop ? (
        <TabBar
          tabs={DOSSIER_TABS}
          active={tab}
          onChange={(key) => onSetTab(key as DossierTab)}
          className="max-w-7xl w-full mx-auto px-4 pb-2"
        />
      ) : (
        <nav
          data-testid="mobile-tab-bar"
          className="fixed left-0 right-0 bottom-0 z-50 h-16 flex bg-card border-t border-line no-print"
        >
          {DOSSIER_TABS.map(t => (
            <button
              key={t.key}
              data-tab={t.key}
              onClick={() => onSetTab(t.key)}
              className={`flex-1 flex flex-col items-center justify-center gap-1 text-xs ${
                t.key === tab ? 'text-amber font-semibold' : 'text-muted'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${t.key === tab ? 'bg-amber' : 'bg-transparent'}`} />
              {t.label}
            </button>
          ))}
        </nav>
      )}
      {showChangeModal && (
        <ChangeAircraftModal
          currentAircraftId={dossier.aircraft.id}
          onConfirm={handleChangeAircraft}
          onClose={() => setShowChangeModal(false)}
        />
      )}
    </div>
  )
}
