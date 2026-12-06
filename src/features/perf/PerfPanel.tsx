import { useState, useMemo } from 'react'
import type { FlightDossier, TerrainPerfInputs } from '@/types/dossier'
import { computeWB } from '../../lib/aviation/wbCalc'
import { envelopeMaxWeightKg } from '@/lib/wb'
import type { PerfConditions } from '../../lib/aviation/perfCalc'
import { createTerrainPerfInputs, headwindForPerfKt } from '@/lib/perf'
import { pressureAltitude, densityAltitude } from '../../lib/aviation/isa'
import { findAerodrome, useAerodromeMap } from '@/features/aerodromes/queries'
import { ROLE_LABELS, ROLE_COLORS, type AeroRole } from '../../lib/aviation/aerodromeRoles'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { FlightTabStrip } from '../../components/ui/FlightTabStrip'
import { AerodromeWeatherCard } from './AerodromeWeatherCard'
import { AerodromeTerrainCard } from './AerodromeTerrainCard'
import { PerfResultCard } from './PerfResultCard'
import { MissingAircraftData } from '@/components/ui/MissingAircraftData'
import { AddPerfAerodromeModal } from './AddPerfAerodromeModal'
import { AerodromeQuickEditModal } from './AerodromeQuickEditModal'

const ROLE_ORDER: AeroRole[] = ['DEP', 'ALTERNATE', 'ARR']

interface AerodromeTab {
  icao: string
  roles: AeroRole[]
  closable: boolean
}

interface Props {
  dossier: FlightDossier
  onUpdate: (perfInputs: Record<string, TerrainPerfInputs>) => void
  onUpdateRegulatory: (regulatory: number) => void
  onUpdateExtraAerodromes: (icaos: string[]) => void
}

