import { useState, type ComponentProps } from 'react'
import { parseNumber } from '@/utils/parse'
import { Input } from './Input'

interface NumberInputProps {
  label?: string
  value: number
  onValueChange: (value: number) => void
  /** Borne inférieure incluse (0 par défaut). */
  min?: number
  'aria-label'?: ComponentProps<typeof Input>['aria-label']
  className?: string
}

// Valeur obligatoire : elle a un défaut métier, donc « inconnu » n'existe pas.
// Un texte vide, invalide ou sous `min` reste un brouillon affiché avec l'erreur,
// n'est pas enregistré, et le texte revient à la valeur enregistrée en quittant le champ.
// Différent du `NumberField` de SegmentCard, où un champ vide enregistre `undefined`.
export function NumberInput({ label, value, onValueChange, min = 0, 'aria-label': ariaLabel, className }: NumberInputProps) {
  const [text, setText] = useState(String(value))
  const [invalid, setInvalid] = useState(false)

  // Resynchronisation pendant le rendu quand la prop change (pas de useEffect), comme WindInput.
  const [prevValue, setPrevValue] = useState(value)
  if (value !== prevValue) {
    setPrevValue(value)
    // Écho de notre propre saisie (« 12, » a enregistré 12) : on garde le texte tapé.
    if (parseNumber(text).value !== value) {
      setText(String(value))
      setInvalid(false)
    }
  }

  const handleChange = (nextText: string) => {
    setText(nextText)
    const parsed = parseNumber(nextText)
    if (parsed.value === undefined || parsed.value < min) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    onValueChange(parsed.value)
  }

  return (
    <Input
      label={label}
      aria-label={ariaLabel}
      className={className}
      type="text"
      inputMode="decimal"
      value={text}
      error={invalid ? `Nombre ≥ ${min} attendu` : undefined}
      onChange={e => handleChange(e.target.value)}
      onBlur={() => { setText(String(value)); setInvalid(false) }}
    />
  )
}
