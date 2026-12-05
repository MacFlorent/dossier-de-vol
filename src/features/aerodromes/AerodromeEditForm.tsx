import { useState } from 'react'
import type { StoredAerodrome, RunwayInfo } from '../../types'
import { Input } from '../../components/ui/Input'
import { Button } from '../../components/ui/Button'
import { DeleteIconButton } from '../../components/ui/DeleteIconButton'
import {
  aerodromeToForm, formToAerodrome,
  type AerodromeForm, type RunwayForm,
} from '@/features/aerodromes/aerodromeForm'
import type { Aerodrome } from '@/types/aerodrome'

const NEW_RUNWAY: RunwayForm = { ident: '', headingMagDeg: '', lengthFt: '', surface: 'hard', todaM: '', ldaM: '' }

function RunwayRows({ runways, onChange }: { runways: RunwayForm[]; onChange: (runways: RunwayForm[]) => void }) {
  const update = (i: number, changes: Partial<RunwayForm>) =>
    onChange(runways.map((r, j) => (j === i ? { ...r, ...changes } : r)))

  return (
    <div className="space-y-2">
      {runways.map((rwy, i) => (
        <div key={i} className="grid grid-cols-6 gap-2 items-end">
          <Input label="Piste" id={`runway-${i}-ident`} value={rwy.ident}
            onChange={(e) => update(i, { ident: e.target.value })} />
          <Input label="QFU (°)" id={`runway-${i}-heading`} type="number" value={rwy.headingMagDeg}
            onChange={(e) => update(i, { headingMagDeg: e.target.value })} />
          <Input label="Long. (ft)" id={`runway-${i}-length`} type="number" value={rwy.lengthFt} placeholder="—"
            onChange={(e) => update(i, { lengthFt: e.target.value })} />
          <Input label="TODA (m)" id={`runway-${i}-toda`} type="number" value={rwy.todaM} placeholder="—"
            onChange={(e) => update(i, { todaM: e.target.value })} />
          <Input label="LDA (m)" id={`runway-${i}-lda`} type="number" value={rwy.ldaM} placeholder="—"
            onChange={(e) => update(i, { ldaM: e.target.value })} />
          <div className="flex gap-1 items-end pb-0.5">
            <button
              type="button"
              onClick={() => update(i, { surface: rwy.surface === 'hard' ? 'grass' : 'hard' })}
              className={`px-2 py-1.5 rounded text-xs border transition-colors ${
                rwy.surface === 'hard' ? 'border-amber text-amber' : 'border-green text-green'
              }`}
            >
              {rwy.surface === 'hard' ? 'Dur' : 'Herbe'}
            </button>
            <DeleteIconButton
              ariaLabel={`Supprimer piste ${i + 1}`}
              onDelete={() => onChange(runways.filter((_, j) => j !== i))}
            />
          </div>
        </div>
      ))}
      <Button variant="ghost" size="sm" onClick={() => onChange([...runways, NEW_RUNWAY])}>+ Piste</Button>
    </div>
  )
}

interface Props {
  initial: Aerodrome
  onSave: (aerodrome: Aerodrome) => void
  onCancel: () => void
}

/**
 * Edits an aerodrome as text (AerodromeForm); nothing is saved while formToAerodrome reports
 * errors. The ICAO code is the key of the store: shown, not editable.
 */
