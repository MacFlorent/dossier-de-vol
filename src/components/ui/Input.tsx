import { useId, type InputHTMLAttributes } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
}

export function Input({ label, error, hint, className = '', id, 'aria-describedby': describedBy, ...props }: InputProps) {
  // useId : un id unique par instance (deux champs « Dist (nm) » ne doivent pas partager le même id).
  const generatedId = useId()
  const inputId = id ?? generatedId
  const errorId = `${inputId}-error`
  const describedByIds = [describedBy, error ? errorId : undefined].filter(Boolean).join(' ') || undefined

  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={inputId} className="text-xs font-medium text-muted uppercase tracking-wide">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`
          w-full px-3 py-2 rounded-md text-sm text-ink font-mono
          bg-card border border-line-strong
          focus:outline-none focus:border-amber focus:ring-1 focus:ring-amber
          placeholder:text-dim
          disabled:opacity-50 disabled:cursor-not-allowed
          ${error ? 'border-red' : ''}
          ${className}
        `}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedByIds}
        {...props}
      />
      {error && <span id={errorId} className="text-xs text-red">{error}</span>}
      {hint && !error && <span className="text-xs text-dim">{hint}</span>}
    </div>
  )
}
