import { useState, useMemo } from 'react'
import { MapContainer, TileLayer, Polyline, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import iconUrl from 'leaflet/dist/images/marker-icon.png'
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png'
import shadowUrl from 'leaflet/dist/images/marker-shadow.png'
import type { AircraftSnapshot, FlightBranch, FlightAerodrome, FlightSegment } from '@/types/dossier'
import { findAerodrome, useAerodromeList, useAerodromeMap } from '@/features/aerodromes/queries'
import { ROLE_LABELS, ROLE_COLORS, ROLE_CYCLE, formatAlternateLabel, type AeroRole } from '../../lib/aviation/aerodromeRoles'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { FlightTabStrip } from '../../components/ui/FlightTabStrip'
import { DeleteIconButton } from '../../components/ui/DeleteIconButton'
import { SegmentCard } from '../../components/ui/SegmentCard'
import { SegmentsSection } from '../../components/ui/SegmentsSection'
import { TimelineDot } from '../../components/ui/TimelineDot'
import { Modal } from '../../components/ui/Modal'
import { MapPinIcon } from '../../components/ui/icons'
import { MissingAircraftData } from '@/components/ui/MissingAircraftData'

delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl
L.Icon.Default.mergeOptions({ iconUrl, iconRetinaUrl, shadowUrl })

const makeIcon = (color: string, size: number) => new L.Icon({
  iconUrl: 'data:image/svg+xml;base64,' + btoa(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" width="${size}" height="${size * 1.5}">` +
    `<path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 24 12 24S24 21 24 12C24 5.4 18.6 0 12 0z" fill="${color}"/>` +
    `<circle cx="12" cy="12" r="5" fill="white"/></svg>`
  ),
  iconSize: [size, size * 1.5], iconAnchor: [size / 2, size * 1.5], popupAnchor: [0, -size * 1.5],
})

const ROLE_ICONS: Record<AeroRole, L.Icon> = {
  DEP: makeIcon('#23588a', 24), ARR: makeIcon('#137738', 24),
  ALTERNATE: makeIcon('#c1652f', 20), OVERFLY: makeIcon('#888888', 16),
}

// Hex equivalent of --route (index.css) — CSS vars don't resolve inside these base64 SVG data-URI icons/Leaflet paths.
const ROUTE_COLOR_HEX = '#D946EF'

function syncAlternateSegment(branch: FlightBranch): FlightBranch {
  const hasAlternate = branch.aerodromes.some(a => a.role === 'ALTERNATE')
  const hasAltSeg = branch.segments.some(s => s.role === 'ALTERNATE')
  if (hasAlternate && !hasAltSeg) {
    const altSeg: FlightSegment = {
      id: crypto.randomUUID(), role: 'ALTERNATE',
      name: 'Déroutement', distanceNm: 0, headingMag: 0, wind: null,
    }
    return { ...branch, segments: [...branch.segments, altSeg] }
  }
  if (!hasAlternate && hasAltSeg) {
    return { ...branch, segments: branch.segments.filter(s => s.role !== 'ALTERNATE') }
  }
  return branch
}

interface AddAerodromeModalProps {
  onAdd: (a: Omit<FlightAerodrome, 'id'>) => void
  onClose: () => void
}

function AddAerodromeModal({ onAdd, onClose }: AddAerodromeModalProps) {
  const [query, setQuery] = useState('')
  const [role, setRole] = useState<AeroRole>('OVERFLY')
  const [freeMode, setFreeMode] = useState(false)
  const [identifier, setIdentifier] = useState('')
  const { data: db } = useAerodromeList()
  const suggestions = useMemo(() => {
    if (query.length < 1 || !db) return []
    const q = query.toUpperCase()
    return db.filter(a => a.icao.startsWith(q) || a.name.toUpperCase().includes(q)).slice(0, 8)
  }, [query, db])

  const submit = (icao?: string) => {
    const id_val = icao ?? identifier.toUpperCase()
    if (!id_val) return
    onAdd({ identifier: id_val, role })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="bg-card rounded-lg p-4 w-80 shadow-xl" onClick={e => e.stopPropagation()}>
        <h3 className="text-sm font-semibold text-ink mb-3">Ajouter un aérodrome</h3>
        <div className="flex gap-1 mb-3">
          {ROLE_CYCLE.map(r => (
            <button key={r} onClick={() => setRole(r)}
              className={`flex-1 px-2 py-1 text-xs rounded border transition-colors ${
                role === r ? 'border-amber text-amber bg-amber/10'
                           : 'border-line text-muted'
              }`}>
              {ROLE_LABELS[r]}
            </button>
          ))}
        </div>
        {!freeMode ? (
          <>
            <input autoFocus value={query} onChange={e => setQuery(e.target.value)}
              placeholder="ICAO ou nom..."
              className="w-full text-sm bg-card border border-line rounded px-3 py-1.5 text-ink focus:border-amber focus:outline-none mb-2" />
            {suggestions.map(a => (
              <button key={a.icao} onClick={() => submit(a.icao)}
                className="w-full text-left px-3 py-1.5 text-sm hover:bg-inset rounded flex gap-2">
                <span className="font-mono text-amber">{a.icao}</span>
                <span className="text-ink-2 truncate">{a.name}</span>
              </button>
            ))}
            <button onClick={() => setFreeMode(true)} className="mt-2 text-xs text-dim underline">
              Identifiant libre
            </button>
          </>
        ) : (
          <>
            <input autoFocus value={identifier} onChange={e => setIdentifier(e.target.value.toUpperCase())}
              placeholder="Identifiant (ex: LFXX)"
              className="w-full text-sm bg-card border border-line rounded px-3 py-1.5 text-ink focus:border-amber focus:outline-none mb-2" />
            <div className="flex gap-2">
              <Button size="sm" onClick={() => submit()}>Ajouter</Button>
              <Button variant="ghost" size="sm" onClick={() => setFreeMode(false)}>Retour</Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

interface BranchViewProps {
  branch: FlightBranch
  speedKt: number | undefined
  onChange: (branch: FlightBranch) => void
}

function BranchView({ branch, speedKt, onChange }: BranchViewProps) {
  const [showAddAero, setShowAddAero] = useState(false)
  const [showMap, setShowMap] = useState(false)

  // While the base is loading, every aerodrome is unknown.
  const { data: aerodromeMap } = useAerodromeMap()
  const resolved = useMemo(() =>
    branch.aerodromes.map(a => ({ a, aero: findAerodrome(aerodromeMap, a.identifier) }))
  , [branch.aerodromes, aerodromeMap])

  // Only aerodromes with a known position are drawn on the map.
  const located = resolved.flatMap(({ a, aero }) =>
    aero?.position ? [{ a, aero, latLng: [aero.position.latDeg, aero.position.lonDeg] as [number, number] }] : [])
  const positions = located.map(r => r.latLng)
  const routePositions = located.filter(r => r.a.role === 'DEP' || r.a.role === 'ARR').map(r => r.latLng)
  const center: [number, number] = positions.length > 0
    ? [positions.reduce((s, p) => s + p[0], 0) / positions.length, positions.reduce((s, p) => s + p[1], 0) / positions.length]
    : [46.5, 2.5]

  const totalDistNm = branch.segments.filter(s => s.role === 'ENROUTE').reduce((s, seg) => s + seg.distanceNm, 0)

  const alternateSegment = branch.segments.find(s => s.role === 'ALTERNATE')
  const alternateAero = branch.aerodromes.find(a => a.role === 'ALTERNATE')
  const alternateLabel = alternateAero
    ? formatAlternateLabel(alternateAero.identifier, findAerodrome(aerodromeMap, alternateAero.identifier)?.name)
    : undefined

  const addAerodrome = (a: Omit<FlightAerodrome, 'id'>) => {
    const updated = { ...branch, aerodromes: [...branch.aerodromes, { ...a, id: crypto.randomUUID() }] }
    onChange(syncAlternateSegment(updated))
  }

  const removeAerodrome = (id: string) => {
    const updated = { ...branch, aerodromes: branch.aerodromes.filter(a => a.id !== id) }
    onChange(syncAlternateSegment(updated))
  }

  const cycleAerodromeRole = (id: string) => {
    const updated = {
      ...branch,
      aerodromes: branch.aerodromes.map(a =>
        a.id === id ? { ...a, role: ROLE_CYCLE[(ROLE_CYCLE.indexOf(a.role) + 1) % ROLE_CYCLE.length] } : a
      ),
    }
    onChange(syncAlternateSegment(updated))
  }

  const updateSegment = (seg: FlightSegment) =>
    onChange({ ...branch, segments: branch.segments.map(s => s.id === seg.id ? seg : s) })

  return (
    <div className="flex flex-col h-full">
      <button
        type="button"
        onClick={() => setShowMap(true)}
        className="flex items-center justify-between mx-4 mt-3 px-3.5 py-2.5 rounded-md bg-inset border border-line text-amber text-sm font-semibold"
      >
        <span className="flex items-center gap-2"><MapPinIcon /> Voir la carte</span>
        <span className="font-mono">{totalDistNm} nm</span>
      </button>

      {showMap && (
        <Modal open onClose={() => setShowMap(false)} title={`Carte — ${branch.label}`}>
          <div className="h-56 -m-4">
            <MapContainer center={center} zoom={7} className="h-full w-full">
              <TileLayer
                attribution='&copy; <a href="https://carto.com">CartoDB</a>'
                url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                subdomains="abcd" maxZoom={19} />
              {routePositions.length >= 2 && <Polyline positions={routePositions} color={ROUTE_COLOR_HEX} weight={2} opacity={0.8} />}
              {located.map(({ a, aero, latLng }) => (
                <Marker key={a.id} position={latLng} icon={ROLE_ICONS[a.role]}>
                  <Popup>{ROLE_LABELS[a.role]} — {a.identifier} — {aero.name}</Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </Modal>
      )}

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
                  onClick={() => cycleAerodromeRole(a.id)}>
                  {ROLE_LABELS[a.role]}
                </Badge>
                <span className="font-mono text-amber text-sm">{a.identifier}</span>
                <span className="flex-1 text-sm text-ink-2 truncate">
                  {aero ? aero.name : <span className="text-dim">custom</span>}
                </span>
                <DeleteIconButton ariaLabel="Supprimer aérodrome" onDelete={() => removeAerodrome(a.id)} />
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

      {showAddAero && <AddAerodromeModal onAdd={addAerodrome} onClose={() => setShowAddAero(false)} />}
    </div>
  )
}

interface Props {
  branches: FlightBranch[]
  aircraft: AircraftSnapshot
  onUpdate: (branches: FlightBranch[]) => void
}

export function BranchesPanel({ branches, aircraft, onUpdate }: Props) {
  const speedKt = aircraft.regimes.at(0)?.tasKt
  const [activeId, setActiveId] = useState(() => branches[0]?.id ?? '')
  const activeBranch = branches.find(b => b.id === activeId) ?? branches[0]

  const addBranch = () => {
    const newBranch: FlightBranch = {
      id: crypto.randomUUID(),
      label: `Vol ${branches.length + 1}`,
      aerodromes: [],
      segments: [{ id: crypto.randomUUID(), role: 'ENROUTE', name: 'Vol', distanceNm: 0, headingMag: 0, wind: null }],
      notes: '',
    }
    const updated = [...branches, newBranch]
    onUpdate(updated)
    setActiveId(newBranch.id)
  }

  const deleteBranch = (id: string) => {
    const updated = branches.filter(b => b.id !== id)
    onUpdate(updated)
    setActiveId(updated[0]?.id ?? '')
  }

  const updateBranch = (branch: FlightBranch) =>
    onUpdate(branches.map(b => b.id === branch.id ? branch : b))

  return (
    <div className="flex flex-col h-full">
      <FlightTabStrip
        branches={branches.map(b => ({
          id: b.id,
          label: b.label,
          closable: branches.length > 1,
          confirmMessage: `Supprimer le vol "${b.label}" ?`,
        }))}
        activeId={activeId}
        onSelect={setActiveId}
        onRename={(id, label) => {
          const b = branches.find(x => x.id === id)
          if (b) updateBranch({ ...b, label })
        }}
        onAdd={addBranch}
        onClose={branches.length > 1 ? deleteBranch : undefined}
      />
      {speedKt === undefined && (
        <div className="mx-4 mt-3">
          <MissingAircraftData aircraftId={aircraft.id} what="régime de croisière" />
        </div>
      )}
      {activeBranch && (
        <BranchView branch={activeBranch} speedKt={speedKt} onChange={updateBranch} />
      )}
    </div>
  )
}
