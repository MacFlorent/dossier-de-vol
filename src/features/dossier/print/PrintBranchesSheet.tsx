import type { FlightDossier } from '@/types/dossier'
import type { BranchFuelResult } from '@/lib/aviation/fuelCalc'
import { aircraftLabel } from '@/lib/aircraft'
import { enrouteDistanceNm } from '@/lib/branch'

interface Props {
  dossier: FlightDossier
  branchFuel: Record<string, BranchFuelResult | undefined>
}

/** Printed page 1: header and branches summary. */
export function PrintBranchesSheet({ dossier, branchFuel }: Props) {
  const { aircraft, branches } = dossier
  const regime = aircraft.regimes.at(0)

  return (
    <div className="print-sheet px-6 pb-8">
      <header className="mb-6 pb-4 border-b-2 border-amber">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold text-ink">{dossier.name}</h1>
            <p className="text-sm text-muted">
              {dossier.departureTime === '' ? dossier.date : `${dossier.date} · ${dossier.departureTime} UTC`}
            </p>
          </div>
          <div className="text-right text-sm font-mono text-muted">
            <p>{aircraftLabel(aircraft)}</p>
            {regime && <p>{regime.tasKt} kt · {regime.fuelBurnLH} L/h</p>}
          </div>
        </div>
      </header>

      {branches.length > 0 ? (
        <section>
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wider mb-2">Branches de vol</h2>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-line text-dim">
                <th className="text-left py-1 pr-2">Branche</th>
                <th className="text-left py-1 pr-2">Points</th>
                <th className="text-right py-1 px-1">Dist (nm)</th>
                <th className="text-right py-1 px-1">Carbu min</th>
                <th className="text-left py-1 pl-2">Notes</th>
              </tr>
            </thead>
            <tbody>
              {branches.map(branch => {
                const fuelMinL = branchFuel[branch.id]?.requiredFuelL
                const distNm = enrouteDistanceNm(branch)
                const aeroStr = branch.aerodromes
                  .filter(a => a.role === 'DEP' || a.role === 'ARR')
                  .map(a => a.icao).join(' → ')
                return (
                  <tr key={branch.id} className="border-b border-line/50">
                    <td className="py-1 pr-2 font-medium text-ink">{branch.label}</td>
                    <td className="py-1 pr-2 font-mono text-ink-2">{aeroStr || '—'}</td>
                    <td className="text-right py-1 px-1 font-mono">{distNm === undefined ? '—' : distNm.toFixed(0)}</td>
                    <td className="text-right py-1 px-1 font-mono">
                      {fuelMinL !== undefined ? `${fuelMinL.toFixed(1)} L` : '—'}
                    </td>
                    <td className="text-left py-1 pl-2 text-dim">{branch.notes || '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      ) : (
        <p className="text-sm text-muted">Aucune branche définie.</p>
      )}
    </div>
  )
}
