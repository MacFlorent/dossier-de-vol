import { useState, type ComponentProps } from 'react'
import { parseNumber } from '@/lib/utils/parse'
import { Input } from './Input'

interface BaseProps {
  label?: string
  /** Borne inférieure incluse (0 par défaut). */
  min?: number
  /** Borne supérieure incluse (aucune par défaut). */
  max?: number
  'aria-label'?: ComponentProps<typeof Input>['aria-label']
  className?: string
  placeholder?: string
  hint?: string
}

interface DraftOptions {
  value: number | undefined
  min: number
  max?: number
  /** Un texte vide est une valeur valide (`undefined`) plutôt qu'une erreur. */
  allowBlank: boolean
  onValueChange: (value: number | undefined) => void
}

const textOf = (value: number | undefined) => (value === undefined ? '' : String(value))

// Logique de brouillon partagée : le texte tapé est conservé (« 12, » doit survivre),
// n'est enregistré que s'il est valide, et revient à la valeur enregistrée en quittant le champ.
function useNumberDraft({ value, min, max, allowBlank, onValueChange }: DraftOptions) {
  const [text, setText] = useState(textOf(value))
  const [error, setError] = useState<string>()

  // Resynchronisation pendant le rendu quand la prop change (pas de useEffect), comme WindInput.
  const [prevValue, setPrevValue] = useState(value)
  if (value !== prevValue) {
    setPrevValue(value)
    // Écho de notre propre saisie (« 12, » a enregistré 12) : on garde le texte tapé.
    const echoed = allowBlank && text.trim() === '' ? value === undefined : parseNumber(text).value === value
    if (!echoed) {
      setText(textOf(value))
      setError(undefined)
    }
  }

  const onChange = (nextText: string) => {
    setText(nextText)
    if (allowBlank && nextText.trim() === '') {
      setError(undefined)
      onValueChange(undefined)
      return
    }
    const parsed = parseNumber(nextText).value
    if (parsed === undefined || parsed < min) {
      setError(`Nombre ≥ ${min} attendu`)
      return
    }
    if (max !== undefined && parsed > max) {
      setError(`Nombre ≤ ${max} attendu`)
      return
    }
    setError(undefined)
    onValueChange(parsed)
  }

  const onBlur = () => { setText(textOf(value)); setError(undefined) }

  return { text, error, onChange, onBlur }
}

function DraftInput({ label, 'aria-label': ariaLabel, className, placeholder, hint, draft }: BaseProps & { draft: ReturnType<typeof useNumberDraft> }) {
  return (
    <Input
      label={label}
      aria-label={ariaLabel}
      className={className}
      placeholder={placeholder}
      hint={hint}
      type="text"
      inputMode="decimal"
      value={draft.text}
      error={draft.error}
      onChange={e => draft.onChange(e.target.value)}
      onBlur={draft.onBlur}
    />
  )
}

interface NumberInputProps extends BaseProps {
  value: number
  onValueChange: (value: number) => void
}

// Valeur obligatoire : elle a un défaut métier, donc « inconnu » n'existe pas.
// Un texte vide, invalide ou hors bornes reste un brouillon affiché avec l'erreur,
// n'est pas enregistré, et le texte revient à la valeur enregistrée en quittant le champ.
// Pour une valeur facultative (champ vide = inconnu), voir OptionalNumberInput.
export function NumberInput({ value, onValueChange, min = 0, max, ...rest }: NumberInputProps) {
  const draft = useNumberDraft({
    value, min, max, allowBlank: false,
    onValueChange: v => { if (v !== undefined) onValueChange(v) },
  })
  return <DraftInput {...rest} draft={draft} />
}

interface OptionalNumberInputProps extends BaseProps {
  value: number | undefined
  onValueChange: (value: number | undefined) => void
}

// Valeur facultative : « inconnu » = absente. Un champ vide enregistre `undefined` tout de suite,
// sans erreur. Un texte invalide ou hors bornes n'est pas enregistré (l'ancienne valeur reste)
// et le texte revient à la valeur enregistrée en quittant le champ.
export function OptionalNumberInput({ value, onValueChange, min = 0, max, ...rest }: OptionalNumberInputProps) {
  const draft = useNumberDraft({ value, min, max, allowBlank: true, onValueChange })
  return <DraftInput {...rest} draft={draft} />
}
