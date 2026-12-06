interface Tab {
  key: string
  label: string
  badge?: string | number   // optional badge on tab
}

interface TabBarProps {
  tabs: readonly Tab[]
  active: string
  onChange: (key: string) => void
  className?: string
}

export function TabBar({ tabs, active, onChange, className = '' }: TabBarProps) {
  return (
    <div className={`flex gap-1 ${className}`}>
      {tabs.map(tab => (
        <button
          key={tab.key}
          onClick={() => onChange(tab.key)}
          className={`
            px-3.5 py-1.5 rounded-md text-sm font-medium transition-colors
            focus:outline-none
            ${active === tab.key
              ? 'bg-amber text-white'
              : 'text-muted hover:text-ink hover:bg-inset'
            }
          `}
        >
          {tab.label}
          {tab.badge !== undefined && (
            <span className="ml-1.5 px-1.5 py-0.5 text-xs bg-inset rounded-full">
              {tab.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