export function AerodromeEditForm({ initial, onSave, onCancel }: Props) {
  const [form, setForm] = useState<AerodromeForm>(() => aerodromeToForm(initial))
  const [errors, setErrors] = useState<string[]>([])

  const set = (changes: Partial<AerodromeForm>) => setForm((f) => ({ ...f, ...changes }))

  const save = () => {
    const result = formToAerodrome(form, initial, new Date())
    if (!result.aerodrome) {
      setErrors(result.errors)
      return
    }
    setErrors([])
    onSave(result.aerodrome)
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <Input label="OACI" id="aerodrome-icao" value={form.icao} disabled />
        <Input label="Nom" id="aerodrome-name" value={form.name} onChange={(e) => set({ name: e.target.value })} />
        <Input label="Élévation (ft)" id="aerodrome-elevation" type="number" value={form.elevationFt} placeholder="—"
          onChange={(e) => set({ elevationFt: e.target.value })} />
        <Input label="Latitude (°)" id="aerodrome-lat" type="number" value={form.latDeg} placeholder="—"
          onChange={(e) => set({ latDeg: e.target.value })} />
        <Input label="Longitude (°)" id="aerodrome-lon" type="number" value={form.lonDeg} placeholder="—"
          onChange={(e) => set({ lonDeg: e.target.value })} />
      </div>
      <RunwayRows runways={form.runways} onChange={(runways) => set({ runways })} />
      {errors.length > 0 && (
        <ul role="alert" className="text-sm text-red list-disc pl-5">
          {errors.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
      <div className="flex gap-2">
        <Button size="sm" onClick={save}>Enregistrer</Button>
        <Button variant="ghost" size="sm" onClick={onCancel}>Annuler</Button>
      </div>
    </div>
  )
}

// TODO(refactor): temporary, removed when AerodromeQuickEditModal is migrated (aerodromes task 5)

function LegacyRunwayEditor({
  runways,
  onChange,
}: {
  runways: RunwayInfo[]
  onChange: (runways: RunwayInfo[]) => void
}) {
  const add = () => onChange([...runways, { ident: '', headingMag: 0, lengthFt: 0, surface: 'hard' }])
  const remove = (i: number) => onChange(runways.filter((_, j) => j !== i))
  const update = (i: number, changes: Partial<RunwayInfo>) =>
    onChange(runways.map((r, j) => j === i ? { ...r, ...changes } : r))

  return (
    <div className="space-y-2">
      {runways.map((rwy, i) => (
        <div key={i} className="grid grid-cols-6 gap-2 items-end">
          <Input label="Piste" value={rwy.ident}
            onChange={e => update(i, { ident: e.target.value })} />
          <Input label="QFU (°)" type="number" value={rwy.headingMag}
            onChange={e => update(i, { headingMag: Number(e.target.value) })} />
          <Input label="Long. (ft)" type="number" value={rwy.lengthFt}
            onChange={e => update(i, { lengthFt: Number(e.target.value) })} />
          <Input label="TODA (m)" type="number" value={rwy.toda ?? ''}
            placeholder="—"
            onChange={e => update(i, { toda: e.target.value === '' ? undefined : Number(e.target.value) })} />
          <Input label="LDA (m)" type="number" value={rwy.lda ?? ''}
            placeholder="—"
            onChange={e => update(i, { lda: e.target.value === '' ? undefined : Number(e.target.value) })} />
          <div className="flex gap-1 items-end pb-0.5">
            <button
              type="button"
              onClick={() => update(i, { surface: rwy.surface === 'hard' ? 'grass' : 'hard' })}
              className={`px-2 py-1.5 rounded text-xs border transition-colors ${
                rwy.surface === 'hard'
                  ? 'border-amber text-amber'
                  : 'border-green text-green'
              }`}
            >
              {rwy.surface === 'hard' ? 'Dur' : 'Herbe'}
            </button>
            <DeleteIconButton ariaLabel={`Supprimer piste ${i + 1}`} onDelete={() => remove(i)} />
          </div>
        </div>
      ))}
      <Button variant="ghost" size="sm" onClick={add}>+ Piste</Button>
    </div>
  )
}

export function LegacyAerodromeEditForm({ draft, onChange }: {
  draft: StoredAerodrome
  onChange: (draft: StoredAerodrome) => void
}) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <Input label="Nom" value={draft.name}
          onChange={e => onChange({ ...draft, name: e.target.value })} />
        <Input label="Lat" type="number" value={draft.lat}
          onChange={e => onChange({ ...draft, lat: Number(e.target.value) })} />
        <Input label="Lng" type="number" value={draft.lng}
          onChange={e => onChange({ ...draft, lng: Number(e.target.value) })} />
        <Input label="Élévation (ft)" type="number" value={draft.elevationFt}
          onChange={e => onChange({ ...draft, elevationFt: Number(e.target.value) })} />
      </div>
      <LegacyRunwayEditor
        runways={draft.runways}
        onChange={runways => onChange({ ...draft, runways })}
      />
    </div>
  )
}
