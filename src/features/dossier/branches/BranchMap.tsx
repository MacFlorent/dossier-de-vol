import { MapContainer, TileLayer, Polyline, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import iconUrl from 'leaflet/dist/images/marker-icon.png'
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png'
import shadowUrl from 'leaflet/dist/images/marker-shadow.png'
import type { FlightAerodrome } from '@/types/dossier'
import type { Aerodrome } from '@/types/aerodrome'
import { ROLE_LABELS, type AeroRole } from '@/lib/aviation/aerodromeRoles'
import { Modal } from '@/components/ui/Modal'

delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl
L.Icon.Default.mergeOptions({ iconUrl, iconRetinaUrl, shadowUrl })

const makeIcon = (color: string, size: number) => new L.Icon({
  iconUrl: 'data:image/svg+xml;base64,' + btoa(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" width="${size}" height="${size * 1.5}">` +
    `<path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 24 12 24S24 21 24 12C24 5.4 18.6 0 12 0z" fill="${color}"/>` +
    `<circle cx="12" cy="12" r="5" fill="white"/></svg>`
  ),
  iconSize: [size, size * 1.5], iconAnchor: [size / 2, size * 1.5], popupAnchor: [0, -size * 1.5],
})

const ROLE_ICONS: Record<AeroRole, L.Icon> = {
  DEP: makeIcon('#23588a', 24), ARR: makeIcon('#137738', 24),
  ALTERNATE: makeIcon('#c1652f', 20), OVERFLY: makeIcon('#888888', 16),
}

// Hex equivalent of --route (index.css) — CSS vars don't resolve inside these base64 SVG data-URI icons/Leaflet paths.
const ROUTE_COLOR_HEX = '#D946EF'

export interface LocatedAerodrome {
  a: FlightAerodrome
  aero: Aerodrome
  latLng: [number, number]
}

interface BranchMapProps {
  title: string
  located: LocatedAerodrome[]
  onClose: () => void
}

/** Modal map of the branch: one marker per located aerodrome, route between DEP and ARR. */
export function BranchMap({ title, located, onClose }: BranchMapProps) {
  const positions = located.map(r => r.latLng)
  const routePositions = located.filter(r => r.a.role === 'DEP' || r.a.role === 'ARR').map(r => r.latLng)
  const center: [number, number] = positions.length > 0
    ? [positions.reduce((s, p) => s + p[0], 0) / positions.length, positions.reduce((s, p) => s + p[1], 0) / positions.length]
    : [46.5, 2.5]

  return (
    <Modal open onClose={onClose} title={title}>
      <div className="h-56 -m-4">
        <MapContainer center={center} zoom={7} className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://carto.com">CartoDB</a>'
            url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
            subdomains="abcd" maxZoom={19} />
          {routePositions.length >= 2 && <Polyline positions={routePositions} color={ROUTE_COLOR_HEX} weight={2} opacity={0.8} />}
          {located.map(({ a, aero, latLng }) => (
            <Marker key={a.id} position={latLng} icon={ROLE_ICONS[a.role]}>
              <Popup>{ROLE_LABELS[a.role]} — {a.icao} — {aero.name}</Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </Modal>
  )
}
