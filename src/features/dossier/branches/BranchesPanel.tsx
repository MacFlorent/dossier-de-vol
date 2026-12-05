import { useState } from 'react'
import type { AircraftSnapshot, FlightBranch } from '@/types/dossier'
import { createBranch } from '@/lib/branch'
import { FlightTabStrip } from '@/components/ui/FlightTabStrip'
import { MissingAircraftData } from '@/components/ui/MissingAircraftData'
import { BranchView } from '@/features/dossier/branches/BranchView'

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
    const newBranch = createBranch(`Vol ${branches.length + 1}`)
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
