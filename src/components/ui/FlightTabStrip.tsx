import { useState } from 'react'
import type { ReactNode } from 'react'

interface FlightTabStripProps {
  branches: { id: string; label: string; closable?: boolean }[]
  activeId: string
  onSelect: (id: string) => void
  onRename?: (id: string, label: string) => void
  onAdd?: () => void
  onClose?: (id: string) => void
  renderBadge?: (id: string) => ReactNode
  className?: string
}

export function FlightTabStrip({ branches, activeId, onSelect, onRename, onAdd, onClose, renderBadge, className = '' }: FlightTabStripProps) {
  const [editingId, setEditingId] = useState<string | null>(null)

  return (
    <div className={`flex items-center gap-1.5 px-3 py-2 overflow-x-auto ${className}`}>
      {branches.map(b => (
        <div
          key={b.id}
          role="button"
          tabIndex={0}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-sm cursor-pointer select-none transition-colors ${
            b.id === activeId
              ? 'bg-[var(--amber)] text-white'
              : 'text-[var(--text-muted)] hover:text-[var(--text-1)] hover:bg-[var(--bg-inset)]'
          }`}
          onClick={() => onSelect(b.id)}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              onSelect(b.id)
            }
          }}
        >
          {onRename && editingId === b.id ? (
            <input
              autoFocus
              defaultValue={b.label}
              className="w-20 bg-transparent border-b border-white text-xs focus:outline-none"
              onBlur={e => { onRename(b.id, e.target.value || b.label); setEditingId(null) }}
              onKeyDown={e => {
                e.stopPropagation()
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                if (e.key === 'Escape') setEditingId(null)
              }}
              onClick={e => e.stopPropagation()}
            />
          ) : (
            <span onDoubleClick={onRename ? () => setEditingId(b.id) : undefined}>{b.label}</span>
          )}
          {renderBadge?.(b.id)}
          {onClose && b.closable && (
            <button
              type="button"
              aria-label={`Fermer ${b.label}`}
              onClick={e => { e.stopPropagation(); onClose(b.id) }}
              onKeyDown={e => e.stopPropagation()}
              className="opacity-80 hover:opacity-100 text-xs px-0.5"
            >
              ✕
            </button>
          )}
        </div>
      ))}
      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          className="px-2 py-1 text-sm rounded-md border border-dashed border-[var(--border-strong)] text-[var(--text-dim)] hover:text-[var(--amber)] hover:border-[var(--amber)] transition-colors"
        >
          +
        </button>
      )}
    </div>
  )
}
