import { useState, useMemo } from 'react'
import type { FlightDossier, TerrainPerfInputs } from '@/types/dossier'
import { computeWB } from '@/lib/aviation/wbCalc'
import { envelopeMaxWeightKg } from '@/lib/wb'
import { createTerrainPerfInputs } from '@/lib/perf'
import { findAerodrome, useAerodromeMap } from '@/features/aerodromes/queries'
import { ROLE_LABELS, ROLE_COLORS } from '@/lib/aviation/aerodromeRoles'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { FlightTabStrip } from '@/components/ui/FlightTabStrip'
import { AerodromeWeatherCard } from './AerodromeWeatherCard'
import { AerodromeTerrainCard } from './AerodromeTerrainCard'
import { PerfResultCard } from './PerfResultCard'
import { MissingAircraftData } from '@/components/ui/MissingAircraftData'
import { AddPerfAerodromeModal } from './AddPerfAerodromeModal'
import { AerodromeQuickEditModal } from './AerodromeQuickEditModal'
import { NumberInput } from '@/components/ui/NumberInput'
import { perfAerodromeTabs } from './perfAerodromeTabs'
import { perfConditions } from './perfConditions'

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
  const { data: aerodromeMap, isPending: aerodromesPending, isError: aerodromesFailed } = useAerodromeMap()

  // Departure weight, capped at the MTOW; unknown without weight and balance.
  const depWeight = useMemo(() => {
    if (!aircraft.wb) return undefined
    const maxWeightKg = envelopeMaxWeightKg(aircraft.wb)
    const weightKg = computeWB(aircraft.wb, loading).totalWeightKg
    return maxWeightKg === undefined ? weightKg : Math.min(weightKg, maxWeightKg)
  }, [aircraft, loading])

  const aerodromeTabs = useMemo(
    () => perfAerodromeTabs(branches, perfExtraAerodromes),
    [branches, perfExtraAerodromes],
  )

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
            <span className="text-xs font-medium text-muted uppercase tracking-wide whitespace-nowrap">
              Marge réglementaire (×)
            </span>
            <div className="w-24 shrink-0">
              <NumberInput aria-label="Marge réglementaire (×)" className="text-right" min={1}
                value={perfRegulatoryFactor} onValueChange={onUpdateRegulatory} />
            </div>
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
          const result = perfConditions(inputs, aero, depWeight)
          const title = aero ? `${icao} — ${aero.name}` : icao

          return (
            <div key={icao} className="space-y-4">
              <AerodromeWeatherCard
                runways={aero?.runways ?? []}
                inputs={inputs}
                pa={result.pressureAltitudeFt}
                da={result.densityAltitudeFt}
                onUpdate={changes => handleUpdate(icao, changes)}
              />
              <AerodromeTerrainCard
                title={title}
                runways={aero?.runways ?? []}
                inputs={inputs}
                aerodromeElevationFt={aero?.elevationFt}
                onUpdate={changes => handleUpdate(icao, changes)}
                onEditReferential={() => setEditingIcao(icao)}
              />
              {aerodromesFailed && (
                <p className="text-red text-sm">Impossible de charger les aérodromes.</p>
              )}
              {/* Until the base has loaded, the elevation and the runways are not known: say and compute nothing. */}
              {!aerodromesPending && !aerodromesFailed && result.missing === 'elevation' && (
                <p className="text-sm text-amber">Élévation inconnue : saisir l'élévation du terrain.</p>
              )}
              {!aerodromesPending && !aerodromesFailed && result.conditions && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <PerfResultCard label="Décollage" tableKey="to" aircraft={aircraft} cond={result.conditions}
                    availableDistance={inputs.todaM} availableLabel="TODA" perfRegulatoryFactor={perfRegulatoryFactor} />
                  <PerfResultCard label="Atterrissage" tableKey="ldg" aircraft={aircraft} cond={result.conditions}
                    availableDistance={inputs.ldaM} availableLabel="LDA" perfRegulatoryFactor={perfRegulatoryFactor} />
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
