interface TimelineDotProps {
  color: string
  connected: boolean
}

export function TimelineDot({ color, connected }: TimelineDotProps) {
  return (
    <div className="flex flex-col items-center pt-2" aria-hidden="true">
      <span data-testid="segment-timeline-dot" className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
      {connected && (
        <span data-testid="segment-timeline-line" className="w-px flex-1 my-0.5" style={{ backgroundColor: color }} />
      )}
    </div>
  )
}
