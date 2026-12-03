import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DeleteIconButton } from '@/components/ui/DeleteIconButton'
import { Input } from '@/components/ui/Input'
import { aircraftLabel } from '@/lib/aircraft'
import type { Aircraft } from '@/types/aircraft'
import {
  aircraftToForm,
  envelopeMtomKg,
  formToAircraft,
  totalFuelCapacityL,
  validateTableText,
  type AircraftForm,
  type RegimeForm,
  type StationForm,
} from './aircraftForm'
import { EnvelopePreview } from './EnvelopePreview'
import { PerfTablePreview } from './PerfTablePreview'
import { useAircraftList, useSaveAircraft } from './queries'
import { createFromTemplate, TEMPLATES } from './templates'

interface Props {
  initial: Aircraft
  mode: 'new' | 'edit' | 'duplicate'
  /** Label of the duplicated aircraft (duplicate mode). */
  sourceLabel?: string
}

const cellInput =
  'px-2 py-1 rounded text-xs text-ink bg-card border border-line focus:outline-none focus:border-amber'

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-xs font-semibold text-muted uppercase tracking-wider mb-3">{children}</h2>
}

function TableField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (json: string) => void
}) {
  const validation = validateTableText(value)
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-muted uppercase tracking-wide">
        {label}
        <textarea
          className="mt-1 w-full px-3 py-2 rounded text-xs text-ink font-mono normal-case tracking-normal bg-card border border-line focus:outline-none focus:border-amber resize-y"
          rows={6}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
        />
      </label>
      <PerfTablePreview json={value} />
      {validation.errors.length > 0 && (
        <div className="mt-1 p-2 rounded border border-red bg-red/10 text-red text-xs space-y-0.5">
          {validation.errors.map((e, i) => <div key={i}>✕ {e}</div>)}
        </div>
      )}
      {validation.warnings.length > 0 && (
        <div className="mt-1 p-2 rounded border border-amber bg-amber/10 text-amber text-xs space-y-0.5">
          {validation.warnings.map((w, i) => <div key={i}>⚠ {w}</div>)}
        </div>
      )}
    </div>
  )
}

