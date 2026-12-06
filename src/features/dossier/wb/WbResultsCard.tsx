import type { WbResult } from '@/lib/aviation/wbCalc'
import type { WbScenarios } from './wbScenarios'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'

interface Props {
  scenarios: WbScenarios
  /** Highest weight of the envelope; absent when the envelope is empty. */
  maxWeightKg: number | undefined
}

function fmtKg(v: number) { return v.toFixed(1) + ' kg' }
function fmtCg(v: number) { return v.toFixed(0) + ' mm' }

export function WbResultsCard({ scenarios, maxWeightKg }: Props) {
  const { zeroFuel, current, fullFuel } = scenarios
  const rows: { label: string; color: string; result: WbResult }[] = [
    { label: 'Sans carburant', color: 'var(--color-blue)', result: zeroFuel },
    { label: 'Actuel', color: 'var(--color-ink)', result: current },
    { label: 'Plein carburant', color: 'var(--color-green)', result: fullFuel },
  ]
  const alerts = [
    { label: 'sans carburant', result: zeroFuel },
    { label: 'actuel', result: current },
    { label: 'plein carburant', result: fullFuel },
  ]

  return (
    <>
      <Card padding="sm" inset>
        <table className="w-full text-sm" data-testid="wb-results-table">
          <thead>
            <tr className="text-xs text-dim uppercase">
              <th className="text-left pb-2" />
              <th className="text-right pb-2">Masse</th>
              <th className="text-right pb-2 pl-3">CG</th>
              <th className="text-right pb-2 pl-3">Env.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map(row => (
              <tr key={row.label}>
                <td className="py-2 flex items-center gap-1.5">
                  <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: row.color }} />
                  <span className="text-ink-2">{row.label}</span>
                </td>
                <td className="py-2 text-right font-mono text-ink">{fmtKg(row.result.totalWeightKg)}</td>
                <td className="py-2 text-right font-mono text-ink pl-3">{fmtCg(row.result.cgMm)}</td>
                <td className="py-2 text-right pl-3">
                  {row.result.inEnvelope ? <Badge variant="success">OK</Badge> : <Badge variant="error">HORS</Badge>}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4} className="pt-3 text-xs text-dim">
                MTOW : {maxWeightKg === undefined ? '—' : `${maxWeightKg} kg`}
              </td>
            </tr>
          </tfoot>
        </table>
      </Card>

      {maxWeightKg !== undefined && alerts.map(({ label, result }) => (
        result.totalWeightKg > maxWeightKg ? (
          <Card key={`mtow-${label}`} padding="sm">
            <p className="text-red text-sm font-medium">
              Masse {label} ({fmtKg(result.totalWeightKg)}) dépasse le MTOW ({maxWeightKg} kg)
            </p>
          </Card>
        ) : null
      ))}
      {(!zeroFuel.inEnvelope || !current.inEnvelope || !fullFuel.inEnvelope) && (
        <Card padding="sm">
          <p className="text-red text-sm font-medium">
            Centrage hors de l&apos;enveloppe — revoir la répartition des charges.
          </p>
        </Card>
      )}
    </>
  )
}
