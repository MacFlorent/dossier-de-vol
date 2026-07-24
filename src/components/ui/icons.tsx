interface IconProps {
  size?: number
}

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  'aria-hidden': true as const,
}

export function PrintIcon({ size = 13 }: IconProps) {
  return (
    <svg width={size} height={size} {...base}>
      <path d="M6 9V2h12v7M6 18H4a1 1 0 01-1-1v-6a1 1 0 011-1h16a1 1 0 011 1v6a1 1 0 01-1 1h-2M6 14h12v8H6z" />
    </svg>
  )
}

export function DownloadIcon({ size = 13 }: IconProps) {
  return (
    <svg width={size} height={size} {...base}>
      <path d="M12 3v12m0 0l-4-4m4 4l4-4M4 21h16" />
    </svg>
  )
}

export function MapPinIcon({ size = 15 }: IconProps) {
  return (
    <svg width={size} height={size} {...base}>
      <circle cx="12" cy="10" r="3" />
      <path d="M12 21s7-6.5 7-11a7 7 0 10-14 0c0 4.5 7 11 7 11z" />
    </svg>
  )
}

export function TrashIcon({ size = 13 }: IconProps) {
  return (
    <svg width={size} height={size} {...base}>
      <path d="M4 7h16M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3m2 0v13a1 1 0 01-1 1H8a1 1 0 01-1-1V7h10zM10 11v6M14 11v6" />
    </svg>
  )
}

export function CloseIcon({ size = 13 }: IconProps) {
  return (
    <svg width={size} height={size} {...base}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

interface ChevronIconProps extends IconProps {
  direction?: 'down' | 'up'
}

export function ChevronIcon({ size = 11, direction = 'down' }: ChevronIconProps) {
  return (
    <svg
      width={size}
      height={size}
      {...base}
      strokeWidth={2.5}
      style={direction === 'up' ? { transform: 'rotate(180deg)' } : undefined}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

export function CompassIcon({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} {...base}>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" />
    </svg>
  )
}