export function AircraftEditor({ initial, mode, sourceLabel }: Props) {
  const navigate = useNavigate()
  const save = useSaveAircraft()
  const { data: fleet } = useAircraftList()

  // Initialised once from `initial`; the routes remount the editor (key) when the source changes,
  // so there is nothing to keep in sync afterwards.
  const [form, setForm] = useState<AircraftForm>(() => aircraftToForm(initial))
  const [errors, setErrors] = useState<string[]>([])
  // The id is fixed with the form: a parent re-render must not change it between two saves.
  const [aircraftId] = useState(initial.id)

  const backToFleet = () => void navigate('/aircraft')
  const patch = (changes: Partial<AircraftForm>) => setForm((prev) => ({ ...prev, ...changes }))

  const updateRegime = (idx: number, changes: Partial<RegimeForm>) =>
    setForm((prev) => ({ ...prev, regimes: prev.regimes.map((r, i) => (i === idx ? { ...r, ...changes } : r)) }))
  const updateStation = (idx: number, changes: Partial<StationForm>) =>
    setForm((prev) => ({ ...prev, stations: prev.stations.map((s, i) => (i === idx ? { ...s, ...changes } : s)) }))

  const applyTemplate = (key: string) => {
    const template = createFromTemplate(key)
    // The registration already typed is kept: it is not part of a template.
    if (template) setForm((prev) => ({ ...aircraftToForm(template), registration: prev.registration }))
    setErrors([])
  }

  const handleSave = () => {
    const otherRegistrations = (fleet ?? []).filter((a) => a.id !== aircraftId).map((a) => a.registration)
    const result = formToAircraft(form, { id: aircraftId, otherRegistrations })
    setErrors(result.errors)
    if (result.aircraft) save.mutate(result.aircraft, { onSuccess: backToFleet })
  }

  const mtom = envelopeMtomKg(form.envelopeJson)

  return (
    <div className="min-h-full p-6 max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-ink">
          {mode === 'duplicate'
            ? `Dupliquer : ${sourceLabel ?? aircraftLabel(initial)}`
            : mode === 'new'
              ? 'Nouvel avion'
              : "Modifier l'avion"}
        </h1>
        <p className="text-muted text-sm mt-1">
          {mode === 'duplicate'
            ? "Renseignez l'immatriculation avant de sauvegarder"
            : mode === 'new'
              ? 'Configurez un nouvel avion'
              : aircraftLabel(initial)}
        </p>
      </div>

      <div className="flex flex-col gap-6">
        {mode === 'new' && (
          <Card padding="md">
            <SectionTitle>Modèle de départ</SectionTitle>
            <div className="flex flex-wrap gap-2">
              {TEMPLATES.map((t) => (
                <Button key={t.key} variant="secondary" size="sm" onClick={() => applyTemplate(t.key)}>
                  Depuis modèle : {t.label}
                </Button>
              ))}
            </div>
            <p className="text-xs text-dim mt-2">
              Pré-remplit tous les champs — modifiez ensuite l'immatriculation.
            </p>
          </Card>
        )}

        <Card padding="md">
          <SectionTitle>Informations générales</SectionTitle>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Immatriculation"
              value={form.registration}
              onChange={(e) => patch({ registration: e.target.value.toUpperCase() })}
              placeholder="F-BPCT"
            />
            <Input label="Type" value={form.type} onChange={(e) => patch({ type: e.target.value })} placeholder="DR400-120" />
          </div>
        </Card>

        <Card padding="md">
          <SectionTitle>Caractéristiques</SectionTitle>

          {form.regimes.length === 0 ? (
            <p className="text-xs text-dim mb-2">Aucun régime — cliquez + pour en ajouter.</p>
          ) : (
            <div className="overflow-x-auto mb-2">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-dim text-left">
                    <th className="pb-1 pr-3 font-medium">Label</th>
                    <th className="pb-1 pr-3 font-medium">Vitesse (kt)</th>
                    <th className="pb-1 pr-3 font-medium">Conso (L/h)</th>
                    <th className="pb-1 font-medium"></th>
                  </tr>
                </thead>
                <tbody>
                  {form.regimes.map((r, idx) => (
                    <tr key={idx} className="border-t border-line">
                      <td className="py-1.5 pr-3">
                        <div className="flex items-center gap-2">
                          <input
                            className={`flex-1 ${cellInput}`}
                            aria-label={`Libellé du régime ${idx + 1}`}
                            value={r.label}
                            onChange={(e) => updateRegime(idx, { label: e.target.value })}
                            placeholder="75% puissance"
                          />
                          {idx === 0 && <span className="text-xs text-amber whitespace-nowrap">défaut</span>}
                        </div>
                      </td>
                      <td className="py-1.5 pr-3">
                        <input
                          inputMode="decimal"
                          className={`w-20 font-mono ${cellInput}`}
                          aria-label={`Vitesse du régime ${idx + 1} (kt)`}
                          value={r.tasKt}
                          onChange={(e) => updateRegime(idx, { tasKt: e.target.value })}
                        />
                      </td>
                      <td className="py-1.5 pr-3">
                        <input
                          inputMode="decimal"
                          className={`w-20 font-mono ${cellInput}`}
                          aria-label={`Consommation du régime ${idx + 1} (L/h)`}
                          value={r.fuelBurnLH}
                          onChange={(e) => updateRegime(idx, { fuelBurnLH: e.target.value })}
                        />
                      </td>
                      <td className="py-1.5">
                        <DeleteIconButton
                          ariaLabel="Supprimer ce régime"
                          onDelete={() => patch({ regimes: form.regimes.filter((_, i) => i !== idx) })}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => patch({ regimes: [...form.regimes, { label: '', tasKt: '', fuelBurnLH: '' }] })}
          >
            + Ajouter régime
          </Button>
        </Card>

        <Card padding="md">
          <SectionTitle>Masse &amp; centrage</SectionTitle>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-4">
            <Input
              label="Masse à vide (kg)"
              inputMode="decimal"
              value={form.emptyWeightKg}
              onChange={(e) => patch({ emptyWeightKg: e.target.value })}
            />
            <Input
              label="Bras à vide (mm)"
              inputMode="decimal"
              value={form.emptyArmMm}
              onChange={(e) => patch({ emptyArmMm: e.target.value })}
            />
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted uppercase tracking-wide">MTOM (kg)</span>
              <div className="px-3 py-2 rounded text-sm font-mono text-muted bg-card border border-line">
                {mtom ?? '—'}
              </div>
              <p className="text-xs text-dim">Déduit de l'enveloppe</p>
            </div>
          </div>

          <div className="mb-4">
            <p className="text-xs font-medium text-muted uppercase tracking-wide mb-2">Stations de chargement</p>
            {form.stations.length === 0 ? (
              <p className="text-xs text-dim mb-2">Aucune station.</p>
            ) : (
              <div className="overflow-x-auto mb-2">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-dim text-left">
                      <th className="pb-1 pr-3 font-medium">Nom</th>
                      <th className="pb-1 pr-3 font-medium">Bras (mm)</th>
                      <th className="pb-1 pr-3 font-medium">Type</th>
                      <th className="pb-1 pr-3 font-medium">Capacité (L)</th>
                      <th className="pb-1 font-medium"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {form.stations.map((s, idx) => (
                      <tr key={idx} className="border-t border-line">
                        <td className="py-1.5 pr-3">
                          <input
                            className={`w-full font-mono ${cellInput}`}
                            aria-label={`Nom de la station ${idx + 1}`}
                            value={s.name}
                            onChange={(e) => updateStation(idx, { name: e.target.value })}
                            placeholder="Pilote"
                          />
                        </td>
                        <td className="py-1.5 pr-3">
                          <input
                            inputMode="decimal"
                            className={`w-24 font-mono ${cellInput}`}
                            aria-label={`Bras de la station ${idx + 1} (mm)`}
                            value={s.armMm}
                            onChange={(e) => updateStation(idx, { armMm: e.target.value })}
                          />
                        </td>
                        <td className="py-1.5 pr-3">
                          <select
                            className={cellInput}
                            aria-label={`Type de la station ${idx + 1}`}
                            value={s.kind}
                            onChange={(e) => updateStation(idx, { kind: e.target.value as StationForm['kind'] })}
                          >
                            <option value="dry">Sec (kg)</option>
                            <option value="fuel">Carburant (L)</option>
                          </select>
                        </td>
                        <td className="py-1.5 pr-3">
                          {s.kind === 'fuel' && (
                            <input
                              inputMode="decimal"
                              aria-label={`${s.name} (L)`}
                              className={`w-24 font-mono ${cellInput}`}
                              value={s.capacityL}
                              onChange={(e) => updateStation(idx, { capacityL: e.target.value })}
                            />
                          )}
                        </td>
                        <td className="py-1.5">
                          <DeleteIconButton
                            ariaLabel={`Supprimer station ${idx + 1}`}
                            onDelete={() => patch({ stations: form.stations.filter((_, i) => i !== idx) })}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                patch({ stations: [...form.stations, { name: '', armMm: '', kind: 'dry', capacityL: '' }] })
              }
            >
              + Ajouter station
            </Button>
            <p className="text-xs text-dim mt-2">Capacité totale : {totalFuelCapacityL(form.stations)} L</p>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted uppercase tracking-wide" htmlFor="envelope-json">
              Points d'enveloppe [{'{ weightKg, armMm }'}, ...]
            </label>
            <textarea
              id="envelope-json"
              className="w-full px-3 py-2 rounded text-xs text-ink font-mono bg-card border border-line focus:outline-none focus:border-amber resize-y"
              rows={6}
              value={form.envelopeJson}
              onChange={(e) => patch({ envelopeJson: e.target.value })}
              spellCheck={false}
            />
            <EnvelopePreview json={form.envelopeJson} />
          </div>
        </Card>

        <Card padding="md">
          <SectionTitle>Performances</SectionTitle>
          <div className="flex flex-col gap-6">
            <TableField
              label="Table décollage (JSON)"
              value={form.takeoffJson}
              onChange={(takeoffJson) => patch({ takeoffJson })}
            />
            <TableField
              label="Table atterrissage (JSON)"
              value={form.landingJson}
              onChange={(landingJson) => patch({ landingJson })}
            />
          </div>
        </Card>

        {errors.length > 0 && (
          <div role="alert" className="p-3 rounded border border-red bg-red/10 text-red text-sm space-y-0.5">
            {errors.map((e, i) => <div key={i}>{e}</div>)}
          </div>
        )}

        <div className="flex gap-3 justify-end pb-8">
          <Button variant="ghost" onClick={backToFleet}>Annuler</Button>
          <Button variant="primary" onClick={handleSave} disabled={save.isPending}>Sauvegarder</Button>
        </div>
      </div>
    </div>
  )
}
