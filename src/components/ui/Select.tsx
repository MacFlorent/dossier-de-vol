import type { SelectHTMLAttributes } from 'react'

interface Option { value: string; label: string }

interface Props extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  options: Option[]
  error?: string
}

export function Select({ label, options, error, className = '', id, ...rest }: Props) {
  const selectId = id ?? label?.toLowerCase().replace(/\s+/g, '-')
  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={selectId} className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`
          w-full px-3 py-2 rounded-md text-sm text-[var(--text-1)]
          bg-[var(--bg-card)] border border-[var(--border-strong)]
          focus:outline-none focus:border-[var(--amber)] focus:ring-1 focus:ring-[var(--amber)]
          disabled:opacity-50 disabled:cursor-not-allowed
          ${error ? 'border-[var(--red)]' : ''}
          ${className}
        `}
        {...rest}
      >
        {options.map(o => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      {error && <p className="text-xs text-[var(--red)]">{error}</p>}
    </div>
  )
}
