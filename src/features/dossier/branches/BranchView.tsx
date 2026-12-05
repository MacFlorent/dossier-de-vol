import { useState, useMemo } from 'react'
import type { FlightBranch, FlightSegment } from '@/types/dossier'
import { findAerodrome, useAerodromeMap } from '@/features/aerodromes/queries'
import {
  addAerodrome, cycleAerodromeRole, enrouteDistanceNm, removeAerodrome, replaceSegment,
} from '@/lib/branch'
import { ROLE_LABELS, ROLE_COLORS, formatAlternateLabel } from '@/lib/aviation/aerodromeRoles'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { DeleteIconButton } from '@/components/ui/DeleteIconButton'
import { TimelineDot } from '@/components/ui/TimelineDot'
import { MapPinIcon } from '@/components/ui/icons'
import { SegmentCard } from '@/features/dossier/segments/SegmentCard'
import { SegmentsSection } from '@/features/dossier/segments/SegmentsSection'
import { AddAerodromeModal } from '@/features/dossier/branches/AddAerodromeModal'
import { BranchMap } from '@/features/dossier/branches/BranchMap'

interface BranchViewProps {
  branch: FlightBranch
  speedKt: number | undefined
  onChange: (branch: FlightBranch) => void
}

export function BranchView({ branch, speedKt, onChange }: BranchViewProps) {
  const [showAddAero, setShowAddAero] = useState(false)
  const [showMap, setShowMap] = useState(false)

  // While the base is loading, every aerodrome is unknown.
  const { data: aerodromeMap } = useAerodromeMap()
  const resolved = useMemo(() =>
    branch.aerodromes.map(a => ({ a, aero: findAerodrome(aerodromeMap, a.icao) }))
  , [branch.aerodromes, aerodromeMap])

  // Only aerodromes with a known position are drawn on the map.
  const located = resolved.flatMap(({ a, aero }) =>
    aero?.position ? [{ a, aero, latLng: [aero.position.latDeg, aero.position.lonDeg] as [number, number] }] : [])

  const totalDistNm = enrouteDistanceNm(branch)

  const alternateSegment = branch.segments.find(s => s.role === 'ALTERNATE')
  const alternateAero = branch.aerodromes.find(a => a.role === 'ALTERNATE')
  const alternateLabel = alternateAero
    ? formatAlternateLabel(alternateAero.icao, findAerodrome(aerodromeMap, alternateAero.icao)?.name)
    : undefined

  const updateSegment = (seg: FlightSegment) =>
    onChange(replaceSegment(branch, seg))

  return (
    <div className="flex flex-col h-full">
      <button
        type="button"
        onClick={() => setShowMap(true)}
        className="flex items-center justify-between mx-4 mt-3 px-3.5 py-2.5 rounded-md bg-inset border border-line text-amber text-sm font-semibold"
      >
        <span className="flex items-center gap-2"><MapPinIcon /> Voir la carte</span>
        <span className="font-mono">{totalDistNm === undefined ? '—' : `${totalDistNm} nm`}</span>
      </button>

      {showMap && <BranchMap title={`Carte — ${branch.label}`} located={located} onClose={() => setShowMap(false)} />}

      <div className="flex-1 overflow-auto p-4 space-y-6">
        {/* Aérodromes */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-dim uppercase tracking-wider">Aérodromes</p>
            <Button variant="ghost" size="sm" onClick={() => setShowAddAero(true)}>+ Aérodrome</Button>
          </div>
          {branch.aerodromes.length === 0 && (
            <p className="text-muted text-sm text-center py-2">Aucun aérodrome</p>
          )}
          {resolved.map(({ a, aero }) => (
            <Card key={a.id} padding="sm" className="mb-2">
              <div className="flex gap-3 items-center">
                <Badge variant="neutral"
                  style={{ backgroundColor: ROLE_COLORS[a.role], color: 'white', minWidth: '3rem', textAlign: 'center', cursor: 'pointer' }}
                  onClick={() => onChange(cycleAerodromeRole(branch, a.id))}>
                  {ROLE_LABELS[a.role]}
                </Badge>
                <span className="font-mono text-amber text-sm">{a.icao}</span>
                <span className="flex-1 text-sm text-ink-2 truncate">
                  {aero ? aero.name : <span className="text-dim">custom</span>}
                </span>
                <DeleteIconButton ariaLabel="Supprimer aérodrome" onDelete={() => onChange(removeAerodrome(branch, a.id))} />
              </div>
            </Card>
          ))}
        </div>

        {/* Segments */}
        <div>
          <SegmentsSection branch={branch} tas={speedKt} onChange={onChange} connectToAlternate={!!alternateSegment} />
          {alternateSegment && (
            <div className="flex gap-2.5">
              <TimelineDot color="var(--color-amber)" connected={false} />
              <div className="flex-1 mb-2">
                <SegmentCard
                  key={alternateSegment.id}
                  segment={alternateSegment} tas={speedKt}
                  isLastEnroute={false}
                  onChange={updateSegment}
                  canMoveUp={false} canMoveDown={false}
                  alternateLabel={alternateLabel}
                />
              </div>
            </div>
          )}
        </div>

        {/* Notes */}
        <div>
          <label className="text-xs text-dim uppercase tracking-wider block mb-1">Notes</label>
          <textarea value={branch.notes} onChange={e => onChange({ ...branch, notes: e.target.value })}
            rows={3} placeholder="Commentaires libres sur ce tronçon..."
            className="w-full text-sm bg-card border border-line rounded px-3 py-2 text-ink focus:border-amber focus:outline-none resize-none" />
        </div>
      </div>

      {showAddAero && <AddAerodromeModal onAdd={({ icao, role }) => onChange(addAerodrome(branch, icao, role))} onClose={() => setShowAddAero(false)} />}
    </div>
  )
}
