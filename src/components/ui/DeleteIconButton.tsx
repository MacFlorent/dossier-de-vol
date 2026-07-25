import { TrashIcon } from './icons'

interface DeleteIconButtonProps {
  onDelete: () => void
  ariaLabel: string
  confirmMessage?: string
  disabled?: boolean
  size?: number
  className?: string
}

export function DeleteIconButton({ onDelete, ariaLabel, confirmMessage, disabled, size = 13, className = '' }: DeleteIconButtonProps) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={e => {
        e.stopPropagation()
        if (confirmMessage && !window.confirm(confirmMessage)) return
        onDelete()
      }}
      onKeyDown={e => e.stopPropagation()}
      className={`text-[var(--text-dim)] hover:text-[var(--red)] disabled:opacity-30 px-1 ${className}`}
    >
      <TrashIcon size={size} />
    </button>
  )
}
