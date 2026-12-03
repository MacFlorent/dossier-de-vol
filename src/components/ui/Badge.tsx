import type { ReactNode, CSSProperties, MouseEventHandler } from 'react'

type BadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'neutral'

interface BadgeProps {
  variant?: BadgeVariant
  children: ReactNode
  className?: string
  style?: CSSProperties
  onClick?: MouseEventHandler<HTMLSpanElement>
}

export function Badge({ variant = 'neutral', children, className = '', style, onClick }: BadgeProps) {
  const variants: Record<BadgeVariant, string> = {
    success: 'bg-green/20 text-green border-green/40',
    warning: 'bg-amber/20 text-amber border-amber/40',
    error: 'bg-red/20 text-red border-red/40',
    info: 'bg-blue/20 text-blue border-blue/40',
    neutral: 'bg-card text-muted border-line',
  }

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${variants[variant]} ${className}`}
      style={style}
      onClick={onClick}
    >
      {children}
    </span>
  )
}