export function PerfPanel({ dossier, onUpdate, onUpdateRegulatory, onUpdateExtraAerodromes }: Props) {
  const { aircraft, loading, perfInputs, branches, perfRegulatoryFactor, perfExtraAerodromes } = dossier
  const [activeIcao, setActiveIcao] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [editingIcao, setEditingIcao] = useState<string | null>(null)
  // While the base is loading, every aerodrome is unknown (ICAO shown alone, no runway).
  const { data: aerodromeMap } = useAerodromeMap()

  // Departure weight, capped at the MTOW; unknown without weight and balance.
  const depWeight = useMemo(() => {
    if (!aircraft.wb) return undefined
    const maxWeightKg = envelopeMaxWeightKg(aircraft.wb)
    const weightKg = computeWB(aircraft.wb, loading).totalWeightKg
    return maxWeightKg === undefined ? weightKg : Math.min(weightKg, maxWeightKg)
  }, [aircraft, loading])

  const aerodromeTabs = useMemo<AerodromeTab[]>(() => {
    const byIcao = new Map<string, Set<AeroRole>>()
    branches.forEach(b => b.aerodromes.forEach(a => {
      if (a.role === 'OVERFLY') return
      if (!byIcao.has(a.icao)) byIcao.set(a.icao, new Set())
      byIcao.get(a.icao)!.add(a.role)
    }))

    const rank = (roles: AeroRole[]) => Math.min(...roles.map(r => ROLE_ORDER.indexOf(r)))
    const auto = [...byIcao.entries()]
      .map(([icao, roles]) => ({ icao, roles: [...roles], closable: false }))
      .sort((a, b) => rank(a.roles) - rank(b.roles))

    const extra = perfExtraAerodromes
      .filter(icao => !byIcao.has(icao))
      .map(icao => ({ icao, roles: [] as AeroRole[], closable: true }))

    return [...auto, ...extra]
  }, [branches, perfExtraAerodromes])

  const activeTab = aerodromeTabs.find(t => t.icao === activeIcao) ?? aerodromeTabs[0]

  const handleUpdate = (icao: string, inputs: TerrainPerfInputs) =>
    onUpdate({ ...perfInputs, [icao]: inputs })

  const addAerodrome = (icao: string) => {
    if (!perfExtraAerodromes.includes(icao)) onUpdateExtraAerodromes([...perfExtraAerodromes, icao])
    setActiveIcao(icao)
    setShowAdd(false)
  }

  const closeAerodrome = (icao: string) =>
    onUpdateExtraAerodromes(perfExtraAerodromes.filter(i => i !== icao))

  return (
    <div className="flex flex-col h-full">
      <FlightTabStrip
        branches={aerodromeTabs.map(t => ({ id: t.icao, label: t.icao, closable: t.closable }))}
        activeId={activeTab?.icao ?? ''}
        onSelect={setActiveIcao}
        onAdd={() => setShowAdd(true)}
        onClose={closeAerodrome}
        renderBadge={icao => {
          const roles = aerodromeTabs.find(t => t.icao === icao)?.roles ?? []
          return (
            <>
              {roles.map(r => (
                <Badge key={r} style={{ backgroundColor: ROLE_COLORS[r], color: 'white' }}>{ROLE_LABELS[r]}</Badge>
              ))}
            </>
          )
        }}
      />

      <div className="flex-1 overflow-auto p-4 space-y-5">
        {depWeight === undefined && <MissingAircraftData aircraftId={aircraft.id} what="masse et centrage" />}

        <Card padding="sm">
          <div className="flex items-center gap-4">
            <label className="text-xs font-medium text-muted uppercase tracking-wide whitespace-nowrap">
              Marge réglementaire (×)
            </label>
            <input
              type="number" min={1} step={0.01}
              value={perfRegulatoryFactor}
              onChange={e => {
                const value = Number(e.target.value)
                onUpdateRegulatory(Number.isFinite(value) ? Math.max(1, value) : 1)
              }}
              className="w-24 text-right font-mono text-sm bg-card border border-line rounded px-2 py-1 text-ink focus:outline-none focus:border-amber focus:ring-1 focus:ring-amber"
            />
            <span className="text-xs text-dim">1.15 pour clubs Alcyons</span>
          </div>
        </Card>

        {aerodromeTabs.length === 0 && (
          <p className="text-muted text-sm text-center py-8">
            Ajoutez des aérodromes (DEP/ARR/DVRT) dans l'onglet Branches pour voir les fiches de performance.
          </p>
        )}

        {activeTab && (() => {
          const icao = activeTab.icao
          const aero = findAerodrome(aerodromeMap, icao)
          const inputs = perfInputs[icao] ?? createTerrainPerfInputs()
          const elevation = inputs.elevationFt ?? aero?.elevationFt ?? 0
          const qnh = inputs.qnhHpa ?? 1013
          const temp = inputs.oatC ?? 15
          const pa = pressureAltitude(elevation, qnh)
          const da = densityAltitude(pa, temp)
          const cond: PerfConditions | undefined = depWeight === undefined
            ? undefined
            : {
              weightKg: depWeight, pressureAltitudeFt: pa, oatC: temp,
              surfaceGrass: inputs.surface === 'grass', headwindKt: headwindForPerfKt(inputs, aero?.runways ?? []),
            }
          const title = aero ? `${icao} — ${aero.name}` : icao

          return (
            <div className="space-y-4">
              <AerodromeWeatherCard
                runways={aero?.runways ?? []}
                inputs={inputs}
                qnh={qnh}
                temp={temp}
                pa={pa}
                da={da}
                onUpdate={changes => handleUpdate(icao, changes)}
              />
              <AerodromeTerrainCard
                title={title}
                runways={aero?.runways ?? []}
                inputs={inputs}
                elevation={elevation}
                onUpdate={changes => handleUpdate(icao, changes)}
                onEditReferential={() => setEditingIcao(icao)}
              />
              {cond && (
              <div className="grid gap-4 sm:grid-cols-2">
                <PerfResultCard label="Décollage" tableKey="to" aircraft={aircraft} cond={cond}
                  availableDistance={inputs.todaM} availableLabel="TODA" perfRegulatory={perfRegulatoryFactor} />
                <PerfResultCard label="Atterrissage" tableKey="ldg" aircraft={aircraft} cond={cond}
                  availableDistance={inputs.ldaM} availableLabel="LDA" perfRegulatory={perfRegulatoryFactor} />
              </div>
              )}
            </div>
          )
        })()}
      </div>

      {showAdd && (
        <AddPerfAerodromeModal
          excluded={aerodromeTabs.map(t => t.icao)}
          onAdd={addAerodrome}
          onClose={() => setShowAdd(false)}
        />
      )}
      {editingIcao && (
        <AerodromeQuickEditModal icao={editingIcao} onClose={() => setEditingIcao(null)} />
      )}
    </div>
  )
}
