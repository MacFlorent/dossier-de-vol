import type { FlightBranch } from '@/types/dossier'
import { addEnrouteSegment, moveSegment, removeSegment, replaceSegment } from '@/lib/branch'
import { SegmentCard } from './SegmentCard'
import { TimelineDot } from '@/components/ui/TimelineDot'
import { Button } from '@/components/ui/Button'

interface SegmentsSectionProps {
  branch: FlightBranch
  tas?: number
  onChange: (branch: FlightBranch) => void
  connectToAlternate?: boolean
}

export function SegmentsSection({ branch, tas, onChange, connectToAlternate = false }: SegmentsSectionProps) {
  const enrouteSegments = branch.segments.filter(s => s.role === 'ENROUTE')

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-dim uppercase tracking-wider">Segments</p>
        <Button variant="ghost" size="sm" onClick={() => onChange(addEnrouteSegment(branch))}>+ Segment</Button>
      </div>
      {enrouteSegments.map((seg, idx) => (
        <div key={seg.id} className="flex gap-2.5">
          <TimelineDot color="var(--color-route)" connected={idx < enrouteSegments.length - 1 || connectToAlternate} />
          <div className="flex-1 mb-2.5">
            <SegmentCard
              segment={seg} tas={tas}
              isLastEnroute={enrouteSegments.length === 1}
              onRemove={() => onChange(removeSegment(branch, seg.id))}
              onChange={updated => onChange(replaceSegment(branch, updated))}
              onMoveUp={() => onChange(moveSegment(branch, seg.id, -1))}
              onMoveDown={() => onChange(moveSegment(branch, seg.id, 1))}
              canMoveUp={idx > 0}
              canMoveDown={idx < enrouteSegments.length - 1}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
